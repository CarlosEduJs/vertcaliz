import { getDescendantIds } from "@/lib/domain";
import type { Edital, Item } from "@/lib/types";

const DB_NAME = "vertcaliz";
const DB_VERSION = 1;

const STORE_EDITAIS = "editais";
const STORE_ITENS = "itens";
const STORE_META = "meta";

export type MetaKey = "schemaVersion" | "ultimoBackup" | "editalAtivoId";

interface MetaRecord<T = unknown> {
  chave: MetaKey;
  valor: T;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB não está disponível."));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_EDITAIS)) {
        const editaisStore = db.createObjectStore(STORE_EDITAIS, {
          keyPath: "id",
        });
        editaisStore.createIndex("arquivado", "arquivado", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_ITENS)) {
        const itensStore = db.createObjectStore(STORE_ITENS, {
          keyPath: "id",
        });
        itensStore.createIndex("editalId", "editalId", { unique: false });
        itensStore.createIndex("editalId_parentId", ["editalId", "parentId"], {
          unique: false,
        });
      }

      if (!db.objectStoreNames.contains(STORE_META)) {
        const metaStore = db.createObjectStore(STORE_META, {
          keyPath: "chave",
        });
        metaStore.put({ chave: "schemaVersion", valor: 1 });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Falha ao abrir IndexedDB."));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transação abortada."));
  });
}

export async function getAllEditais(): Promise<Edital[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EDITAIS, "readonly");
  const store = tx.objectStore(STORE_EDITAIS);
  const all = await reqToPromise<Edital[]>(store.getAll());
  return all.sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}

export async function saveEdital(edital: Edital): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EDITAIS, "readwrite");
  tx.objectStore(STORE_EDITAIS).put(edital);
  await txDone(tx);
}

function normalizeItem(item: Item): Item {
  return { ...item, peso: item.peso ?? null };
}

export async function getAllItens(): Promise<Item[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_ITENS, "readonly");
  const itens = await reqToPromise<Item[]>(tx.objectStore(STORE_ITENS).getAll());
  return itens.map(normalizeItem);
}

export async function getItensByEdital(editalId: string): Promise<Item[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_ITENS, "readonly");
  const index = tx.objectStore(STORE_ITENS).index("editalId");
  const itens = await reqToPromise<Item[]>(index.getAll(IDBKeyRange.only(editalId)));
  return itens.map(normalizeItem);
}

export async function saveItem(item: Item): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_ITENS, STORE_EDITAIS], "readwrite");
  tx.objectStore(STORE_ITENS).put(item);

  const editaisStore = tx.objectStore(STORE_EDITAIS);
  const edital = await reqToPromise<Edital | undefined>(editaisStore.get(item.editalId));
  if (edital) {
    editaisStore.put({ ...edital, atualizadoEm: Date.now() });
  }

  await txDone(tx);
}

export async function saveItensBulk(editalId: string, itens: Item[]): Promise<void> {
  if (itens.length === 0) return;
  const db = await openDatabase();
  const tx = db.transaction([STORE_ITENS, STORE_EDITAIS], "readwrite");
  const itensStore = tx.objectStore(STORE_ITENS);
  for (const item of itens) {
    itensStore.put(item);
  }

  const editaisStore = tx.objectStore(STORE_EDITAIS);
  const edital = await reqToPromise<Edital | undefined>(editaisStore.get(editalId));
  if (edital) {
    editaisStore.put({ ...edital, atualizadoEm: Date.now() });
  }

  await txDone(tx);
}

/**
 * Exclui um item e todos os seus descendentes em cascata.
 */
export async function deleteItemCascade(editalId: string, itemId: string): Promise<string[]> {
  const editalItens = await getItensByEdital(editalId);
  const idsToDelete = [itemId, ...getDescendantIds(editalItens, itemId)];

  const db = await openDatabase();
  const tx = db.transaction([STORE_ITENS, STORE_EDITAIS], "readwrite");
  const itensStore = tx.objectStore(STORE_ITENS);

  for (const id of idsToDelete) {
    itensStore.delete(id);
  }

  const editaisStore = tx.objectStore(STORE_EDITAIS);
  const edital = await reqToPromise<Edital | undefined>(editaisStore.get(editalId));
  if (edital) {
    editaisStore.put({ ...edital, atualizadoEm: Date.now() });
  }

  await txDone(tx);
  return idsToDelete;
}

/**
 * Exclui um edital e todos os seus itens em cascata.
 */
export async function deleteEditalCascade(editalId: string): Promise<void> {
  const editalItens = await getItensByEdital(editalId);
  const db = await openDatabase();
  const tx = db.transaction([STORE_EDITAIS, STORE_ITENS], "readwrite");
  tx.objectStore(STORE_EDITAIS).delete(editalId);

  const itensStore = tx.objectStore(STORE_ITENS);
  for (const item of editalItens) {
    itensStore.delete(item.id);
  }

  await txDone(tx);
}

export async function saveEditalWithItens(edital: Edital, itens: Item[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_EDITAIS, STORE_ITENS], "readwrite");
  tx.objectStore(STORE_EDITAIS).put(edital);
  const itensStore = tx.objectStore(STORE_ITENS);
  for (const item of itens) {
    itensStore.put(item);
  }
  await txDone(tx);
}

export async function saveEditaisWithItensBulk(editais: Edital[], itens: Item[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_EDITAIS, STORE_ITENS], "readwrite");
  const editaisStore = tx.objectStore(STORE_EDITAIS);
  const itensStore = tx.objectStore(STORE_ITENS);

  for (const edital of editais) {
    editaisStore.put(edital);
  }
  for (const item of itens) {
    itensStore.put(item);
  }

  await txDone(tx);
}

export async function getMeta<T = unknown>(chave: MetaKey): Promise<T | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, "readonly");
  const record = await reqToPromise<MetaRecord<T> | undefined>(
    tx.objectStore(STORE_META).get(chave),
  );
  return record?.valor;
}

export async function setMeta<T = unknown>(chave: MetaKey, valor: T): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, "readwrite");
  tx.objectStore(STORE_META).put({ chave, valor });
  await txDone(tx);
}
