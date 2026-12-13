import { assignmentAt, createRoute, lockThrough, reviseFuture } from '../dist/index.js';

const planned = createRoute(
  { crewIds: ['crew-1', 'crew-2'], vehicleIds: ['truck-1'], driverId: 'crew-1' },
  [{ id: 'stop-a' }, { id: 'stop-b' }, { id: 'stop-c', assignment: { driverId: null } }],
);
const reached = lockThrough(planned, 'stop-a');

// Truck 1 breaks down. Send a replacement crew and swap the two remaining stops.
const next = reviseFuture(
  reached,
  [reached.future[1], reached.future[0]],
  { crewIds: ['crew-3'], vehicleIds: ['truck-2'], driverId: 'crew-3' },
);
for (const id of [...next.locked, ...next.future].map(stop => stop.id)) {
  const assignment = assignmentAt(next, id);
  console.log(id, assignment.vehicleIds.join(', '), assignment.driverId ?? 'unassigned');
}
