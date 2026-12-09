// Minimal in-memory Web Storage for lib/ code that reads sessionStorage /
// localStorage directly (send-flow, saved-recipients). Deterministic per file —
// each test file gets a fresh environment.
const makeStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
  };
};

globalThis.sessionStorage = makeStorage();
globalThis.localStorage = makeStorage();
