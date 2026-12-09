import { Clock, MapPin, Truck } from 'lucide-react'

const MAX_LOCATION_AGE_MS = 30_000
const coordinateFormat = new Intl.NumberFormat('en', { maximumFractionDigits: 2 })

export function isLocationFresh(timestamp, now) {
  const age = now - Date.parse(timestamp)
  return age >= 0 && age <= MAX_LOCATION_AGE_MS
}

function FleetMap({ couriers, now }) {
  const points = couriers.filter(({ location }) =>
    Number.isFinite(location?.xKm) && Number.isFinite(location?.yKm)
  )

  if (!points.length) return null

  const x = points.map(({ location }) => location.xKm)
  const y = points.map(({ location }) => location.yKm)
  const left = Math.min(0, ...x)
  const right = Math.max(left + 1.5, ...x)
  const bottom = Math.min(-0.5, ...y)
  const top = Math.max(bottom + 1, ...y)

  return (
    <figure className="mx-5 mt-5 rounded-xl border border-line bg-[#f3f5f0] px-4 pb-3 pt-4 sm:mx-6">
      <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted">
        <MapPin size={14} aria-hidden="true" /> Last reported positions
      </div>
      <div className="fleet-grid relative h-36 rounded-md border border-[#dee5dc] sm:h-44" aria-hidden="true">
        {points.map((courier) => {
          const { location, courierId, lastLocationAt, available } = courier
          const fresh = isLocationFresh(lastLocationAt, now)
          const horizontal = 9 + 82 * (location.xKm - left) / (right - left)
          const vertical = 12 + 72 * (top - location.yKm) / (top - bottom)

          return (
            <span key={courierId}
              className="absolute flex -translate-1/2 flex-col items-center gap-1"
              style={{ left: horizontal + '%', top: vertical + '%' }}
            >
              <span className={`h-3 w-3 rounded-full border-2 border-white shadow-sm ${fresh && available ? 'bg-sage' : 'bg-[#858982]'}`} />
              <span className="rounded bg-white px-1.5 text-[11px] font-medium text-ink shadow-sm">{courierId}</span>
            </span>
          )
        })}
      </div>
      <figcaption className="mt-2 text-xs text-muted">Simulated coordinates · km</figcaption>
    </figure>
  )
}

export default function FleetPanel({ couriers, now, loading }) {
  return (
    <section aria-labelledby="fleet-title" className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_2px_6px_#252b2705]">
      <header className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-sage-light text-sage">
            <Truck size={19} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <div>
            <h2 id="fleet-title" className="text-base font-semibold">Fleet</h2>
            <p className="mt-0.5 text-xs text-muted">Courier locations and availability</p>
          </div>
        </div>
        <span className="rounded-full bg-canvas px-2.5 py-1 text-xs tabular-nums text-muted">{couriers.length}</span>
      </header>

      <FleetMap couriers={couriers} now={now} />

      {couriers.length ? (
        <ul className="mt-4 divide-y divide-line px-5 sm:px-6">
          {couriers.map((courier) => {
            const fresh = isLocationFresh(courier.lastLocationAt, now)
            const age = Math.max(0, Math.floor((now - Date.parse(courier.lastLocationAt)) / 1000))
            const ageLabel = !Number.isFinite(age) ? 'No timestamp' :
              fresh ? (age < 3 ? 'Just now' : age + 's ago') :
              age < 60 ? age + 's ago' : Math.floor(age / 60) + 'm ago'

            return (
              <li key={courier.courierId}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-canvas text-xs font-semibold">
                    {courier.courierId}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">Courier {courier.courierId}</p>
                    <p className="mt-0.5 text-xs text-muted tabular-nums">
                      {coordinateFormat.format(courier.capacityKg)} kg · ({coordinateFormat.format(courier.location.xKm)}, {coordinateFormat.format(courier.location.yKm)}) km
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${courier.available ? 'bg-sage-light text-sage' : 'bg-[#efefec] text-[#50564f]'}`}>
                    {courier.available ? 'Available' : 'Unavailable'}
                  </span>
                  <span className={`flex items-center gap-1 text-xs tabular-nums ${fresh ? 'text-muted' : 'text-[#815d34]'}`}>
                    <Clock size={13} aria-hidden="true" /> {fresh ? 'Fresh' : 'Stale'} · {ageLabel}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="m-5 rounded-xl border border-dashed border-line px-4 py-9 text-center text-sm text-muted sm:m-6">
          {loading ? 'Loading couriers…' : 'No couriers found.'}
        </p>
      )}
    </section>
  )
}
