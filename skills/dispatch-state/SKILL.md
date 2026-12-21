---
name: dispatch-state
description: Use for delivery rerouting, vehicle breakdowns, mid-route crew changes, preserving reached stop history, or testing lost replies during dispatch.
---

# Revise an active route

1. Identify the last confirmed reached stop, stable stop IDs, and the effective assignments. Never infer progress from a scheduled time.
2. Use createRoute for new plans. For an existing route use the application's validated current snapshot. Call lockThrough only for confirmed progress.
3. Build the complete list of remaining stops. Retain explicit assignment overrides. A null driver intentionally stays unassigned. Show removed stops and changed crew before applying the plan.
4. Call reviseFuture on a copy. Check every locked assignment with assignmentAt and compare it with the original. Verify that each future stop occurs once and that each assigned driver belongs to that crew.
5. Use the host application's revision checks and durable retry key for persistence. Never change dispatch records while demonstrating the library.

## Local verification

From a trusted checkout, run npm ci --ignore-scripts, npm test and npm run demo. Expect stop-a on truck-1, then stop-c and stop-b on truck-2. On Node 22.13+ use node examples/reconnect/sqlite-demo.mjs to verify a lost reply. Confirm one Market stop, two edits per store and Depot on Van 1.
