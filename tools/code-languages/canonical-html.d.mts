/** An element as the comparison sees it: tag, attributes (names in lower case) and children (text as strings). */
export interface CanonicalNode {
  tag: string;
  attrs: [string, string][];
  children: (CanonicalNode | string)[];
}
export function parseHtml(html: string): CanonicalNode;
/** Generated ids become #1, #2… in document order; references to them follow. */
export function canonicalIds(tree: CanonicalNode): void;
/** One line per element or text, indented by depth; attributes, classes and style declarations sorted. */
export function serialize(node: CanonicalNode | string, depth?: number, lines?: string[]): string[];
export function canonicalHtml(html: string): string;
