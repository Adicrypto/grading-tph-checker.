import { openDB } from 'idb';
import type { DBSchema } from 'idb';

interface GradingDB extends DBSchema {
  records: {
    key: string;
    value: any;
  };
}

const dbPromise = openDB<GradingDB>('grading-tph-db', 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains('records')) {
      db.createObjectStore('records', { keyPath: 'id' });
    }
  },
});

export async function getRecords() {
  const db = await dbPromise;
  return db.getAll('records');
}

export async function saveRecord(record: any) {
  const db = await dbPromise;
  await db.put('records', record);
}

export async function saveRecords(records: any[]) {
  const db = await dbPromise;
  const tx = db.transaction('records', 'readwrite');

  for (const record of records) {
    await tx.store.put(record);
  }

  await tx.done;
}

export async function migrateRecords(records: any[]) {
  const db = await dbPromise;
  const tx = db.transaction('records', 'readwrite');

  for (const record of records) {
    const existing = await tx.store.get(record.id);
    if (!existing) {
      await tx.store.put(record);
    }
  }

  await tx.done;
}

export async function deleteRecord(id: string) {
  const db = await dbPromise;
  await db.delete('records', id);
}
export async function exportBackup() {
  const records = await getRecords();

  return {
    app: 'Grading TPH Checker',
    version: 1,
    createdAt: new Date().toISOString(),
    records,
  };
}

export async function importBackup(data: any) {
  if (
    !data ||
    data.app !== 'Grading TPH Checker' ||
    !Array.isArray(data.records)
  ) {
    throw new Error('File backup tidak valid');
  }

  await migrateRecords(data.records);
  return data.records.length;
}
