import test from 'node:test';
import assert from 'node:assert/strict';
import { key, next, load } from '../examples/reconnect/retry.mjs';
import { replay, start, rows } from '../examples/reconnect.mjs';

function store() {
  const records = new Map();
  return {
    getItem: name => records.get(name) ?? null,
    setItem: (name, value) => records.set(name, value),
  };
}

test('a pending pickup survives reload before and after a lost reply', () => {
  const storage = store();
  next(storage);
  assert.equal(load(storage).queued.key, 'req-17');
  next(storage);
  const before = load(storage);
  assert.equal(before.events.length, 2);
  assert.equal(before.cursor, 0);
  assert.deepEqual(before.queued, before.events[0].command);
  next(storage);
  const after = load(storage);
  assert.equal(after.receipt, 1);
  assert.equal(after.cursor, 2);
  assert.equal(after.queued, null);
  assert.deepEqual(after.events, before.events);
  assert.deepEqual(rows(replay(start(), after.events).route), [
    { id: 'Depot', reached: true, van: 'Van 1' },
    { id: 'Pier', reached: false, van: 'Van 2' },
    { id: 'Market', reached: false, van: 'Van 2' },
  ]);
  assert.deepEqual(next(storage), after);
});

test('a failed checkpoint is safe to retry at each transition', () => {
  const storage = store();
  const blocked = { ...storage, setItem() { throw Error('Quota'); } };
  for (let i = 0; i < 3; i++) {
    const prior = load(storage);
    assert.throws(() => next(blocked), /Quota/);
    assert.deepEqual(load(storage), prior);
    next(storage);
  }
  assert.equal(load(storage).receipt, 1);
});

test('unrecognized or mismatched stored commands never get sent or overwritten', () => {
  const storage = store();
  next(storage);
  next(storage);
  const record = load(storage);
  record.queued.stop = 'Alternate';
  for (const raw of ['garbage', JSON.stringify(record)]) {
    storage.setItem(key, raw);
    assert.throws(() => next(storage), /Unknown checkpoint/);
    assert.equal(storage.getItem(key), raw);
  }
});
