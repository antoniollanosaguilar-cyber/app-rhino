const DB_NAME = 'FabricationEngineDB';
const DB_VERSION = 2;
const STORE_NAME = 'recentFiles';

let dbInstance = null;

const getDB = () => {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'name' });
      }
    };

    request.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };

    request.onerror = (e) => {
      reject(e.target.error);
    };
  });
};

/**
 * Guarda un archivo en la base de datos local (IndexedDB)
 * Limita el historial a los 5 más recientes.
 */
export const saveRecentFile = async (name, size, arrayBuffer) => {
  try {
    const db = await getDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    // Guardar o actualizar el archivo actual
    const record = {
      name,
      size,
      timestamp: Date.now(),
      data: arrayBuffer
    };

    store.put(record);

    // Limitar a los 5 más recientes de manera atómica en la misma transacción
    const files = [];
    const cursorRequest = store.openCursor();
    cursorRequest.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        files.push({ name: cursor.value.name, timestamp: cursor.value.timestamp });
        cursor.continue();
      } else {
        files.sort((a, b) => b.timestamp - a.timestamp);
        if (files.length > 5) {
          const filesToDelete = files.slice(5);
          for (const f of filesToDelete) {
            store.delete(f.name);
          }
        }
      }
    };

    await new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch (error) {
    console.error('Error al guardar archivo en el historial:', error);
  }
};

/**
 * Obtiene los metadatos de los archivos recientes (sin el ArrayBuffer, para velocidad)
 */
export const getRecentFilesMetadata = async () => {
  try {
    const db = await getDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    const files = [];
    return new Promise((resolve, reject) => {
      const request = store.openCursor();
      request.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
          const { name, size, timestamp } = cursor.value;
          files.push({ name, size, timestamp });
          cursor.continue();
        } else {
          // Ordenar por fecha desc
          files.sort((a, b) => b.timestamp - a.timestamp);
          resolve(files);
        }
      };
      request.onerror = (e) => reject(e.target.error);
    });
  } catch (error) {
    console.error('Error al recuperar historial:', error);
    return [];
  }
};

/**
 * Obtiene el ArrayBuffer de un archivo por su nombre
 */
export const getRecentFileData = async (name) => {
  try {
    const db = await getDB();
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.get(name);
      request.onsuccess = (e) => {
        if (e.target.result) {
          resolve(e.target.result.data);
        } else {
          reject(new Error('Archivo no encontrado'));
        }
      };
      request.onerror = (e) => reject(e.target.error);
    });
  } catch (error) {
    console.error('Error al recuperar datos del archivo:', error);
    throw error;
  }
};

/**
 * Borra un archivo del historial
 */
export const deleteRecentFile = async (name) => {
  try {
    const db = await getDB();
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);

    return new Promise((resolve, reject) => {
      const request = store.delete(name);
      request.onsuccess = () => resolve();
      request.onerror = (e) => reject(e.target.error);
    });
  } catch (error) {
    console.error('Error al borrar del historial:', error);
  }
};
