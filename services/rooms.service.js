import { randomUUID } from 'node:crypto';
import { readRooms, changeRooms } from '../models/rooms.repository.js';

export const types = ['single', 'double', 'suite', 'dorm'];
export const sorts = ['number', 'pricePerNight', 'capacity', 'floor'];
export const schema = {
  number: { type: 'string', required: true, min: 1, max: 32 },
  type: { type: 'enum', required: true, values: types },
  capacity: { type: 'integer', required: true, min: 1, max: 12 },
  pricePerNight: { type: 'number', required: true, min: 1, max: 10000000 },
  floor: { type: 'integer', required: true, min: 1, max: 100 },
  amenities: { type: 'string', max: 500 },
  description: { type: 'string', max: 500 },
};

export async function list(query) {
  const {
    q = '',
    type = '',
    sort = 'number',
    order = 'asc',
    page = '1',
    limit = '6',
  } = query;
  if (
    [q, type, sort, order, page, limit].some((v) => typeof v !== 'string') ||
    (type && !types.includes(type)) ||
    !sorts.includes(sort) ||
    !['asc', 'desc'].includes(order) ||
    !/^[1-9]\d{0,6}$/.test(page) ||
    !/^[1-9]\d{0,2}$/.test(limit) ||
    Number(limit) > 100
  ) {
    throw Object.assign(
      new Error('Invalid room filters, sort order or page.'),
      { name: 'InvalidQuery' },
    );
  }
  const term = q.trim().toLowerCase();
  const rooms = (await readRooms()).filter(
    (room) =>
      (!type || room.type === type) &&
      [room.number, room.type, room.description, ...room.amenities].some((s) =>
        s?.toLowerCase().includes(term),
      ),
  );
  rooms.sort((a, b) => {
    const diff =
      sort === 'number'
        ? a.number.localeCompare(b.number, 'en', { numeric: true })
        : a[sort] - b[sort];
    return order === 'asc' ? diff : -diff;
  });
  return {
    rooms,
    filters: { q, type, sort, order, limit: Number(limit), page: Number(page) },
  };
}
export async function find(id) {
  return (await readRooms()).find((room) => room.id === id);
}
export function save(values, id) {
  return changeRooms((rooms) => {
    const current = rooms.find((room) => room.id === id);
    if (id && !current) return null;
    if (
      rooms.some(
        (room) =>
          room.id !== id &&
          room.number.toLowerCase() === values.number.toLowerCase(),
      )
    ) {
      const message = 'This room number is already in use.';
      throw Object.assign(new Error(message), {
        name: 'DuplicateRoom',
        errors: { number: message },
      });
    }
    const now = new Date().toISOString();
    const room = current ?? { id: randomUUID(), createdAt: now };
    Object.assign(room, values, {
      amenities: (values.amenities || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      description: values.description || '',
      updatedAt: now,
    });
    if (!current) rooms.push(room);
    return room;
  });
}
export function remove(id) {
  return changeRooms((rooms) => {
    const index = rooms.findIndex((room) => room.id === id);
    if (index < 0) return false;
    rooms.splice(index, 1);
    return true;
  });
}
