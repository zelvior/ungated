/*
 * UNGATED — IndexedDB wrapper
 * Persists user bookmarks locally in the browser. No backend, no network.
 * Bookmark shape: { id, url, title, savedAt } — `id` matches SITES[].id in data.js
 */
var BookmarkDB = (function () {
  const DB_NAME = "ungated";
  const STORE = "bookmarks";
  let _db;

  // Open (or reuse) the database connection.
  function open() {
    if (_db) return Promise.resolve(_db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => {
        _db = req.result;
        resolve(_db);
      };
      req.onerror = () => reject(req.error);
    });
  }

  // Run `fn(store)` inside a transaction; resolves with the request's result.
  function withStore(mode, fn) {
    return open().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(STORE, mode);
          const out = fn(tx.objectStore(STORE));
          tx.oncomplete = () => resolve(out ? out.result : undefined);
          tx.onerror = () => reject(tx.error);
        })
    );
  }

  return {
    /** All saved bookmarks. */
    getAll: () => withStore("readonly", (s) => s.getAll()),
    /** Create or overwrite a bookmark. */
    save: (bookmark) => withStore("readwrite", (s) => s.put(bookmark)),
    /** Delete a bookmark by site id. */
    remove: (id) => withStore("readwrite", (s) => s.delete(id)),
    /** True if a site id is already saved. */
    has: async (id) => (await withStore("readonly", (s) => s.get(id))) != null,
  };
})();
