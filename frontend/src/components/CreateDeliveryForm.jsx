const inputClass = 'mt-1.5 w-full min-w-0 rounded-lg border border-line bg-white px-2.5 py-2 text-sm text-ink tabular-nums focus-visible:outline-2 focus-visible:outline-sage'

export default function CreateDeliveryForm({ busy, submitting, onCreate }) {
  function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    onCreate({
      pickup: { xKm: Number(form.get('xKm')), yKm: Number(form.get('yKm')) },
      weightKg: Number(form.get('weightKg')),
    })
  }

  return (
    <form id="new-delivery-form" onSubmit={handleSubmit}
      className="mx-5 mt-4 rounded-xl border border-line bg-canvas p-4 sm:mx-6">
      <fieldset disabled={busy} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-semibold">Delivery details</legend>
        <label className="text-xs font-medium text-muted">
          Pickup X (km)
          <input type="number" name="xKm" step="any" required className={inputClass} />
        </label>
        <label className="text-xs font-medium text-muted">
          Pickup Y (km)
          <input type="number" name="yKm" step="any" required className={inputClass} />
        </label>
        <label className="text-xs font-medium text-muted">
          Weight (kg)
          <input type="number" name="weightKg" min="0.01" step="any" required className={inputClass} />
        </label>
      </fieldset>
      <button type="submit" disabled={busy}
        className="mt-4 rounded-lg border border-line bg-white px-3 py-2 text-xs font-medium text-sage hover:bg-sage-light focus-visible:outline-2 focus-visible:outline-sage disabled:opacity-60">
        {submitting ? 'Creating…' : 'Create delivery'}
      </button>
    </form>
  )
}
