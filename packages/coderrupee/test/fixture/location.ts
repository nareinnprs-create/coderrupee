import { Location } from "@coderrupee/core/location"
import { AbsolutePath } from "@coderrupee/core/schema"

/**
 * Graphs that build SessionPrompt without the v2 location map still need a bound
 * Location: prompting creates a checkpoint, which reads the location's session config.
 */
export const locationBinding = [
  Location.node,
  Location.boundNode(Location.Ref.make({ directory: AbsolutePath.make(process.cwd()) })),
] as const
