import { Package } from 'lucide-react'
import { useState } from 'react'

const statusStyle = {
  PENDING: { label: 'Pending', tone: 'bg-[#f5efe4] text-[#79572e]' },
  ASSIGNED: { label: 'Assigned', tone: 'bg-[#edf1f1] text-[#3f5a5e]' },
  COMPLETED: { label: 'Completed', tone: 'bg-sage-light text-sage' },
}
const filters = ['ALL', 'PENDING', 'ASSIGNED', 'COMPLETED']
const timeFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

export default function DeliveriesPanel({ deliveries, loading }) {
  const [filter, setFilter] = useState('ALL')
  const visible = filter === 'ALL' ? deliveries : deliveries.filter((delivery) => delivery.status === filter)

  return (
    <section aria-labelledby="deliveries-title" className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_2px_6px_#252b2705]">
      <header className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f3efe7] text-[#705a3c]">
            <Package size={19} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <div>
            <h2 id="deliveries-title" className="text-base font-semibold">Deliveries</h2>
            <p className="mt-0.5 text-xs text-muted">Requests and assignments, newest first</p>
          </div>
        </div>
        <span className="rounded-full bg-canvas px-2.5 py-1 text-xs tabular-nums text-muted">{deliveries.length}</span>
      </header>

      <div className="mx-5 mt-5 flex flex-wrap gap-1 border-b border-line pb-3 sm:mx-6" role="group" aria-label="Filter deliveries by status">
        {filters.map((status) => (
          <button key={status} type="button" aria-pressed={filter === status} onClick={() => setFilter(status)}
            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-canvas focus-visible:outline-2 focus-visible:outline-sage aria-pressed:bg-sage-light aria-pressed:text-sage">
            {statusStyle[status]?.label ?? 'All'}
          </button>
        ))}
      </div>

      {visible.length ? (
        <ul className="divide-y divide-line px-5 sm:px-6">
          {visible.map(({ _id, weightKg, pickup, status, assignedCourierId, createdAt }) => (
            <li key={_id} className="py-3.5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold" title={_id}>Delivery #{_id.slice(-6).toUpperCase()}</p>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[status]?.tone ?? 'bg-canvas text-muted'}`}>
                  {statusStyle[status]?.label ?? status}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted tabular-nums">
                {weightKg} kg · Pickup ({pickup.xKm}, {pickup.yKm}) km
              </p>
              <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted">
                <span>{assignedCourierId ? 'Courier ' + assignedCourierId : 'Unassigned'}</span>
                {createdAt && <time dateTime={createdAt}>{timeFormat.format(new Date(createdAt))}</time>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-5 rounded-xl border border-dashed border-line px-4 py-9 text-center text-sm text-muted sm:m-6">
          {loading ? 'Loading deliveries…' : filter === 'ALL' ? 'No deliveries yet.' : 'No deliveries with this status.'}
        </p>
      )}
    </section>
  )
}
