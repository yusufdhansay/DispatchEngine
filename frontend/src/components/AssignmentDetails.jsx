import { ChevronDown } from 'lucide-react'

const distance = new Intl.NumberFormat('en', { maximumFractionDigits: 3 })
const reasonLabels = {
  UNAVAILABLE: 'unavailable',
  STALE_LOCATION: 'location was stale',
  INSUFFICIENT_CAPACITY: 'insufficient capacity',
}

export default function AssignmentDetails({ decision }) {
  const { courierId, distanceKm, capacityKg, locationAgeSeconds, closerAlternatives } = decision

  return (
    <details className="group mt-3 rounded-lg border border-line bg-canvas px-3 py-2.5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded text-xs font-medium text-sage focus-visible:outline-2 focus-visible:outline-sage [&::-webkit-details-marker]:hidden">
        Why courier {courierId}?
        <ChevronDown size={14} className="group-open:rotate-180" aria-hidden="true" />
      </summary>
      <p className="mt-2 text-xs leading-relaxed text-muted">
        Closest eligible courier at {distance.format(distanceKm)} km. Available at assignment,
        with {capacityKg} kg capacity and a location reported {locationAgeSeconds}s earlier.
      </p>
      {closerAlternatives.length > 0 && (
        <>
          <p className="mt-2 text-xs font-medium text-ink">Closer couriers skipped</p>
          <ul className="mt-1 space-y-1 text-xs leading-relaxed text-muted">
            {closerAlternatives.map((courier) => (
              <li key={courier.courierId}>
                Courier {courier.courierId} · {distance.format(courier.distanceKm)} km ·{' '}
                {courier.reasons.map((reason) => reasonLabels[reason] ?? reason).join(', ')}
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  )
}
