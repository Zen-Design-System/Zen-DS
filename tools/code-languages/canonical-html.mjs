// HTML → a canonical, indented text: the comparison the Vue port's parity checks share (Code view P3/P4). The SSR
// harness (vue-parity.mjs) parses server HTML; the behaviour test (tests/vue-behaviour) builds the same tree from the
// live DOM. Comments, attribute order, class order, style spacing and generated ids do not count; tags, attributes,
// classes, styles and text do. Plain JavaScript without Node imports, so the browser can load it too.

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (text) => text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (match, code) => (code[0] === "#" ? String.fromCodePoint(code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)) : ENTITIES[code] ?? match));

export function parseHtml(html) {
  const top = { tag: "#root", attrs: [], children: [] };
  const stack = [top];
  const current = () => stack[stack.length - 1];
  let i = 0;
  while (i < html.length) {
    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    if (html[i] === "<" && html[i + 1] === "/") {
      const end = html.indexOf(">", i);
      const tag = html.slice(i + 2, end).trim();
      for (let k = stack.length - 1; k > 0; k -= 1) if (stack[k].tag === tag) { stack.length = k; break; }
      i = end + 1;
      continue;
    }
    if (html[i] === "<" && /[A-Za-z]/.test(html[i + 1] ?? "")) {
      let j = i + 1;
      while (j < html.length && !/[\s/>]/.test(html[j])) j += 1;
      const node = { tag: html.slice(i + 1, j), attrs: [], children: [] };
      let selfClosing = false;
      for (;;) {
        while (/\s/.test(html[j])) j += 1;
        if (html[j] === ">") { j += 1; break; }
        if (html.startsWith("/>", j)) { selfClosing = true; j += 2; break; }
        let k = j;
        while (k < html.length && !/[\s=/>]/.test(html[k])) k += 1;
        const name = html.slice(j, k);
        let value = "";
        j = k;
        while (/\s/.test(html[j])) j += 1;
        if (html[j] === "=") {
          j += 1;
          while (/\s/.test(html[j])) j += 1;
          const quote = html[j];
          if (quote === '"' || quote === "'") {
            const end = html.indexOf(quote, j + 1);
            value = html.slice(j + 1, end);
            j = end + 1;
          } else {
            let e = j;
            while (e < html.length && !/[\s>]/.test(html[e])) e += 1;
            value = html.slice(j, e);
            j = e;
          }
        } else if (!name) {
          j += 1; // a stray character: skip it
          continue;
        }
        // HTML attribute names ignore case (React writes srcSet, Vue srcset), and a parser fixes SVG's case anyway.
        node.attrs.push([name.toLowerCase(), decode(value)]);
      }
      current().children.push(node);
      if (!selfClosing && !VOID.has(node.tag.toLowerCase())) stack.push(node);
      i = j;
      continue;
    }
    const next = html.indexOf("<", i + (html[i] === "<" ? 1 : 0));
    const text = decode(html.slice(i, next < 0 ? html.length : next));
    const siblings = current().children;
    if (typeof siblings[siblings.length - 1] === "string") siblings[siblings.length - 1] += text;
    else siblings.push(text);
    i = next < 0 ? html.length : next;
  }
  return top;
}

/** `a:b; c:d(e;f)` → ["a:b", "c:d(e;f)"]: declarations split at top-level semicolons, spacing trimmed. */
function styleDeclarations(style) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= style.length; i += 1) {
    const char = style[i];
    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if ((char === ";" && depth === 0) || i === style.length) {
      const declaration = style.slice(start, i).trim();
      start = i + 1;
      if (!declaration) continue;
      const colon = declaration.indexOf(":");
      const name = declaration.slice(0, colon).trim();
      out.push(`${name.startsWith("--") ? name : name.toLowerCase()}:${declaration.slice(colon + 1).trim()}`);
    }
  }
  return out;
}

const REFERENCE_ATTRS = new Set(["for", "aria-labelledby", "aria-describedby", "aria-controls", "aria-owns", "aria-activedescendant", "aria-details", "aria-errormessage", "headers", "list", "form"]);

/**
 * React's useId («r1», _r_1_) and Vue's (v-0) differ: ids become #1, #2… in document order, references follow. A radio
 * group's `name` made by useId (Rating, OpinionScale) counts as one; a name built around one (`zen-slots-«r1»`,
 * ScheduleSlotPicker) has that part marked generated; a name the caller passes stays as written.
 */
const GENERATED_ID = /^(_R_\w+_|_r_\w+_|«r\w+»|:r\w+:|v-[\w-]+)$/;
// Not after a letter or digit, so a name of the caller's own (`dev-2026`) keeps its `v-2026`.
const EMBEDDED_ID = /(?<![A-Za-z0-9])(?:_R_\w+?_|_r_\w+?_|«r\w+»|:r\w+:|v-\d+(?:-\d+)*)/g;
export function canonicalIds(tree) {
  const ids = new Map();
  const collect = (node) => {
    if (typeof node === "string") return;
    for (const [name, value] of node.attrs) if ((name === "id" || (name === "name" && GENERATED_ID.test(value))) && !ids.has(value)) ids.set(value, `#${ids.size + 1}`);
    node.children.forEach(collect);
  };
  collect(tree);
  // A reference to an element the server does not draw (a closed list's `aria-controls`, `zen-select-«r2»-popover`)
  // has nothing to pair with: the generated part inside it is what differs.
  const map = (value) => ids.get(value) ?? value.replace(EMBEDDED_ID, "@generated");
  const rewrite = (node) => {
    if (typeof node === "string") return;
    node.attrs = node.attrs.map(([name, value]) => {
      if (name === "id") return [name, map(value)];
      if (name === "name") return [name, GENERATED_ID.test(value) ? map(value) : value.replace(EMBEDDED_ID, "@generated")];
      if (REFERENCE_ATTRS.has(name)) return [name, value.split(/\s+/).filter(Boolean).map(map).join(" ")];
      let out = value.replace(/url\(\s*['"]?#([^)'"]+)['"]?\s*\)/g, (_m, id) => `url(${ids.has(id) ? ids.get(id) : `#${id}`})`);
      if ((name === "href" || name === "xlink:href") && out.startsWith("#") && ids.has(out.slice(1))) out = ids.get(out.slice(1));
      return [name, out];
    });
    node.children.forEach(rewrite);
  };
  rewrite(tree);
}

export function serialize(node, depth = 0, lines = []) {
  const pad = "  ".repeat(depth);
  if (typeof node === "string") {
    if (node) lines.push(`${pad}${JSON.stringify(node)}`);
    return lines;
  }
  if (node.tag === "#root") {
    node.children.forEach((child) => serialize(child, depth, lines));
    return lines;
  }
  const attrs = node.attrs
    .map(([name, value]) => {
      if (name === "class") return [name, value.split(/\s+/).filter(Boolean).sort().join(" ")];
      if (name === "style") return [name, styleDeclarations(value).join("; ")];
      return [name, value];
    })
    .filter(([name, value]) => !((name === "class" || name === "style") && !value))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, value]) => ` ${name}=${JSON.stringify(value)}`)
    .join("");
  lines.push(`${pad}<${node.tag}${attrs}>`);
  node.children.forEach((child) => serialize(child, depth + 1, lines));
  return lines;
}

export function canonicalHtml(html) {
  const tree = parseHtml(html);
  canonicalIds(tree);
  return serialize(tree).join("\n");
}
