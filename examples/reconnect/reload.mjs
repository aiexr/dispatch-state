import { rows, start, replay } from '../reconnect.mjs';
import { key, load, next } from './retry.mjs';

const get = id => document.getElementById(id);
const action = get('action');

function draw(state) {
  const { events, queued, cursor, receipt } = state;
  const office = replay(start(), events);
  const tablet = replay(start(), events.slice(0, cursor));
  for (const [name, snapshot] of [['office', office], ['tablet', tablet]]) {
    const list = get(name);
    list.replaceChildren();
    for (const { id, van, reached } of rows(snapshot.route)) {
      const item = document.createElement('li');
      const label = document.createElement('span');
      const vehicle = document.createElement('strong');
      label.textContent = id + (reached ? ' ✓' : '');
      vehicle.textContent = van;
      item.append(label, vehicle);
      list.append(item);
    }
  }
  get('log').textContent = events.length + ' edits';
  get('cursor').textContent = cursor + ' applied';
  get('queue').textContent = queued ? '1 queued · ' + queued.key : 'Queue empty';
  get('reload').hidden = !queued;
  action.hidden = !!receipt;
  if (receipt) {
    get('title').textContent = 'One pickup. Both views match.';
    get('note').textContent = 'Retry returned receipt #' + receipt + '. The tablet caught up on both edits. Reload again and the queue stays empty.';
  } else if (events.length) {
    get('title').textContent = 'The reply never arrived.';
    get('note').textContent = 'The office saved Market and sent Van 2. Reload the page, then retry the same pickup. Watch the edit count.';
    action.textContent = 'Retry req-17';
  } else if (queued) {
    get('title').textContent = 'Market is waiting to send.';
    get('note').textContent = 'The tablet saved the request locally. Next, let the office accept it but lose the reply.';
    action.textContent = 'Send & drop reply';
  } else {
    get('title').textContent = 'Can a pickup survive a reload?';
    get('note').textContent = 'Van 1 reached the depot. Add a market pickup while the tablet is offline.';
    action.textContent = 'Queue pickup';
  }
  get('dashboard').hidden = false;
}

function run(operation) {
  try {
    draw(operation(window.localStorage));
  } catch {
    get('dashboard').hidden = action.hidden = get('reload').hidden = true;
    get('queue').textContent = 'Storage error';
    get('title').textContent = 'Couldn’t read or save this example.';
    get('note').textContent = 'Allow local storage and reload. If the saved data is damaged, Reset clears only this example.';
  }
}

action.onclick = () => run(next);
get('reload').onclick = () => location.reload();
get('reset').onclick = () => run(storage => {
  storage.removeItem(key);
  return load(storage);
});
run(load);
