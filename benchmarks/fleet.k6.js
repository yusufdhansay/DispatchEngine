import http from 'k6/http'
import exec from 'k6/execution'
import { SharedArray } from 'k6/data'
import { Counter, Trend } from 'k6/metrics'

const assignmentsOk = new Counter('assignments_ok')
const assignmentsConflict = new Counter('assignments_conflict')
const assignmentsFailed = new Counter('assignments_failed')
const assignmentLatency = new Trend('successful_assignment_ms', true)
const locationsOk = new Counter('locations_ok')
const locationsFailed = new Counter('locations_failed')

const ids = new SharedArray('delivery IDs', () => JSON.parse(open(__ENV.BENCHMARK_DELIVERY_IDS)))
const moving = __ENV.BENCHMARK_MOVING === 'true'
const rate = Number(__ENV.BENCHMARK_RATE)
const count = Number(__ENV.BENCHMARK_COURIERS)
const batchSize = Number(__ENV.BENCHMARK_BATCH_SIZE)
const intervalSeconds = Number(__ENV.BENCHMARK_REPORT_INTERVAL)
const batchCount = count / batchSize
const baseUrl = __ENV.BENCHMARK_API_URL

export const options = {
  discardResponseBodies: true,
  summaryTrendStats: ['med', 'p(95)', 'p(99)'],
  scenarios: {
    assignments: {
      executor: 'constant-arrival-rate',
      exec: 'assign',
      rate,
      timeUnit: '1s',
      duration: '10s',
      startTime: moving ? '5s' : '0s',
      preAllocatedVUs: rate >= 100 ? 64 : 16,
      gracefulStop: '5s',
    },
    ...(moving && {
      locations: {
        executor: 'constant-arrival-rate',
        exec: 'reportLocation',
        rate: batchCount / intervalSeconds,
        timeUnit: '1s',
        duration: '15s',
        preAllocatedVUs: 64,
        gracefulStop: '5s',
      },
    }),
  },
  // Create per-scenario drop counters without treating saturation as a script error.
  thresholds: {
    'dropped_iterations{scenario:assignments}': ['count>=0'],
    ...(moving && { 'dropped_iterations{scenario:locations}': ['count>=0'] }),
  },
}

export function assign() {
  const id = ids[exec.scenario.iterationInTest]
  const response = http.post(`${baseUrl}/api/deliveries/${id}/assign`, null, { timeout: '4s' })

  assignmentsOk.add(response.status === 200 ? 1 : 0)
  assignmentsConflict.add(response.status === 409 ? 1 : 0)
  assignmentsFailed.add(response.status !== 200 && response.status !== 409 ? 1 : 0)

  if (response.status === 200) assignmentLatency.add(response.timings.duration)
}

export function reportLocation() {
  const iteration = exec.scenario.iterationInTest
  const offset = (iteration % batchCount) * batchSize
  const step = Math.floor(iteration / batchCount) + 1
  const updates = Array.from({ length: batchSize }, (_, position) => {
    const index = offset + position
    return {
      courierId: `courier-${index}`,
      xKm: (index % 100) / 5 + Math.sin(step / 3) * 0.025,
      yKm: Math.floor(index / 100) / 5 + Math.cos(step / 3) * 0.025,
    }
  })
  const response = http.patch(`${baseUrl}/api/couriers/locations`, JSON.stringify({ updates }), {
    headers: { 'Content-Type': 'application/json' },
    timeout: '4s',
    responseType: 'text',
  })

  const matched = response.status === 200 ? response.json('matched') : 0
  locationsOk.add(matched)
  locationsFailed.add(batchSize - matched)
}

export function handleSummary({ metrics }) {
  const countOf = (name) => metrics[name]?.values.count ?? 0
  const latency = metrics.successful_assignment_ms?.values ?? {}

  return {
    stdout: JSON.stringify({
      assignTargetRps: rate,
      assignmentSuccesses: countOf('assignments_ok'),
      assignmentConflicts: countOf('assignments_conflict'),
      assignmentFailures: countOf('assignments_failed'),
      assignmentsDropped: countOf('dropped_iterations{scenario:assignments}'),
      assignmentMedianMs: latency.med ?? null,
      assignmentP95Ms: latency['p(95)'] ?? null,
      assignmentP99Ms: latency['p(99)'] ?? null,
      locationReportsAccepted: countOf('locations_ok'),
      locationReportsFailed: countOf('locations_failed'),
      locationReportsDropped: countOf('dropped_iterations{scenario:locations}') * batchSize,
    }) + '\n',
  }
}
