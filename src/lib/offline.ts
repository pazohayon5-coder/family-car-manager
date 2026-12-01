// Tiny IndexedDB cache for emergency documents (works with no network).
const DB = "fleet-docs";
const STORE = "docs";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export type CachedDoc = { blob: Blob; docId: string; fileName: string; mimeType: string; cachedAt: number };

export async function putDoc(key: string, doc: CachedDoc) {
  const db = await open();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(doc, key);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

export async function getDoc(key: string): Promise<CachedDoc | undefined> {
  const db = await open();
  return new Promise((res, rej) => {
    const req = db.transaction(STORE).objectStore(STORE).get(key);
    req.onsuccess = () => res(req.result as CachedDoc | undefined);
    req.onerror = () => rej(req.error);
  });
}

/** Fetch a document and keep a copy in IndexedDB; on failure return the cached copy. */
export async function loadDoc(key: string, docId: string, url: string, fileName: string, mimeType: string): Promise<CachedDoc | undefined> {
  try {
    const cached = await getDoc(key);
    if (cached && cached.docId === docId) return cached;
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const doc = { blob: await res.blob(), docId, fileName, mimeType, cachedAt: Date.now() };
    await putDoc(key, doc);
    return doc;
  } catch {
    // Offline or the file could not be fetched: use the saved copy only if it is this very document,
    // never an older one (that showed the old sample after a family member replaced it).
    const cached = await getDoc(key).catch(() => undefined);
    return cached && cached.docId === docId ? cached : undefined;
  }
}
