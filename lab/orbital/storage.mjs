import { library } from "./model.mjs?v=0.8.2-web.2";

// One snapshot per tab. A failed read must never become an empty-library write.
export function openLibrary(storage, warn, locks) {
  const key = "orbital.web.v1";
  let snapshot,
    initial,
    writable = true;
  const stop = (message) => {
    writable = false;
    warn(message);
    return false;
  };
  try {
    snapshot = storage().getItem(key);
    if (snapshot !== null) initial = library(snapshot);
  } catch {
    stop(
      snapshot != null
        ? "Saved events could not be read. The original data is protected. Changes here are temporary."
        : "Storage unavailable. Changes will only last this session.",
    );
  }
  async function save(value) {
    if (!writable) return false;
    try {
      // Capture the edit immediately. Compare and commit inside one origin-wide lock.
      const next = JSON.stringify(value);
      const commit = () => {
        if (!writable) return false;
        const store = storage();
        if (store.getItem(key) !== snapshot)
          return stop(
            "Saved events changed in another tab. Your changes here are temporary. Reload to read the latest saved events.",
          );
        store.setItem(key, next);
        snapshot = next;
        return true;
      };
      return locks ? await locks.request(key, commit) : commit();
    } catch {
      return stop("Could not save. Changes will only last this session.");
    }
  }
  return { initial, save };
}
