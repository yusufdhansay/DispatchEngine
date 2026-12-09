# DispatchEngine

## Run the assignment demo

Start Docker Desktop, then run these from the repo root:

```sh
npm ci
docker compose up -d mongo
```

The demo requires the [local MongoDB replica set](https://www.mongodb.com/docs/manual/core/replication/)
to be initialized. If this is the first time setting up MongoDB, wait for the
container to start, then run this once from the repo root:

```sh
docker compose exec mongo mongosh --quiet --eval \
  'rs.initiate({_id: "rs0", members: [{_id: 0, host: "mongo:27017"}]})'
```

Once MongoDB is primary, run `npm run demo` from the repo root.

The demo API listens on port 3001 in a temporary local database. From another
terminal, run the frontend against it:

```sh
cd frontend
npm ci
DISPATCHENGINE_API_URL=http://127.0.0.1:3001 npm run dev
```

If Vite is already running, stop it first so it picks up the new API URL. Open
the address Vite prints and click **Assign** on the pending 3 kg delivery.
Courier C wins. Expand **Why courier C?** to see that A was skipped for a stale
location and B for insufficient capacity. Click **Complete** to release C.

B and C report the same positions every five seconds so you can take your time
during the demo. Press Ctrl+C in the demo terminal to stop the API and remove
only that run's temporary database. Start it again to repeat the scenario.

## Simulate courier movement

With the local MongoDB replica set and API running, use a second terminal in
the repo root:

```sh
npm run simulate
```

The simulator uses existing couriers. If the local fleet is empty, run
`node scripts/seed-couriers.js` before starting it. The simulator sends batches of up to 100 location reports
on a four-second cycle. The dashboard refreshes automatically, and
assignment still respects each courier's availability and capacity.

Run `npm run simulate -- B C` to update only couriers B and C. Couriers that stop
reporting become stale after 30 seconds. Press Ctrl+C to stop the simulator.

## Cache the delivery list with Redis

For the regular API on port 3000, start the local Redis service:

```sh
docker compose up -d redis
```

Add this to the root `.env` and restart the API:

```dotenv
REDIS_URL=redis://127.0.0.1:6380
```

Run the following twice in quick succession:

```sh
curl -i http://127.0.0.1:3000/api/deliveries
```

The `X-Cache` header shows `MISS` when the API loads the list from MongoDB,
`HIT` when it serves the list from Redis, and `BYPASS` when Redis is disabled or
unavailable. Entries expire after 10 seconds. Creating, assigning, or
completing a delivery invalidates the cached list after the database write.
A revision check prevents a concurrent read from restoring an older list.

For a cache-off comparison, start the API with
`DELIVERY_CACHE_ENABLED=false npm start`. The assignment service continues
to use MongoDB directly in both modes. The temporary `npm run demo` launcher
also runs without Redis.

## Benchmark the dispatch API

With the local MongoDB replica set running on port 27018 and
[k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) installed, run this
from the repo root:

```sh
node benchmarks/run-fleet.js
```

The benchmark starts a separate local API on a temporary port, seeds 10,000
couriers per run, and removes the temporary databases when each run ends.
It runs three cases against the current assignment code:

| Fleet | Assignment requests offered | Location reports offered |
| --- | --- | --- |
| Stationary | 25/sec for 10 seconds | None |
| Moving | 25/sec for 10 seconds | 25 batches/sec for 15 seconds |
| Moving, burst | 300/sec for 10 seconds | 25 batches/sec for 15 seconds |

Location traffic starts five seconds before assignment in the moving cases.
Each batch carries 100 reports, enough to cover the fleet every four seconds.
The script reports p95 latency for successful assignments, HTTP outcomes,
dropped k6 iterations, and the lowest number of couriers with reports in the last
five seconds across samples taken during the run. Dropped iterations are scheduled requests k6 could not start within
the configured virtual-user budget. The final database check counts committed
assignments and looks for couriers assigned to multiple deliveries.

### Local benchmark results

This test used one Express instance and a local MongoDB replica set on an
Apple Silicon Mac. It compared the same assignment request rates before
and after adding indexed courier lookup and batched location updates.

| Workload | Baseline p95 | After changes p95 | Successful assignments |
| --- | ---: | ---: | ---: |
| Stationary, 25 requests/sec | 1,186 ms | 30 ms | 250 |
| Moving, 25 requests/sec | 3,101 ms | 35 ms | 251 |
| Moving, 300 requests/sec burst | 2,885 ms | 106 ms | 2,935 |

In the final burst run, all 10,000 couriers had a location report within the
previous five seconds at every one of nine samples. MongoDB accepted 37,600
location reports. The database check found zero double-booked couriers,
and no assignment requests timed out. k6 dropped 66 scheduled assignment
requests before sending them, so the test does not establish that the API
sustained the full offered rate of 300 assignment requests per second.
