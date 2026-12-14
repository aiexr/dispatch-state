import assert from 'node:assert/strict';
import test from 'node:test';
import { advance, initial, pickup, relief, replay, rows, start, submit } from '../examples/reconnect.mjs';

test('a lost reply and retry do not duplicate a stop or reverse a newer edit', () => {
  const first = initial();
  const lost = advance(first);
  assert.equal(lost.office.events.length, 1);
  assert.equal(lost.device, first.device);
  const swapped = advance(lost);
  const retry = advance(swapped);
  assert.equal(retry.receipt, lost.office.events[0]);
  assert.equal(retry.office, swapped.office);
  assert.equal(retry.device.cursor, 0);
  assert.deepEqual(rows(retry.office.route), [
    { id: 'Depot', reached: true, van: 'Van 1' },
    { id: 'Pier', reached: false, van: 'Van 2' },
    { id: 'Market', reached: false, van: 'Van 2' },
  ]);
  const synced = advance(retry);
  assert.equal(synced.device.cursor, 2);
  assert.deepEqual(synced.device.route, synced.office.route);
  const repeated = advance(synced);
  assert.equal(repeated.device.route, synced.device.route);
  assert.deepEqual(advance(repeated), first);
});

test('resume from a partial stream, ignore overlaps and reject gaps', () => {
  const saved = submit(initial().office, pickup);
  const { office } = submit(saved.office, relief);
  const partial = replay(start(), [saved.receipt]);
  assert.throws(() => replay(start(), office.events.slice(1)), /Missing event/);
  assert.deepEqual(replay(partial, office.events.slice(1)).route, office.route);
  assert.deepEqual(replay(partial, office.events).route, office.route);
  assert.deepEqual(replay(start(), office.events).route, office.route);
});

test('different edits cannot borrow a receipt; the library rejects duplicate stop IDs', () => {
  const { office } = submit(initial().office, pickup);
  assert.throws(() => submit(office, { ...pickup, stop: 'West' }), /key reused/);
  assert.throws(() => submit(office, { ...pickup, key: 'fresh' }), { code: 'DUPLICATE_ID' });
  assert.equal(office.events.length, 1);
});
