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
