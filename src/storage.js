import { day, demoKey, encode64, encoder, vault } from "./data.js";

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

export async function readVault() {
  await pendingWrite;
  try {
    if (globalThis.indexedDB) {
      const stored = await withVaultStore("readonly", (store) =>
        store.get(vault),
      );
      if (stored !== undefined) return stored;
    }
  } catch (error) {
    const legacy = localStorage.getItem(vault);
    if (legacy !== null) return legacy;
    throw error;
  }
  return localStorage.getItem(vault);
}

async function writeVault(stored) {
  await withVaultStore("readwrite", (store) => store.put(stored, vault));
  try {
    localStorage.removeItem(vault);
  } catch {
    // The committed IndexedDB record takes precedence over any legacy copy.
  }
}

export async function storeVault(stored) {
  if (typeof stored !== "string" || !stored.length) {
    throw new TypeError("Expected an encrypted workspace backup.");
  }
  await queueWrite(() => writeVault(stored));
}

export async function persist(data, auth) {
  if (data.demo) {
    const practice = {
      ...data,
      classes: data.classes.map((classroom) => ({
        ...classroom,
        assignments: classroom.assignments.map(
          ({ notes, ...assignment }) => assignment,
        ),
      })),
    };
    sessionStorage.setItem(demoKey, JSON.stringify(practice));
    return;
  }

  await queueWrite(async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      auth.key,
      encoder.encode(JSON.stringify(data)),
    );
    const stored = JSON.stringify({
      salt: auth.salt,
      iv: encode64(iv),
      cipher: encode64(cipher),
    });
    await writeVault(stored);
  });
}

export async function downloadBackup() {
  const stored = await readVault();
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
