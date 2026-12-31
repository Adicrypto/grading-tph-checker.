import { openDB } from 'idb';
import type { DBSchema } from 'idb';

export interface AttendanceItem {
  id: string;
  checker: string;
  date: string;
  time: string;
  timestamp: number;
  method: 'biometric';
  status: 'success';
}

interface GradingDB extends DBSchema {
  records: {
    key: string;
    value: any;
  };
  attendance: {
    key: string;
    value: AttendanceItem;
  };
}

const dbPromise = openDB<GradingDB>('grading-tph-db', 2, {
  upgrade(db, oldVersion) {
    if (!db.objectStoreNames.contains('records')) {
      db.createObjectStore('records', { keyPath: 'id' });
    }
    if (oldVersion < 2 && !db.objectStoreNames.contains('attendance')) {
      db.createObjectStore('attendance', { keyPath: 'id' });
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
    if (!existing) await tx.store.put(record);
  }
  await tx.done;
}

export async function deleteRecord(id: string) {
  const db = await dbPromise;
  await db.delete('records', id);
}

export async function getAttendance() {
  const db = await dbPromise;
  return db.getAll('attendance');
}

export async function saveAttendance(item: AttendanceItem) {
  const db = await dbPromise;
  await db.put('attendance', item);
}

export async function migrateAttendance(items: AttendanceItem[]) {
  const db = await dbPromise;
  const tx = db.transaction('attendance', 'readwrite');
  for (const item of items) {
    const existing = await tx.store.get(item.id);
    if (!existing) await tx.store.put(item);
  }
  await tx.done;
}

export async function exportBackup() {
  const records = await getRecords();
  const attendance = await getAttendance();

  return {
    app: 'Grading TPH Checker',
    version: 2,
    createdAt: new Date().toISOString(),
    records,
    attendance,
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

  if (Array.isArray(data.attendance)) {
    await migrateAttendance(data.attendance);
  }

  return data.records.length;
}
