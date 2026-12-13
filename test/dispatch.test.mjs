import assert from 'node:assert/strict';
import test from 'node:test';
import { assignmentAt, createRoute, DispatchError, lockThrough, reviseFuture } from '../dist/index.js';

const defaults = { crewIds: ['crew-a', 'crew-b'], vehicleIds: ['truck-a'], driverId: 'crew-a' };
const code = expected => error => error instanceof DispatchError && error.code === expected;

test('a breakdown changes only future stops; reached assignment stays frozen', () => {
  const route = createRoute(defaults, [
    { id: 'first' }, { id: 'second' }, { id: 'third', assignment: { driverId: null } },
  ]);
  const active = lockThrough(route, 'first');
  const rerouted = reviseFuture(active, [active.future[1], active.future[0]], {
    crewIds: ['crew-c'], vehicleIds: ['truck-b'], driverId: 'crew-c',
  });
  assert.deepEqual(rerouted.future.map(stop => stop.id), ['third', 'second']);
  assert.deepEqual(assignmentAt(rerouted, 'first'), defaults);
  assert.deepEqual(assignmentAt(rerouted, 'third'), {
    crewIds: ['crew-c'], vehicleIds: ['truck-b'], driverId: null,
  });
  assert.equal(assignmentAt(rerouted, 'second').driverId, 'crew-c');
  assert.deepEqual(route.locked, []);
  assert.equal(route.future.length, 3);
});

test('locks the entire prefix, retaining per-stop effective overrides without mutating its input', () => {
  const mutableVehicle = ['truck-stop'];
  const route = createRoute(defaults, [
    { id: 's1', assignment: { vehicleIds: mutableVehicle } },
    { id: 's2', assignment: { crewIds: [], driverId: null } }, { id: 's3' },
  ]);
  mutableVehicle[0] = 'unexpected-mutation';
  const visited = lockThrough(route, 's2');
  assert.deepEqual(visited.locked.map(stop => stop.id), ['s1', 's2']);
  assert.deepEqual(assignmentAt(visited, 's1').vehicleIds, ['truck-stop']);
  assert.deepEqual(assignmentAt(visited, 's2').crewIds, []);
  assert.deepEqual(visited.future.map(stop => stop.id), ['s3']);
  assert.equal(lockThrough(visited, 's1'), visited);
  assert.throws(() => visited.locked[0].assignment.vehicleIds.push('break'), TypeError);
});

test('rejects unknown and duplicate IDs, invalid assignments, and attempts to change reached stops', () => {
  const route = createRoute(defaults, [{ id: 's1' }, { id: 's2' }]);
  const visited = lockThrough(route, 's1');
  assert.throws(() => lockThrough(route, 'unknown'), code('UNKNOWN_STOP'));
  assert.throws(() => assignmentAt(route, 'bad '), code('INVALID_ID'));
  assert.throws(() => reviseFuture(visited, [{ id: 's1', assignment: { driverId: null } }]), code('LOCKED_STOP'));
  assert.throws(() => reviseFuture(visited, [{ id: 's2' }, { id: 's2' }]), code('DUPLICATE_ID'));
  assert.throws(() => createRoute({ ...defaults, driverId: 'not-in-crew' }, []), code('INVALID_ASSIGNMENT'));
  assert.throws(() => createRoute({ ...defaults, vehicleIds: ['x','x'] }, []), code('DUPLICATE_ID'));
  assert.throws(() => reviseFuture(visited, [{ id: 's2', assignment: { crewIds: [] } }]), code('INVALID_ASSIGNMENT'));
});

test('future stops may be removed or added without losing locked history', () => {
  const route = lockThrough(createRoute(defaults, [{ id: 's1' }, { id: 's2' }]), 's1');
  const changed = reviseFuture(route, [{ id: 's3', assignment: { vehicleIds: [] } }]);
  assert.equal(changed.locked, route.locked);
  assert.throws(() => assignmentAt(changed, 's2'), code('UNKNOWN_STOP'));
  assert.deepEqual(assignmentAt(changed, 's3').vehicleIds, []);
});
