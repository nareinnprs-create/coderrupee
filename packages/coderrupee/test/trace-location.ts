import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Location } from "@coderrupee/core/location"
import { SessionProjector } from "@coderrupee/core/session/projector"
import { CrossSpawnSpawner } from "@coderrupee/core/cross-spawn-spawner"
import { SessionPrompt } from "@/session/prompt"
import { Session } from "@/session/session"

const root = LayerNode.group([SessionPrompt.node, Session.node, SessionProjector.node, CrossSpawnSpawner.node])
const seen = new Set<any>()
const path: string[] = []
function walk(node: any): boolean {
  if (seen.has(node)) return false
  seen.add(node)
  if (node.name === Location.node.name) {
    console.log("PATH:", [...path, node.name].join(" -> "))
    return true
  }
  path.push(node.name)
  for (const dep of node.dependencies ?? []) walk(dep)
  path.pop()
  return false
}
walk(root)
