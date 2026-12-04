// -----------------------------
// Stale-on-error fallback for shared, cached data (the catalogue).
// Wraps a loader: every success is remembered per argument list, and if a
// later load fails (database down, network error) the last good copy is
// served instead of an error page, and the failure is logged.
// -----------------------------

// shortcut: the copy lives in this server instance's memory, so a brand-new
// instance with the database already down has nothing to serve; upgrade to a
// persistent cache handler if that ever matters.
export function withLastGood<A extends unknown[], T>(
  name: string,
  load: (...args: A) => Promise<T>,
): (...args: A) => Promise<T> {
  const last = new Map<string, T>();
  return async (...args: A) => {
    const key = JSON.stringify(args);
    try {
      const value = await load(...args);
      last.set(key, value);
      return value;
    } catch (error) {
      if (!last.has(key)) throw error;
      console.error(
        `${name}: load failed, serving the last good copy`,
        error instanceof Error ? error.message : error,
      );
      return last.get(key)!;
    }
  };
}
