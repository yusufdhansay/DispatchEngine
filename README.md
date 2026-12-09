# DispatchEngine

DispatchEngine is a delivery dispatch simulator and operations dashboard. It tracks courier locations, recommends who should take the next delivery, and explains the decision. A dispatcher can create, assign, and complete deliveries from the browser while couriers move on a simulated map.

**The dispatch problem:** A courier 200 metres from a pickup might have a stale location. The next courier might be unable to carry the parcel. DispatchEngine finds the closest courier who is available, has a recent location, and meets the job's capacity requirement.

**Built with** React, Tailwind CSS, Vite, Express, MongoDB, Redis, Nginx, Docker Compose, and k6.

## Results at a glance

In a local k6 run, **one Express instance behind Nginx completed 3,000 assignments in a 10-second burst** while 10,000 simulated couriers continued reporting their positions.

| Metric | Measured result |
| --- | --- |
| Offered assignment rate | 300 requests/sec for 10 seconds |
| Completed assignments | 3,000 |
| Assignment latency | **62.5 ms p95** |
| Fleet location freshness | All 10,000 couriers had a report from the preceding five seconds at each of nine checks |
| Assignment failures, dropped requests, and double-bookings | **0** in this run |

An assignment is the API choosing a courier, reserving them, and saving the result. The latency measures that decision and database write. This is a short, local test with simulated couriers.

## Try the demo

**Prerequisites:** Node.js 24 with npm, plus Docker with the Compose plugin. Run the commands from a clone of this repository.

### 1. Start MongoDB and the demo API

```sh
npm ci
docker compose up -d mongo
```

On a fresh setup, initialize the local replica set once the MongoDB container is running:

```sh
docker compose exec mongo mongosh --quiet --eval \
  'rs.initiate({_id: "rs0", members: [{_id: 0, host: "mongo:27017"}]})'
```

If MongoDB reports that the replica set is already initialized, continue. Check that it has elected a writable primary:

```sh
docker compose exec mongo mongosh --quiet --eval 'db.hello().isWritablePrimary'
```

When that prints `true`, start the demo:

```sh
npm run demo
```

The demo API runs at `http://127.0.0.1:3001` and creates a temporary database with one pending delivery and three couriers.

### 2. Open the dashboard

In a second terminal at the repo root:

```sh
cd frontend
npm ci
DISPATCHENGINE_API_URL=http://127.0.0.1:3001 npm run dev
```

Open the URL Vite prints. If Vite was already running, restart it with the command above so it uses the demo API.

### 3. Assign the parcel

The pending delivery weighs **3 kg**.

| Courier | Distance to pickup | Decision |
| --- | ---: | --- |
| A | 0.2 km | Skipped because the last location report is stale |
| B | 0.3 km | Skipped because the courier can carry only 2 kg |
| C | 0.7 km | Selected as the closest eligible courier |

Click **Assign**, then expand **Why courier C?** to see the saved reasons. Click **Complete** to free C for another job. B and C keep reporting their fixed positions during this scenario, so the result stays repeatable. Press Ctrl+C in the demo API terminal to remove that run's temporary database. Run `npm run demo` again for a fresh scenario.

## How the system works

```mermaid
flowchart LR
    UI["React dashboard"] -->|Read fleet and manage deliveries| API["Express API"]
    SIM["Courier simulator"] -->|Batch location reports| API
    K6["k6 benchmark"] --> NGINX["Nginx · optional load balancer"]
    NGINX --> API
    API -->|Locations, deliveries, reservations| DB[("MongoDB replica set")]
    API -->|Delivery list cache| CACHE[("Redis")]
```

- **Location ingestion.** The simulator spreads batches of up to 100 updates across a four-second cycle. The API validates each batch and sends it to MongoDB with `bulkWrite`. Updating a location preserves the courier's availability. The dashboard polls the API every five seconds and displays location freshness separately from availability.
- **Candidate lookup.** Assignment searches an indexed bounding square around the pickup using the simulated `xKm` and `yKm` fields. It expands the search until it can confirm the nearest eligible courier, with a full search as a fallback for distant pickups. Ranking checks availability, capacity, and a maximum location age of 30 seconds, then sorts by straight-line distance.
- **Reservation and completion.** A delivery moves through `PENDING → ASSIGNED → COMPLETED`. The delivery and courier reservation change in the same MongoDB transaction. Completion releases the courier, and replaying a completed request leaves their current reservation alone. The assignment stores its explanation so it can still be inspected after couriers move.
- **Caching.** Redis caches `GET /api/deliveries` for 10 seconds. Create, Assign, and Complete invalidate the list after MongoDB commits the change. A revision check prevents an older concurrent read from restoring the invalidated list. The API falls back to MongoDB when Redis is unavailable.
- **Load balancing.** In the optional Docker setup, Nginx distributes traffic across Express replicas that share MongoDB and Redis. Because reservations are enforced in MongoDB, requests arriving at different replicas still compete for the same courier atomically.

## Benchmarks

The benchmark runners start isolated local workloads on temporary ports and clean up their test databases. With the regular MongoDB replica set running on port `27018` and [k6 installed](https://grafana.com/docs/k6/latest/set-up/install-k6/), run these from the repo root:

```sh
node benchmarks/run-fleet.js
node benchmarks/run-balanced.js
```

`run-fleet.js` tests stationary and moving fleets, then adds a 300 requests/sec assignment burst. It reports p95 and p99 for successful assignments, response outcomes, dropped iterations, location freshness, and committed reservations. A dropped iteration is a scheduled request k6 could not start within its configured virtual-user budget.

### What changed as the load grew

| Workload | Initial p95 | After indexed lookup and batching |
| --- | ---: | ---: |
| Stationary, 25 assignment requests/sec | 1,186 ms | 30 ms |
| Moving, 25 assignment requests/sec | 3,101 ms | 35 ms |
| Moving, 300 assignment requests/sec burst | 2,885 ms | 106 ms |

These p95 figures cover successful assignments. The optimized burst run completed 2,935 assignments and k6 dropped 66 before sending. All 10,000 locations met the five-second freshness target at every sample.

### One API replica versus two

`run-balanced.js` runs the same burst through Nginx with one replica and then two, using a fresh Docker stack for each configuration.

| Express replicas behind Nginx | Successful assignments | Assignment p95 | Dropped requests |
| ---: | ---: | ---: | ---: |
| 1 | 3,000 | 62.5 ms | 0 |
| 2 | 3,001 | 83.2 ms | 0 |

Nginx split 20 health requests 10–10 between the two replicas. In a separate test, two requests reached different replicas and competed for one eligible courier. One returned `200 OK` and the other returned `409 Conflict`. Both benchmark configurations sustained the offered load. The second replica produced a higher p95 in this comparison.

## Local development

<details>
<summary>Run the regular API, Redis, and moving fleet</summary>

Start MongoDB as described in the [demo quickstart](#1-start-mongodb-and-the-demo-api). For the regular API, create a root `.env` file or add these values to an existing one:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27018/dispatchengine?replicaSet=rs0&directConnection=true
REDIS_URL=redis://127.0.0.1:6380
```

```sh
docker compose up -d redis
npm start
```

The regular API uses port `3000` and a persistent local database. In a separate terminal at the repo root, seed the four demo couriers if the local fleet is empty, then start their movement:

```sh
node scripts/seed-couriers.js
npm run simulate
```

Run `npm run simulate -- B C` to update only B and C. In `frontend/`, run `npm run dev` to connect the dashboard to the regular API.

To check Redis, call `curl -i http://127.0.0.1:3000/api/deliveries` twice in quick succession. The `X-Cache` header reports `MISS`, `HIT`, or `BYPASS`. Use `DELIVERY_CACHE_ENABLED=false npm start` to run a comparison without caching.

</details>

<details>
<summary>Run two API replicas behind Nginx</summary>

```sh
docker compose -f compose.balanced.yaml up --build --wait --scale api=2
curl -i http://127.0.0.1:8080/health
```

Nginx listens on port `8080`. The `X-Upstream` header identifies the API instance that answered. This stack has its own MongoDB volume and exposes MongoDB locally on port `27019`. Use `DISPATCHENGINE_API_URL=http://127.0.0.1:8080 npm run dev` in `frontend/` to point the dashboard at it. The [benchmark runner](benchmarks/run-balanced.js) sets up its own isolated stacks and seeds its own dataset.

Stop the stack with `docker compose -f compose.balanced.yaml down`.

</details>

## API reference

Coordinates are simulated kilometres on a flat grid. Request bodies use JSON.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Check that the API is running |
| GET | `/api/couriers` | List locations, capacity, timestamps, and availability |
| PATCH | `/api/couriers/:courierId/location` | Report one courier's `xKm` and `yKm` |
| PATCH | `/api/couriers/locations` | Submit up to 100 reports in an `updates` array |
| POST | `/api/dispatch/recommendations` | Rank eligible couriers for a proposed pickup and weight |
| GET | `/api/deliveries` | List deliveries and any saved assignment explanations |
| POST | `/api/deliveries` | Create a pending delivery from `pickup` and `weightKg` |
| POST | `/api/deliveries/:deliveryId/assign` | Reserve an eligible courier for a saved delivery |
| POST | `/api/deliveries/:deliveryId/complete` | Complete the delivery and release the courier |

## Repository map

| Path | Responsibility |
| --- | --- |
| [frontend/src/](frontend/src/) | Dashboard page, reusable UI components, and API client |
| [src/routes/](src/routes/) and [src/controllers/](src/controllers/) | Endpoint definitions, input validation, and HTTP responses |
| [src/services/](src/services/) | Ranking rules, transactional assignment, and cache logic |
| [src/models/](src/models/) and [src/config/](src/config/) | MongoDB schemas, indexes, and service connections |
| [scripts/](scripts/) | Repeatable demo, courier seeding, and location simulator |
| [benchmarks/](benchmarks/) | k6 workloads and local benchmark runners |
| [compose.yaml](compose.yaml), [compose.balanced.yaml](compose.balanced.yaml), and [docker/](docker/) | Local data services, replica-set setup, and Nginx routing |
