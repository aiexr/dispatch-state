# dispatch-state

Change the rest of a delivery route without rewriting the part the crew already reached.

`dispatch-state` is a small, dependency-free TypeScript library. A route has defaults, optional per-stop assignments, and a locked prefix. When a crew reaches a stop, its effective assignment and those before it are snapshotted. You can reorder, add, remove or reassign future stops without changing that history.

```ts
import { createRoute, lockThrough, reviseFuture, assignmentAt } from '@aiexr/dispatch-state';

const route = createRoute(
  { crewIds: ['p1'], vehicleIds: ['van1'], driverId: 'p1' },
  [{ id: 'a' }, { id: 'b' }, { id: 'c', assignment: { driverId: null } }],
);
const started = lockThrough(route, 'a');
const revised = reviseFuture(
  started,
  [started.future[1]!, started.future[0]!],
  { crewIds: ['p2'], vehicleIds: ['van2'], driverId: 'p2' },
);
assignmentAt(revised, 'a').vehicleIds; // ['van1']
assignmentAt(revised, 'c').driverId;   // null
```

- `createRoute(defaults, stops)` validates IDs and assignments and returns an immutable state.
- `lockThrough(state, stopId)` locks the prefix through that stop. It records route progress, not completion of every earlier stop.
- `reviseFuture(state, stops, defaults?)` replaces the entire editable suffix. A locked ID is rejected. Omitting an assignment field inherits its default; `null` explicitly leaves the driver unassigned.
- `assignmentAt(state, stopId)` gives a frozen historical assignment or today's effective one. Invalid operations throw `DispatchError` with a machine-readable `code`.

The caller owns persistence, concurrent writes, identities, routing and ETAs. This library accepts state created through its API; it is not a validator for imported route snapshots.

## Install from GitHub Packages

After the version is published, map the package scope in your project's `.npmrc`:

```ini
@aiexr:registry=https://npm.pkg.github.com
```

Authenticate with a GitHub personal access token **(classic)** with `read:packages`. Use it as the password when prompted; do not commit the token. See [GitHub's npm registry guide](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry).

```sh
npm login --scope=@aiexr --auth-type=legacy --registry=https://npm.pkg.github.com
npm install @aiexr/dispatch-state
```

## Run locally

Node.js 22 or newer. TypeScript is a build dependency only.

```sh
npm install
npm test
npm run demo
```

[License: MIT](LICENSE) · [Ko-fi](https://ko-fi.com/aiexr)
