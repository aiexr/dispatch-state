// Shared by the browser example and Node tests. All events are local and fictional.
import { assignmentAt, createRoute, lockThrough, reviseFuture } from '@aiexr/dispatch-state';

export const pickup = Object.freeze({ key: 'req-17', stop: 'Market' });
export const relief = Object.freeze({ key: 'req-18', van: 'Van 2' });

export function start() {
  const plan = createRoute(
    { crewIds: ['Jo'], vehicleIds: ['Van 1'], driverId: 'Jo' },
    [{ id: 'Depot' }, { id: 'Pier' }],
  );
  return { route: lockThrough(plan, 'Depot'), cursor: 0 };
}

export function rows(route) {
  return [...route.locked, ...route.future].map(({ id }, index) => ({
    id, reached: index < route.locked.length, van: assignmentAt(route, id).vehicleIds[0],
  }));
}

// Only two commands exist in this example: add a stop or change the remaining van.
function apply(route, command) {
  if (command.stop) {
    return reviseFuture(route, [...route.future, { id: command.stop }]);
  }
  return reviseFuture(route, route.future, { ...route.defaults, vehicleIds: [command.van] });
}

// The app, not dispatch-state, owns receipts. One writer, one route, no database.
export function submit(office, command) {
  const saved = office.events.find(event => event.command.key === command.key);
  if (saved) {
    if (saved.command.stop !== command.stop || saved.command.van !== command.van) {
      throw new Error('Request key reused for a different edit');
    }
    return { office, receipt: saved };
  }

  const route = apply(office.route, command);
  const receipt = { sequence: office.events.length + 1, command: { ...command } };
  return { office: { route, events: [...office.events, receipt] }, receipt };
}

export function replay(device, events) {
  let { route, cursor } = device;
  for (const { sequence, command } of events) {
    if (sequence <= cursor) continue;
    if (sequence !== cursor + 1) throw new Error('Missing event. Resume from the last cursor.');
    route = apply(route, command);
    cursor = sequence;
  }
  return { route, cursor };
}

export function initial() {
  const device = start();
  return { device, office: { route: device.route, events: [] }, step: 0 };
}

// Each click advances the same scenario; no timers, server or network required.
export function advance(state) {
  const { step, device, office } = state;
  switch (step) {
    case 0: {
      // The office records the pickup. The tablet never sees the reply.
      const committed = submit(office, pickup);
      return { ...state, office: committed.office, step: 1 };
    }
    case 1:
      return { ...state, office: submit(office, relief).office, step: 2 };
    case 2: {
      // A receipt confirms one edit. It must not advance the device's event cursor.
      const retried = submit(office, pickup);
      return { ...state, ...retried, step: 3 };
    }
    case 3:
      return { ...state, device: replay(device, office.events.slice(device.cursor)), step: 4 };
    case 4:
      return { ...state, device: replay(device, office.events), step: 5 };
    default:
      return initial();
  }
}
