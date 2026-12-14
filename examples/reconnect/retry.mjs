import { initial, pickup, relief, replay, start, submit } from '../reconnect.mjs';

// Only one tab writes. Both sides of this fictional exchange share ONE record.
// A failed setItem leaves the previous checkpoint (including its outbox) intact.
export const key = 'dispatch-state:example:market:v1';

export function empty() {
  return { events: [], queued: null, cursor: 0, receipt: null };
}

export function queue() {
  return { ...empty(), queued: pickup };
}

export function loseReply(state) {
  const accepted = submit(initial().office, state.queued);
  const replacement = submit(accepted.office, relief);
  return { ...state, events: replacement.office.events };
}

export function retry(state) {
  if (!state.queued || !state.events.length) return state;
  const office = { route: replay(start(), state.events).route, events: state.events };
  const saved = submit(office, state.queued);
  const device = replay(start(), saved.office.events);
  return {
    events: saved.office.events, queued: null,
    cursor: device.cursor, receipt: saved.receipt.sequence,
  };
}

// Accept only the bounded checkpoints this exact scenario can write. Never
// apply untrusted commands from storage or silently discard an unreadable queue.
const committed = [
  { sequence: 1, command: pickup },
  { sequence: 2, command: relief },
];
const checkpoints = [
  queue(),
  { ...queue(), events: committed },
  { events: committed, queued: null, cursor: 2, receipt: 1 },
].map(state => JSON.stringify(state));

export function load(storage) {
  const raw = storage.getItem(key);
  if (raw === null) return empty();
  if (!checkpoints.includes(raw)) throw Error('Unknown checkpoint');
  return JSON.parse(raw);
}

export function next(storage) {
  const state = load(storage);
  if (state.receipt) return state;
  const updated = !state.queued ? queue() : state.events.length ? retry(state) : loseReply(state);
  storage.setItem(key, JSON.stringify(updated));
  return updated;
}
