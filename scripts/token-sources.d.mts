/** The 11 Figma JSON exports in tokens/source/figma and the slug each is built under. */
export const SOURCE_FILES: ReadonlyArray<readonly [file: string, slug: string]>;
/** The collections of a tokens/source/figma listing: the 11 Figma exports first, then the ones made in Zen Studio. */
export function sourceFiles(names: Iterable<string>): Array<readonly [file: string, slug: string]>;
/** A collection made in Zen Studio (not one of the 11 Figma exports): one mode, declared on :root. */
export function isCreatedSlug(slug: string): boolean;
