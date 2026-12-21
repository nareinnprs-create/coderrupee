import { usePlatform } from "@/runtime/platform/platform"
import { ServerConnection } from "@/runtime/server/registry"
import { createExperimentalClient } from "./experimental-api"
import { useSettingsSurface } from "./surface"

/** Experimental API client for the server Settings currently shows. */
export function useExperimentalClient() {
  const platform = usePlatform()
  const surface = useSettingsSurface()

  return createExperimentalClient({
    http: () => {
      const connection = surface.server()?.connection

      if (!connection) return undefined
      const http = ServerConnection.http(connection)

      return http && { url: http.url, password: http.password }
    },
    fetch: platform.fetch,
  })
}
