import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const file =
  process.env.ROOMS_FILE ||
  fileURLToPath(new URL('../data/rooms.json', import.meta.url));
export async function readRooms() {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

// Serialize the entire read-modify-write cycle within this server.
let queue = Promise.resolve();
export function changeRooms(change) {
  const task = queue.then(async () => {
    const rooms = await readRooms();
    const result = change(rooms);
    await fs.writeFile(file + '.tmp', JSON.stringify(rooms, null, 2) + '\n');
    await fs.rename(file + '.tmp', file);
    return result;
  });
  queue = task.catch(() => {});
  return task;
}
