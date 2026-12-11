import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const HISTORY_PATH = path.join(DATA_DIR, 'history.json');

let writeQueue = Promise.resolve();

function enqueueWrite(task) {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => {});
  return run;
}

async function readAll() {
  try {
    const content = await fs.readFile(HISTORY_PATH, 'utf8');
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed)) {
      throw new Error('History file must contain a JSON array');
    }
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeAll(items) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(HISTORY_PATH, JSON.stringify(items, null, 2), 'utf8');
}

export function appendHistory(input, result) {
  return enqueueWrite(async () => {
    const items = await readAll();
    const record = {
      id: crypto.randomUUID(),
      input,
      result,
      createdAt: new Date().toISOString(),
    };
    items.push(record);
    await writeAll(items);
    return record;
  });
}

export async function getHistory(limit) {
  await writeQueue;
  const items = await readAll();
  const newestFirst = [...items].reverse();
  if (typeof limit === 'number') {
    return newestFirst.slice(0, limit);
  }
  return newestFirst;
}

export function clearHistory() {
  return enqueueWrite(async () => {
    await writeAll([]);
  });
}