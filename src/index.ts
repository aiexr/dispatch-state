export interface Assignment {
  readonly crewIds: readonly string[];
  readonly vehicleIds: readonly string[];
  readonly driverId: string | null;
}

export interface PlannedStop {
  readonly id: string;
  /** Omitted fields inherit route defaults. A null driver means unassigned. */
  readonly assignment?: Partial<Assignment>;
}

export interface LockedStop {
  readonly id: string;
  readonly assignment: Assignment;
}

export interface DispatchState {
  readonly defaults: Assignment;
  /** Reached or passed stops, in their original order. */
  readonly locked: readonly LockedStop[];
  readonly future: readonly PlannedStop[];
}

export type DispatchErrorCode =
  | 'INVALID_ID'
  | 'INVALID_ASSIGNMENT'
  | 'DUPLICATE_ID'
  | 'UNKNOWN_STOP'
  | 'LOCKED_STOP';

export class DispatchError extends Error {
  constructor(readonly code: DispatchErrorCode, message: string) {
    super(message);
    this.name = 'DispatchError';
  }
}

function validateId(id: string): void {
  if (typeof id !== 'string' || id.length === 0 || id.trim() !== id) {
    throw new DispatchError('INVALID_ID', 'IDs must be non-empty strings without edge whitespace.');
  }
}

function validateUnique(ids: readonly string[]): void {
  const seen = new Set<string>();
  for (const id of ids) {
    validateId(id);
    if (seen.has(id)) throw new DispatchError('DUPLICATE_ID', 'IDs must be unique within their list.');
    seen.add(id);
  }
}

function immutableIds(ids: readonly string[]): readonly string[] {
  if (!Array.isArray(ids)) {
    throw new DispatchError('INVALID_ASSIGNMENT', 'Crew and vehicle IDs must be arrays.');
  }
  validateUnique(ids);
  return Object.freeze([...ids]);
}

function resolve(defaults: Assignment, override?: Partial<Assignment>): Assignment {
  const crewIds = immutableIds(override?.crewIds === undefined ? defaults.crewIds : override.crewIds);
  const vehicleIds = immutableIds(override?.vehicleIds === undefined ? defaults.vehicleIds : override.vehicleIds);
  const driverId = override?.driverId === undefined ? defaults.driverId : override.driverId;
  if (driverId !== null) {
    validateId(driverId);
    if (!crewIds.includes(driverId)) {
      throw new DispatchError('INVALID_ASSIGNMENT', 'An assigned driver must belong to the effective crew.');
    }
  }
  return Object.freeze({ crewIds, vehicleIds, driverId });
}

function cloneFuture(
  stops: readonly PlannedStop[],
  defaults: Assignment,
  locked: readonly LockedStop[],
): readonly PlannedStop[] {
  validateUnique(stops.map(stop => stop.id));
  const protectedIds = new Set(locked.map(stop => stop.id));
  return Object.freeze(stops.map(stop => {
    if (protectedIds.has(stop.id)) {
      throw new DispatchError('LOCKED_STOP', 'A locked stop cannot be added to the future route.');
    }
    const assignment = stop.assignment;
    if (assignment === undefined) return Object.freeze({ id: stop.id });
    if (!assignment || typeof assignment !== 'object' || Array.isArray(assignment)) {
      throw new DispatchError('INVALID_ASSIGNMENT', 'Stop overrides must be an assignment object.');
    }
    const effective = resolve(defaults, assignment);
    // Keep overrides distinct from defaults, so future default changes still apply.
    return Object.freeze({
      id: stop.id,
      assignment: Object.freeze({
        ...(assignment.crewIds === undefined ? {} : { crewIds: effective.crewIds }),
        ...(assignment.vehicleIds === undefined ? {} : { vehicleIds: effective.vehicleIds }),
        ...(assignment.driverId === undefined ? {} : { driverId: effective.driverId }),
      }),
    });
  }));
}

function immutableState(defaults: Assignment, locked: readonly LockedStop[], future: readonly PlannedStop[]): DispatchState {
  return Object.freeze({ defaults, locked, future });
}

export function createRoute(defaults: Assignment, stops: readonly PlannedStop[]): DispatchState {
  const copied = resolve(defaults);
  return immutableState(copied, Object.freeze([]), cloneFuture(stops, copied, []));
}

/** Look up the historically recorded or currently effective assignment. */
export function assignmentAt(state: DispatchState, stopId: string): Assignment {
  validateId(stopId);
  const historical = state.locked.find(stop => stop.id === stopId);
  if (historical) return historical.assignment;
  const planned = state.future.find(stop => stop.id === stopId);
  if (!planned) throw new DispatchError('UNKNOWN_STOP', 'No stop with that ID exists.');
  return resolve(state.defaults, planned.assignment);
}

/**
 * Record progress to a stop; snapshot the effective assignments for it and
 * every stop preceding it in the original prefix. Repeated progress to a
 * locked stop is a no-op. This does not assert completion of skipped stops.
 */
export function lockThrough(state: DispatchState, stopId: string): DispatchState {
  validateId(stopId);
  if (state.locked.some(stop => stop.id === stopId)) return state;
  const index = state.future.findIndex(stop => stop.id === stopId);
  if (index < 0) throw new DispatchError('UNKNOWN_STOP', 'No stop with that ID exists.');
  const newLocked = state.future.slice(0, index + 1).map(stop => Object.freeze({
    id: stop.id,
    assignment: resolve(state.defaults, stop.assignment),
  }));
  return immutableState(
    state.defaults,
    Object.freeze([...state.locked, ...newLocked]),
    Object.freeze(state.future.slice(index + 1)),
  );
}

/**
 * Replace the full future suffix, including order and overrides. Locked stops
 * are not accepted as input and cannot be removed, reassigned, or reordered.
 */
export function reviseFuture(
  state: DispatchState,
  future: readonly PlannedStop[],
  defaults: Assignment = state.defaults,
): DispatchState {
  const copied = resolve(defaults);
  return immutableState(copied, state.locked, cloneFuture(future, copied, state.locked));
}
