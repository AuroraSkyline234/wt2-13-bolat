import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { validate } from '../middlewares/validate.js';

const dir = await mkdtemp(join(tmpdir(), 'altau-'));
process.env.ROOMS_FILE = join(dir, 'rooms.json');
const fixtures = ['101', '102', '103'].map((number, index) => ({
  id: 'room-' + index,
  number,
  type: 'double',
  capacity: 2,
  pricePerNight: 15000 + 1000 * index,
  floor: 1,
  amenities: ['Wi-Fi'],
}));
await writeFile(process.env.ROOMS_FILE, JSON.stringify(fixtures));
after(() => rm(dir, { recursive: true, force: true }));
const { default: app } = await import('../app.js');
const client = request(app);
const room = {
  number: 'Test-B',
  type: 'double',
  capacity: 2,
  pricePerNight: 30000,
  floor: 2,
  amenities: 'TV, Desk',
  description: '<script>alert(1)</script>',
};
const post = (path, data) => client.post(path).type('form').send(data);

test('list filters text and enum and sorts rates', async () => {
  const { body } = await client
    .get('/api/rooms?q=WI-FI&type=double&sort=pricePerNight&order=desc')
    .expect(200);
  assert.ok(body.length >= 2);
  assert.ok(
    body.every(
      (r, i) =>
        r.type === 'double' &&
        (!i || body[i - 1].pricePerNight >= r.pricePerNight),
    ),
  );
});
test('pagination keeps filters and order', async () => {
  const { text } = await client
    .get('/rooms?type=double&limit=1&order=desc')
    .expect(200);
  assert.match(text, /type=double.*order=desc.*limit=1.*page=2/);
  const { body } = await client.get('/api/rooms?limit=1&page=2').expect(200);
  assert.equal(body.length, 1);
});
test('bad query values return 400', async () => {
  for (const query of [
    'sort=id',
    'order=up',
    'type=unknown',
    'page=0',
    'limit=101',
    'q=x&q=y',
  ]) {
    await client.get('/api/rooms?' + query).expect(400);
    await client.get('/rooms?' + query).expect(400);
  }
});
test('details and missing endpoints use JSON', async () => {
  const { body } = await client.get('/api/rooms');
  await client.get('/api/rooms/' + body[0].id).expect(200, body[0]);
  for (const url of ['/api/rooms/missing', '/api/missing']) {
    const res = await client.get(url).expect(404);
    assert.equal(res.body.error, 'NotFound');
  }
  await client.get('/rooms/missing').expect(404).expect('Content-Type', /html/);
});
test('calculator API validates dates and returns A1 total', async () => {
  const query = {
    nightlyRate: 10000,
    checkIn: '2026-05-01',
    checkOut: '2026-05-03',
    extraBed: 'no',
    season: 'mid',
    guests: 2,
  };
  const res = await client.get('/api/calculate').query(query).expect(200);
  assert.equal(res.body.total, 20400);
  await client
    .get('/api/calculate')
    .query({ ...query, checkOut: query.checkIn })
    .expect(400);
  await client
    .get('/calculator')
    .query({ ...query, guests: 13 })
    .expect(400);
});
test('schema collects errors including invalid calendar dates', () => {
  const check = validate({
    day: { type: 'date' },
    name: { type: 'string', min: 2 },
    amount: { type: 'number', min: 1 },
    kind: { type: 'enum', values: ['a'] },
    count: { type: 'integer' },
    title: { required: true, type: 'string' },
  });
  let error;
  check(
    {
      body: { day: '2025-02-29', name: 'x', amount: 0, kind: 'b', count: 1.2 },
    },
    {},
    (err) => {
      error = err;
    },
  );
  assert.equal(error.status, 400);
  assert.equal(Object.keys(error.errors).length, 6);
  const req = {
    body: {
      day: '2024-02-29',
      name: 'ok',
      amount: '2.5',
      kind: 'a',
      count: '3',
      title: ' Test ',
    },
  };
  check(req, {}, assert.ifError);
  assert.equal(req.validated.amount, 2.5);
  assert.equal(req.validated.title, 'Test');
});
test('invalid create preserves values and reports multiple fields', async () => {
  const { text } = await post('/rooms', {
    ...room,
    capacity: 13,
    floor: 0,
  }).expect(400);
  assert.match(text, /Test-B/);
  assert.match(text, /1 to 12/);
  assert.match(text, /1 to 100/);
});
test('create, escape, edit, persist and delete', async () => {
  await client.get('/rooms/new').expect(200);
  const created = await post('/rooms', room).expect(303);
  const path = created.headers.location.split('?')[0];
  const { text } = await client.get(created.headers.location).expect(200);
  assert.ok(text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!text.includes(room.description));
  const { body } = await client.get('/api' + path).expect(200);
  assert.deepEqual(body.amenities, ['TV', 'Desk']);
  await client.get(path + '/edit').expect(200);
  await post(path, { ...room, type: 'invalid' }).expect(400);
  await post(path, { ...room, number: '101' }).expect(409);
  await post(path, { ...room, capacity: 3 })
    .expect(303)
    .expect('Location', path + '?msg=updated');
  const saved = JSON.parse(await readFile(process.env.ROOMS_FILE, 'utf8')).find(
    (r) => r.id === body.id,
  );
  assert.equal(saved.capacity, 3);
  assert.equal(saved.createdAt, body.createdAt);
  await post(path + '/delete', {})
    .expect(303)
    .expect('Location', '/rooms?msg=deleted');
  await client.get(path).expect(404);
});
test('simultaneous creates cannot reuse a room number', async () => {
  const results = await Promise.all([
    post('/rooms', room),
    post('/rooms', { ...room, number: 'test-b' }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [303, 409]);
});
