/*
 * A provided context value that follows its sources (React: a context value re-created on each render). Vue injects once,
 * in setup; a view whose properties are read from `read()` on each access lets a descendant that reads it while
 * rendering, or in a computed, track what it depends on (ZenProvider's modes and labels; Layout's frame modes do the same).
 */

/** An object whose properties are read from `read()` each time. */
export function liveView<T extends object>(read: () => T): T {
  return new Proxy({} as T, {
    get: (_target, key) => Reflect.get(read(), key),
    has: (_target, key) => key in read(),
    ownKeys: () => Reflect.ownKeys(read()),
    getOwnPropertyDescriptor: (_target, key) => {
      const descriptor = Reflect.getOwnPropertyDescriptor(read(), key);
      return descriptor && { ...descriptor, configurable: true };
    },
  });
}
