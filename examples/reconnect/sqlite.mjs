// Two files, one fictional route. Each operation opens a fresh connection.
import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { replay, start, submit } from '../reconnect.mjs';

function transaction(file, work) {
  const db = new DatabaseSync(file);
  try {
    db.exec(`
      PRAGMA busy_timeout = 5000;
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS edits (
        sequence INTEGER PRIMARY KEY CHECK(sequence > 0), key TEXT UNIQUE NOT NULL,
        stop TEXT, van TEXT, CHECK ((stop IS NULL) != (van IS NULL))
      ) STRICT;
      CREATE TABLE IF NOT EXISTS outbox (
        slot INTEGER PRIMARY KEY CHECK(slot = 1), key TEXT NOT NULL, stop TEXT NOT NULL
      ) STRICT;
    `);
    const result = work(db);
    db.exec('COMMIT');
    return result;
  } finally {
    db.close(); // Closing with an open transaction rolls back a failed edit.
  }
}

function read(db) {
  const events = db.prepare('SELECT * FROM edits ORDER BY sequence').all()
    .map(({ sequence, key, stop, van }) => ({
      sequence, command: stop === null ? { key, van } : { key, stop },
    }));
  const pending = db.prepare('SELECT key, stop FROM outbox').get();
  return { events, ...replay(start(), events), pending };
}

function append(db, { sequence, command: { key, stop, van } }) {
  db.prepare('INSERT INTO edits VALUES (?, ?, ?, ?)').run(sequence, key, stop ?? null, van ?? null);
}

export function snapshot(file) {
  return transaction(file, read);
}

// One outstanding pickup at a time. Never overwrite a pending request.
export function queue(tablet, { key, stop }) {
  transaction(tablet, db => {
    db.prepare('INSERT INTO outbox VALUES (1, ?, ?)').run(key, stop);
  });
}

export function record(office, command) {
  return transaction(office, db => {
    // Hold the writer lock across lookup, validation and append. The event
    // itself is both the route change and its uniquely keyed receipt.
    const before = read(db);
    const { receipt, office: updated } = submit(before, command);
    if (updated !== before) append(db, receipt);
    return { receipt, events: updated.events };
  });
}

export function send(tablet, office, { dropReply = false } = {}) {
  const { pending } = snapshot(tablet);
  if (!pending) return;
  const { receipt, events } = record(office, pending);
  if (dropReply) return; // Office commit succeeded. Nothing acknowledged locally.

  transaction(tablet, db => {
    const local = read(db);
    if (local.pending?.key !== pending.key || local.pending.stop !== pending.stop) {
      return; // Another sender already completed this request.
    }
    // A receipt is not a cursor. Apply the intervening edits and clear the
    // outbox together, so a failed checkpoint still leaves a retryable pickup.
    if (!isDeepStrictEqual(local.events, events.slice(0, local.cursor))) {
      throw new Error('The office history does not match this tablet');
    }
    const missing = events.slice(local.cursor);
    replay(local, missing);
    for (const event of missing) append(db, event);
    db.exec('DELETE FROM outbox WHERE slot = 1');
  });
  return receipt.sequence;
}
