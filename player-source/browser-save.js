(() => {
  if (new URLSearchParams(location.search).get("source") === "local") return;
  const databaseName = 'dbz-tempo-private-saves';
  const storeName = 'files';
  const isSave = path => /^\/Save(?:\d+|_Auto)\.rvdata$/i.test(path ?? '');
  Module.preRun.unshift(() => {
    const dependency = 'dbz-save-restore';
    Module.addRunDependency(dependency);
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => {
      console.error('Browser save storage could not open', request.error);
      Module.removeRunDependency(dependency);
    };
    request.onsuccess = () => {
      const db = request.result;
      const restore = db.transaction(storeName).objectStore(storeName).openCursor();
      restore.onsuccess = () => {
        const cursor = restore.result;
        if (!cursor) {
          Module.removeRunDependency(dependency);
          return;
        }
        try {
          if (isSave(cursor.key)) FS.writeFile(cursor.key, new Uint8Array(cursor.value));
        } catch (error) {
          console.error('Unable to restore save', cursor.key, error);
        }
        cursor.continue();
      };
      restore.onerror = () => Module.removeRunDependency(dependency);

      const close = FS.close;
      FS.close = function (stream) {
        const path = stream.path;
        const saveWritten = isSave(path) && (stream.flags & 3) !== 0;
        const result = close.call(this, stream);
        if (saveWritten) {
          try {
            const bytes = FS.readFile(path);
            const transaction = db.transaction(storeName, 'readwrite');
            transaction.objectStore(storeName).put(bytes, path);
            transaction.oncomplete = () => console.info('Browser save stored:', path);
            transaction.onerror = () => console.error('Save could not persist:', path, transaction.error);
          } catch (error) {
            console.error('Save could not persist:', path, error);
          }
        }
        return result;
      };
    };
  });
})();
