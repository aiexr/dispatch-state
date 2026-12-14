import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { advance, initial, rows } from '../reconnect.mjs';

const scenes = [
  {
    title: 'Did the pickup save?',
    note: 'Van 1 just reached the depot. Add a pickup at the market, but cut the connection before the tablet gets a reply.',
    action: 'Add pickup & drop reply',
    code: "const route = lockThrough(plan, 'Depot');\nassignmentAt(route, 'Depot').vehicleIds;\n// ['Van 1']",
    detail: 'The library saves the depot assignment. Later edits can only affect stops ahead.',
  },
  {
    title: 'The office got it. The tablet didn’t.',
    note: 'Request req-17 added Market. While the tablet is offline, Van 1 breaks down. Send Van 2 for the remaining stops.',
    action: 'Send Van 2',
    code: "reviseFuture(route, [\n  ...route.future,\n  { id: 'Market' }\n]);",
    detail: 'The office records the new route and a receipt together. Losing the reply doesn’t undo the edit.',
  },
  {
    title: 'One route, two views.',
    note: 'The depot still shows Van 1. The tablet missed both edits. Reconnect and retry the original pickup with the same key.',
    action: 'Reconnect & retry req-17',
    code: "reviseFuture(route, route.future, {\n  ...route.defaults,\n  vehicleIds: ['Van 2']\n});",
    detail: 'The library updates both future stops. The driver’s tablet still holds its original snapshot.',
  },
  {
    title: 'One pickup, even after retrying.',
    note: 'The office returned the original receipt. That confirms the pickup, but the tablet still needs the latest route.',
    action: 'Sync missed edits',
    code: 'const saved = office.events.find(\n  e => e.command.key === command.key\n);\n// Same edit? Return its receipt.',
    detail: 'This check belongs to the app. Reusing a key for a different edit fails. A new key with the same stop ID would hit DUPLICATE_ID.',
  },
  {
    title: 'Both views match.',
    note: 'The tablet applied the pickup, then the van change. What happens if the same events arrive again?',
    action: 'Replay both events',
    code: 'const missed = office.events.slice(\n  device.cursor\n);\nreplay(device, missed);',
    detail: 'The app applies edits in order, using reviseFuture for each one. A gap in the sequence stops replay.',
  },
  {
    title: 'Two events. Still one pickup.',
    note: 'The tablet skipped events it had already applied. Market appears once and Van 1 is still on the depot record.',
    action: 'Run again',
    code: 'if (sequence <= cursor) continue;\n// Both edits were already applied.',
    detail: 'The receipt kept a duplicate write out of the log. The cursor kept duplicate reads off the tablet.',
  },
];

function Route({ name, route, position, other }) {
  const stops = rows(route);
  const comparison = rows(other);
  return <section className="route">
    <h2>{name} <small>{position}</small></h2>
    <ol>
      {stops.map(({ id, reached, van }, index) =>
        <li key={id} className={comparison[index]?.van !== van ? 'changed' : ''}>
          <span className="pin" aria-hidden="true">{reached ? '✓' : index + 1}</span>
          <span>{id}<small>{reached ? 'Reached' : 'Planned'}</small></span>
          <strong>{van}</strong>
        </li>)}
    </ol>
  </section>;
}

function App() {
  const [state, setState] = useState(initial);
  const { device, office, step, receipt } = state;
  const scene = scenes[step];
  const offline = step === 1 || step === 2;
  return <main>
    <header><b>dispatch-state</b><span>Local simulation</span>
      {step > 0 && step < 5 && <button className="reset" onClick={() => setState(initial())}>Reset</button>}
    </header>
    <section className="scene">
      <div aria-live="polite" aria-atomic="true">
        <small>{step + 1} / {scenes.length}</small>
        <h1>{scene.title}</h1><p>{scene.note}</p>
      </div>
      <button onClick={() => setState(advance)}>{scene.action} <span aria-hidden="true">→</span></button>
    </section>
    <div className="layout">
      <div>
        <div className="routes">
          <Route name="Office" route={office.route} other={device.route} position={'Log · ' + office.events.length}/>
          <Route name="Tablet" route={device.route} other={office.route} position={offline ? 'Offline' : 'Cursor · ' + device.cursor}/>
        </div>
        <section className="log">
          <h2>Office log</h2>
          {!office.events.length && <p>No edits yet.</p>}
          {office.events.map(({ sequence, command }) => <p key={sequence}>
            <code>#{sequence} · {command.key}</code>
            {command.stop ? 'Add ' + command.stop : 'Send ' + command.van}
          </p>)}
          {receipt && <strong>Retry → receipt #{receipt.sequence}</strong>}
        </section>
      </div>
      <aside>
        <h2>{step < 3 ? 'Library call' : 'App logic'}</h2>
        <pre><code>{scene.code}</code></pre>
        <p>{scene.detail}</p>
      </aside>
    </div>
    <footer>Fictional route · The example keeps receipts and events in memory. Reloading clears both.</footer>
  </main>;
}

createRoot(document.getElementById('root')).render(<App/>);
