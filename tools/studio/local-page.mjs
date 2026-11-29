// A builder page kept in the browser (Studio builder GĐ2): "local:<id>.zen.tsx". It always imports from the package.
// A leaf module (no imports): slots.mjs and source-helpers.mjs both read it, and they import each other through
// jsx-source.mjs, so a constant in either one could be read before it is set.
export const LOCAL_PAGE = /^local:[a-z0-9][a-z0-9-]*\.zen\.tsx$/;
