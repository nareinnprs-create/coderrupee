import { usePlatform } from "@/context/platform"
import { useServer } from "@/context/server"
import { createExperimentalClient } from "@/settings/experimental-api"

/** Raw experimental client for the legacy session contexts, whose SDK predates the context routes. */
export function useSessionExperimentalClient() {
  const server = useServer()
  const platform = usePlatform()

  return createExperimentalClient({
    http: () => {
      const current = server.current

      return current ? { url: current.http.url, password: current.http.password } : undefined
    },
    fetch: platform.fetch,
  })
}
