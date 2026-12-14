# dispatch-state

A TypeScript library for changing delivery routes mid-shift. If a van breaks down after the first stop, you can send a different crew to the remaining stops without changing who drove the first leg.

Requires Node.js 22 or newer. No runtime dependencies.

## Try a lost reply

What if a tablet adds a pickup, loses the reply, then retries after the office sends a different van? Watch the office and tablet side by side, then replay the edits. Market should appear once, and the depot should still show Van 1.

From the repository root, build the React example with public npm dependencies. No GitHub Packages token needed.

```sh
npm --prefix examples/reconnect ci --ignore-scripts
npm --prefix examples/reconnect run build
```

Open `examples/reconnect/dist/index.html` in a browser. You can copy this single file to another computer and run it offline.

The [example app](examples/reconnect.mjs) keeps a request log in memory for one route and one writer. It checks for retries and catches up on missed edits. The library protects reached stops. Real deployments need durable storage and concurrency controls.

## Install from GitHub Packages

Add this line to your project’s `.npmrc`:

```ini
@aiexr:registry=https://npm.pkg.github.com
```

Use a GitHub personal access token **(classic)** with `read:packages` as the password when prompted. Don’t commit the token. See [GitHub’s npm registry guide](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry).

```sh
npm login --scope=@aiexr --auth-type=legacy --registry=https://npm.pkg.github.com
npm install @aiexr/dispatch-state
```

## Change the remaining stops

```ts
import { createRoute, lockThrough, reviseFuture, assignmentAt } from '@aiexr/dispatch-state';

const route = createRoute(
  { crewIds: ['p1'], vehicleIds: ['van1'], driverId: 'p1' },
  [{ id: 'a' }, { id: 'b' }, { id: 'c', assignment: { driverId: null } }],
);
const started = lockThrough(route, 'a');

// Swap the two remaining stops and send a replacement crew.
const revised = reviseFuture(
  started,
  [started.future[1]!, started.future[0]!],
  { crewIds: ['p2'], vehicleIds: ['van2'], driverId: 'p2' },
);

assignmentAt(revised, 'a').vehicleIds; // ['van1']
assignmentAt(revised, 'b').driverId;   // 'p2'
assignmentAt(revised, 'c').driverId;   // null
```

- `createRoute(defaults, stops)` checks IDs and assignments and returns an immutable route.
- `lockThrough(state, stopId)` saves the assignments for that stop and all earlier stops. It records progress without marking skipped stops complete.
- `reviseFuture(state, stops, defaults?)` replaces all remaining stops. You can’t reuse a locked ID. Omitted fields inherit the route defaults. Set `driverId: null` to leave a stop unassigned.
- `assignmentAt(state, stopId)` returns the saved assignment for a locked stop or the current assignment for a future stop.

Invalid operations throw `DispatchError` with a `code` you can check. Use states created by the library. It doesn’t validate imported snapshots. Your application handles storage, concurrent edits, identities, routing and ETAs.

## Run locally

```sh
npm ci
npm test
npm run demo
```

[MIT license](LICENSE) · [Ko-fi](https://ko-fi.com/aiexr)
