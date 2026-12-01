/** Per-viewer conveniences in localStorage. Storage can be missing or throw; then the fallback wins. */
const KEY = (k: string) => `expenses.${k}`;

export function getPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(KEY(key));
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function setPref(key: string, value: unknown): void {
  try {
    localStorage.setItem(KEY(key), JSON.stringify(value));
  } catch {
    // private mode or blocked storage: not remembered, nothing else breaks
  }
}
