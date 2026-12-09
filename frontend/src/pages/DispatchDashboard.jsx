import { CheckCheck, CircleDot, Layers3, RefreshCw, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { loadOverview } from '../api/dispatch.js'
import DeliveriesPanel from '../components/DeliveriesPanel.jsx'
import FleetPanel, { isLocationFresh } from '../components/FleetPanel.jsx'

const POLL_INTERVAL_MS = 5_000
const syncTime = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit', second: '2-digit' })

function Metric({ label, value, detail, icon: Icon }) {
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-4 shadow-[0_2px_5px_#252b2705] sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted">{label}</p>
        <Icon size={16} strokeWidth={1.7} className="shrink-0 text-sage" aria-hidden="true" />
      </div>
      <p className="mt-2.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{detail}</p>
    </div>
  )
}

export default function DispatchDashboard() {
  const [request, setRequest] = useState(0)
  const [now, setNow] = useState(Date.now)
  const [snapshot, setSnapshot] = useState({
    couriers: [], deliveries: [], loadedAt: null, request: -1, error: '',
  })

  useEffect(() => {
    const controller = new AbortController()

    let nextPoll

    async function refreshSnapshot() {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8_000)])

      try {
        const [couriers, deliveries] = await loadOverview(signal)
        if (signal.aborted) return

        const loadedAt = Date.now()
        setNow(loadedAt)
        setSnapshot({ couriers, deliveries, loadedAt, request, error: '' })
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = signal.aborted ? 'The API took too long to respond.' : error.message
          setSnapshot((previous) => ({ ...previous, request, error: message }))
        }
      } finally {
        if (!controller.signal.aborted) {
          nextPoll = setTimeout(refreshSnapshot, POLL_INTERVAL_MS)
        }
      }
    }

    refreshSnapshot()

    return () => {
      controller.abort()
      clearTimeout(nextPoll)
    }
  }, [request])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  function refreshOverview() {
    setRequest((previous) => previous + 1)
  }

  const { couriers, deliveries, loadedAt, error } = snapshot
  const loading = request !== snapshot.request
  const ready = couriers.filter((courier) =>
    courier.available && isLocationFresh(courier.lastLocationAt, now)
  ).length
  const pending = deliveries.filter((delivery) => delivery.status === 'PENDING').length
  const completed = deliveries.filter((delivery) => delivery.status === 'COMPLETED').length

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-sage text-white">
              <Layers3 size={19} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <p className="text-base font-semibold tracking-tight">DispatchEngine</p>
          </div>
          <p className="text-right text-xs text-muted">Dispatch simulator</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 pb-12 pt-9 sm:px-8 sm:pt-12">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Dispatch overview</h1>
            <p className="mt-2 text-sm text-muted">Monitor courier availability and delivery progress.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {loadedAt && (
              <span className="text-xs tabular-nums text-muted">
                Updated {syncTime.format(loadedAt)}
              </span>
            )}
            <button type="button" disabled={loading} onClick={refreshOverview}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3.5 py-2 text-sm font-medium shadow-sm hover:bg-sage-light focus-visible:outline-2 focus-visible:outline-sage disabled:opacity-60">
              <RefreshCw size={15} className={loading ? 'motion-safe:animate-spin' : ''} aria-hidden="true" />
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-5 rounded-xl border border-[#e8d9ca] bg-[#f6eee5] px-4 py-3 text-sm text-[#744f34]">
            {error} Check that the DispatchEngine API is running, then refresh.
          </p>
        )}

        <div aria-label="Dispatch summary" className="mt-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Metric label="Fleet size" value={loadedAt ? couriers.length : '—'} detail="Tracked couriers" icon={Truck} />
          <Metric label="Ready to assign" value={loadedAt ? ready : '—'} detail="Available with fresh location" icon={CircleDot} />
          <Metric label="Pending deliveries" value={loadedAt ? pending : '—'} detail="Awaiting assignment" icon={Layers3} />
          <Metric label="Completed" value={loadedAt ? completed : '—'} detail="Delivered requests" icon={CheckCheck} />
        </div>

        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]" aria-busy={loading}>
          <FleetPanel couriers={couriers} now={now} loading={loading} />
          <DeliveriesPanel deliveries={deliveries} loading={loading} onDeliveryChanged={refreshOverview} />
        </div>
      </main>
    </div>
  )
}
