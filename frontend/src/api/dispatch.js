async function getList(name, signal) {
  const response = await fetch(`/api/${name}`, {
    headers: { Accept: 'application/json' },
    signal,
  })

  if (!response.ok) {
    throw new Error(`Could not load ${name} (HTTP ${response.status}).`)
  }

  const data = await response.json()

  if (!Array.isArray(data[name])) {
    throw new Error(`The API returned an unexpected ${name} response.`)
  }

  return data[name]
}

export function loadOverview(signal) {
  return Promise.all([getList('couriers', signal), getList('deliveries', signal)])
}

async function postDelivery(path, body) {
  const response = await fetch(`/api/deliveries${path}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.message || 'Could not confirm the delivery update. Refresh before retrying.')
  }
}

export function createDelivery(delivery) {
  return postDelivery('', delivery)
}

export function assignDelivery(deliveryId) {
  return postDelivery(`/${deliveryId}/assign`)
}

export function completeDelivery(deliveryId) {
  return postDelivery(`/${deliveryId}/complete`)
}
