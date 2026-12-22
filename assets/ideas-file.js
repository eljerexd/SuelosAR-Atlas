// Archivo de ideas elegido por el usuario (File System Access API: Edge o Chrome de escritorio).
// Solo se toca ese archivo. El permiso queda recordado en IndexedDB de este navegador.
const DB = "atlas-ideas-file";
const STORE = "handles";
const TYPES = [{ description: "Ideas de Atlas", accept: { "application/json": [".json"] } }];

export const supported = () => typeof window.showSaveFilePicker === "function" && typeof window.showOpenFilePicker === "function";

function request(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

export const savedHandle = () => request("readonly", (s) => s.get("ideas")).catch(() => null);
export const remember = (handle) => request("readwrite", (s) => s.put(handle, "ideas")).catch(() => null);
export const forget = () => request("readwrite", (s) => s.delete("ideas")).catch(() => null);

// Crear es una ventana de «guardar»; usar uno existente es la de «abrir», que no borra su contenido.
export const createFile = () => window.showSaveFilePicker({ suggestedName: "atlas_ideas.json", types: TYPES });
export const openFile = async () => (await window.showOpenFilePicker({ types: TYPES }))[0];

export async function allowed(handle, ask = false) {
  if (!handle.queryPermission) return true;
  const options = { mode: "readwrite" };
  if ((await handle.queryPermission(options)) === "granted") return true;
  return ask && (await handle.requestPermission(options)) === "granted";
}

export const readText = async (handle) => (await handle.getFile()).text();

export async function writeText(handle, text) {
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
}
