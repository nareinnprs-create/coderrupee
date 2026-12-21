export type PushDeviceEntry = {
  id: string
  name: string
  platform?: string
  lastSeenAt?: number
  local?: boolean
}

export function pushPaused(input: { paused?: boolean; pausedUntil?: number }, now: number) {
  if (input.paused) return true

  return input.pausedUntil !== undefined && input.pausedUntil > now
}

export function mergePushDevices(server: readonly PushDeviceEntry[], local: readonly PushDeviceEntry[]) {
  const merged = new Map<string, PushDeviceEntry>()

  server.forEach((device) => merged.set(device.id, { ...device, local: false }))
  local.forEach((device) => {
    const existing = merged.get(device.id)

    merged.set(device.id, {
      ...existing,
      ...device,
      local: true,
    })
  })

  return [...merged.values()].toSorted((a, b) => a.name.localeCompare(b.name))
}

export function localDeviceName(platform: string, os: string | undefined) {
  return os ? `${platform} (${os})` : platform
}
