# DispatchEngine

## Simulate courier movement

With the local MongoDB replica set and API running, use a second terminal in
the repo root:

```sh
npm run simulate
```

The simulator uses existing couriers. If the local fleet is empty, run
`node scripts/seed-couriers.js` before starting it. The simulator sends location
updates about every five seconds. The dashboard refreshes automatically, and
assignment still respects each courier's availability and capacity.

Run `npm run simulate -- B C` to update only couriers B and C. Couriers that stop
reporting become stale after 30 seconds. Press Ctrl+C to stop the simulator.
