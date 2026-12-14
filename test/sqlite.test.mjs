import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { pickup, relief, rows } from '../examples/reconnect.mjs';

// Older Node 22 builds don't include unflagged node:sqlite. The package
// itself doesn't depend on SQLite.
const [major, minor] = process.versions.node.split('.').map(Number);
const skip = (major === 22 && minor < 13) || (major === 23 && minor < 4);
const demo = fileURLToPath(new URL('../examples/reconnect/sqlite-demo.mjs', import.meta.url));
const run = promisify(execFile);

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'dispatch-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { tablet: join(dir, 'tablet.sqlite'), office: join(dir, 'office.sqlite') };
}

test('two senders exit without a reply; retry reads the actual queued key and catches up', { skip }, async t => {
  const { queue, record, send, snapshot } = await import('../examples/reconnect/sqlite.mjs');
  const { tablet, office } = fixture(t);
  const custom = { key: 'tablet-3:42', stop: 'Library' };
  queue(tablet, custom);
  assert.throws(() => queue(tablet, pickup), /UNIQUE/);
  const lose = () => run(process.execPath, [demo, '--drop-reply', tablet, office]);
  await Promise.all([lose(), lose()]);
  assert.deepEqual({ ...snapshot(tablet).pending }, custom);
  assert.equal(snapshot(tablet).cursor, 0);
  assert.deepEqual(snapshot(office).events, [{ sequence: 1, command: custom }]);
  record(office, relief);
  assert.equal(send(tablet, office), 1);
  assert.equal(send(tablet, office), undefined);
  const local = snapshot(tablet);
  assert.equal(local.pending, undefined);
  assert.equal(local.cursor, 2);
  assert.deepEqual(local, snapshot(office));
  assert.deepEqual(rows(local.route), [
    { id: 'Depot', reached: true, van: 'Van 1' },
    { id: 'Pier', reached: false, van: 'Van 2' },
    { id: 'Library', reached: false, van: 'Van 2' },
  ]);
});

test('a different payload cannot acknowledge a queued request with the same key', { skip }, async t => {
  const { queue, record, send, snapshot } = await import('../examples/reconnect/sqlite.mjs');
  const { tablet, office } = fixture(t);
  queue(tablet, pickup);
  record(office, { ...pickup, stop: 'Other' });
  assert.throws(() => send(tablet, office), /key reused/);
  assert.deepEqual({ ...snapshot(tablet).pending }, pickup);
  assert.equal(snapshot(office).cursor, 1);
});

test('failure after applying edits rolls back the whole tablet checkpoint', { skip }, async t => {
  const { DatabaseSync } = await import('node:sqlite');
  const { queue, record, send, snapshot } = await import('../examples/reconnect/sqlite.mjs');
  const { tablet, office } = fixture(t);
  queue(tablet, pickup);
  record(office, relief);
  function sql(statement) {
    const db = new DatabaseSync(tablet);
    try { db.exec(statement); } finally { db.close(); }
  }
  sql("CREATE TRIGGER fail BEFORE DELETE ON outbox BEGIN SELECT RAISE(ABORT, 'lost checkpoint'); END;");
  assert.throws(() => send(tablet, office), /lost checkpoint/);
  assert.deepEqual({ ...snapshot(tablet).pending }, pickup);
  assert.equal(snapshot(tablet).cursor, 0);
  assert.equal(snapshot(office).cursor, 2);
  sql('DROP TRIGGER fail');
  assert.equal(send(tablet, office), 2);
  assert.deepEqual(snapshot(tablet), snapshot(office));
});

test('a mismatched office history does not clear the tablet queue', { skip }, async t => {
  const { queue, record, send, snapshot } = await import('../examples/reconnect/sqlite.mjs');
  const { tablet, office } = fixture(t);
  record(tablet, relief);
  queue(tablet, pickup);
  assert.throws(() => send(tablet, office), /history does not match/);
  assert.deepEqual({ ...snapshot(tablet).pending }, pickup);
  assert.deepEqual(snapshot(tablet).events, [{ sequence: 1, command: relief }]);
});
