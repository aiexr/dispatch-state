# Dispatch State

**Change the rest of a delivery route without rewriting its history.** A truck breaks down after stop A. Dispatch reverses B and C and sends a new crew. Who drove each leg?

| Stop | Original plan | After the breakdown | Driver |
| --- | --- | --- | --- |
| A · reached | 1st · Truck 1 | 1st · Truck 1 | crew-1 |
| C · upcoming | 3rd · Truck 1 | 2nd · Truck 2 | Unassigned |
| B · upcoming | 2nd · Truck 1 | 3rd · Truck 2 | crew-3 |

A stays locked to Truck 1. C keeps its explicit driver vacancy. B inherits the replacement crew.

**TypeScript · Immutable snapshots · Node.js 22+ · Zero runtime dependencies · [MIT](https://github.com/aiexr/dispatch-state/blob/main/LICENSE)**

## Try the breakdown

Run this from a terminal with Git and Node. The demo uses local data and needs no GitHub Packages credentials.

```sh
git clone https://github.com/aiexr/dispatch-state.git
cd dispatch-state
npm ci --ignore-scripts
npm run demo
```

```text
stop-a truck-1 crew-1
stop-c truck-2 unassigned
stop-b truck-2 crew-3
```

## Four operations

```js
import { createRoute, lockThrough, reviseFuture, assignmentAt } from '@aiexr/dispatch-state'

const route = createRoute(
  { crewIds: ['crew-1', 'crew-2'], vehicleIds: ['truck-1'], driverId: 'crew-1' },
  [{ id: 'A' }, { id: 'B' }, { id: 'C', assignment: { driverId: null } }]
)
const reached = lockThrough(route, 'A')
const next = reviseFuture(reached, [...reached.future].reverse(), {
  crewIds: ['crew-3'], vehicleIds: ['truck-2'], driverId: 'crew-3'
})

console.log(assignmentAt(next, 'A').vehicleIds) // ['truck-1']
console.log(assignmentAt(next, 'C').driverId)   // null
console.log(assignmentAt(next, 'B').driverId)   // 'crew-3'
```

- `createRoute` validates unique stop IDs and crew assignments. An assigned driver must be on that crew.
- `lockThrough` saves the effective assignments up to and including that stop. Passing a stop does not establish proof of delivery.
- `reviseFuture` takes the **entire remaining list**. Omitting a future stop removes it. Reusing a locked ID throws `DispatchError` with code `LOCKED_STOP`.
- `assignmentAt` returns the saved assignment for a locked stop or the current assignment for an upcoming one.

Use states produced by the library. Your application owns snapshot validation, persistence, conflict handling and routing decisions.

## What happens when a tablet loses the reply?

The tablet adds a pickup at Market. The office receives it, the sender exits before recording the reply, and dispatch sends Van 2. On Node 22.13+ run the [SQLite replay](https://github.com/aiexr/dispatch-state/blob/main/examples/reconnect/sqlite-demo.mjs) after the build above.

```sh
node examples/reconnect/sqlite-demo.mjs
npm test
```

Expect **one** Market pickup, both stores at edit 2, and the depot still assigned to Van 1. The [two-store tests](https://github.com/aiexr/dispatch-state/blob/main/test/sqlite.test.mjs) show how the example persists a request key. That retry logic lives in the example.

For a visual walkthrough, build the [React example](https://github.com/aiexr/dispatch-state/tree/main/examples/reconnect) and open `examples/reconnect/dist/index.html` locally.

```sh
npm --prefix examples/reconnect ci --ignore-scripts
npm --prefix examples/reconnect run build
```

## Install from GitHub Packages

[GitHub Packages](https://github.com/aiexr/dispatch-state/pkgs/npm/dispatch-state) requires a GitHub classic token with `read:packages` for installation. Enter it at the password prompt only. Keep credentials out of the repository. This command configures the whole `@aiexr` scope for GitHub Packages.

```sh
npm login --scope=@aiexr --auth-type=legacy --registry=https://npm.pkg.github.com
npm install @aiexr/dispatch-state
```

## Coding agents

[Read the route editing skill](https://github.com/aiexr/dispatch-state/blob/main/skills/dispatch-state/SKILL.md) or install it with `npx skills add aiexr/dispatch-state --skill dispatch-state`. It covers reached stops, inherited assignments and offline retries.

For a general test of duplicate writes, see [Retry Check](https://github.com/aiexr/retry-check).
