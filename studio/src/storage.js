export async function storage(op, key, value) {
  const db = await new Promise((resolve, reject) => {
    const r = indexedDB.open("pixel-studio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("projects");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
        "projects",
        op === "put" ? "readwrite" : "readonly",
      ),
      store = tx.objectStore("projects");
    const req =
      op === "put"
        ? store.put(value, key)
        : op === "list"
          ? store.getAllKeys()
          : store.get(key);
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
