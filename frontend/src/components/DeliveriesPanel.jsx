import { Package, Plus } from 'lucide-react'
import { useState } from 'react'
import { assignDelivery, completeDelivery, createDelivery } from '../api/dispatch.js'
import AssignmentDetails from './AssignmentDetails.jsx'
import CreateDeliveryForm from './CreateDeliveryForm.jsx'

const statusStyle = {
  PENDING: { label: 'Pending', tone: 'bg-[#f5efe4] text-[#79572e]' },
  ASSIGNED: { label: 'Assigned', tone: 'bg-[#edf1f1] text-[#3f5a5e]' },
  COMPLETED: { label: 'Completed', tone: 'bg-sage-light text-sage' },
}
const filters = ['ALL', 'PENDING', 'ASSIGNED', 'COMPLETED']
const timeFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

const deliveryActions = {
  PENDING: { label: 'Assign', pendingLabel: 'Assigning…', run: assignDelivery, message: 'Courier assigned.' },
  ASSIGNED: { label: 'Complete', pendingLabel: 'Completing…', run: completeDelivery, message: 'Delivery completed and courier released.' },
}

export default function DeliveriesPanel({ deliveries, loading, onDeliveryChanged }) {
  const [filter, setFilter] = useState('ALL')
  const [showForm, setShowForm] = useState(false)
  const [pendingAction, setPendingAction] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const busy = loading || pendingAction !== null
  const visible = filter === 'ALL' ? deliveries : deliveries.filter((delivery) => delivery.status === filter)

  async function runAction(actionId, run, message) {
    if (busy) return false

    setPendingAction(actionId)
    setFeedback(null)
    try {
      await run()
      setFeedback({ message })
      onDeliveryChanged()
      return true
    } catch (error) {
      setFeedback({ message: error.message, error: true })
      return false
    } finally {
      setPendingAction(null)
    }
  }

  async function handleCreate(payload) {
    if (await runAction('create', () => createDelivery(payload), 'Delivery created.')) {
      setShowForm(false)
      setFilter((current) => current === 'ALL' ? current : 'PENDING')
    }
  }

  return (
    <section aria-labelledby="deliveries-title" className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_2px_6px_#252b2705]">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f3efe7] text-[#705a3c]">
            <Package size={19} strokeWidth={1.7} aria-hidden="true" />
          </div>
          <div>
            <h2 id="deliveries-title" className="text-base font-semibold">Deliveries</h2>
            <p className="mt-0.5 text-xs text-muted">Requests and assignments, newest first</p>
          </div>
        </div>
        <button type="button" aria-expanded={showForm} aria-controls="new-delivery-form"
          disabled={busy} onClick={() => {
            setShowForm((open) => !open)
            setFeedback(null)
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sage px-3 py-2 text-xs font-medium text-white hover:bg-[#314a3e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage disabled:opacity-60">
          {!showForm && <Plus size={14} aria-hidden="true" />}
          {showForm ? 'Close form' : 'New delivery'}
        </button>
      </header>

      {showForm && <CreateDeliveryForm busy={busy} submitting={pendingAction === 'create'} onCreate={handleCreate} />}

      {feedback && (
        <p role={feedback.error ? 'alert' : 'status'}
          className={`mx-5 mt-4 rounded-lg px-3 py-2 text-sm sm:mx-6 ${feedback.error ? 'bg-[#f6eee5] text-[#744f34]' : 'bg-sage-light text-sage'}`}>
          {feedback.message}
        </p>
      )}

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
          {visible.map(({ _id, weightKg, pickup, status, assignedCourierId, assignmentDecision, createdAt }) => (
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
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                  <span>{assignedCourierId ? 'Courier ' + assignedCourierId : 'Unassigned'}</span>
                  {createdAt && <time dateTime={createdAt}>{timeFormat.format(new Date(createdAt))}</time>}
                </div>
                {deliveryActions[status] && (
                  <button type="button" disabled={busy}
                    onClick={() => {
                      const action = deliveryActions[status]
                      runAction(_id, () => action.run(_id), action.message)
                    }}
                    className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-sage hover:bg-sage-light focus-visible:outline-2 focus-visible:outline-sage disabled:opacity-60">
                    {pendingAction === _id ? deliveryActions[status].pendingLabel : deliveryActions[status].label}
                  </button>
                )}
              </div>
              {assignmentDecision && <AssignmentDetails decision={assignmentDecision} />}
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
