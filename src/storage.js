import { day, encode64, encoder, vault } from "./data.js";

const databaseName = "booktick.teacher";
const storeName = "vault";
let pendingWrite = Promise.resolve();

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("IndexedDB is unavailable."));
      return;
    }

    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Another tab is blocking workspace storage."));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
  });
}

async function withVaultStore(mode, operation) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const request = operation(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => {
        reject(
          transaction.error ?? new Error("Workspace storage was interrupted."),
        );
      };
    });
  } finally {
    database.close();
  }
}

function queueWrite(write) {
  const result = pendingWrite.then(write);
  pendingWrite = result.catch(() => {});
  return result;
}

function slot(uid) {
  if (!uid) throw Error("A signed-in teacher is required.");
  return vault + "." + uid;
}

export async function readVault(uid) {
  await pendingWrite;
  return (
    (await withVaultStore("readonly", (store) => store.get(slot(uid)))) ?? null
  );
}

// Pre-account workspaces can only be claimed with their original password.
export async function readLegacy() {
  await pendingWrite;
  return (
    (await withVaultStore("readonly", (store) => store.get(vault))) ??
    localStorage.getItem(vault)
  );
}

export function persist(data, auth, { first = false, legacy } = {}) {
  const owner = auth.uid;
  const key = slot(owner);
  if (data.demo) throw Error("Sample records cannot be saved");
  return queueWrite(async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: encoder.encode(owner) },
      auth.key,
      encoder.encode(JSON.stringify(data)),
    );
    const stored = JSON.stringify({
      owner,
      salt: auth.salt,
      iv: encode64(iv),
      cipher: encode64(cipher),
    });
    await withVaultStore("readwrite", (store) => {
      if (!legacy)
        return first ? store.add(stored, key) : store.put(stored, key);
      const request = store.get(vault);
      request.onsuccess = () => {
        if ((request.result ?? localStorage.getItem(vault)) !== legacy) {
          store.transaction.abort();
          return;
        }
        store.add(stored, key);
        store.delete(vault);
      };
      return request;
    });
    if (legacy) localStorage.removeItem(vault);
  });
}

export async function downloadBackup(uid, active) {
  const stored = await readVault(uid);
  if (!active()) return;
  if (stored === null) throw new Error("No encrypted workspace was found.");

  const url = URL.createObjectURL(
    new Blob([stored], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `NicEdu-${day()}.json`;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
