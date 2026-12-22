export function shouldCreateDefaultProject(input: {
  pending: boolean
  existingInstall: boolean
  initialUrl: string
  tabCount: number
  onlyBuiltinServers: boolean
}) {
  if (!input.pending) return false
  return !input.existingInstall && input.initialUrl === "/" && input.tabCount === 0 && input.onlyBuiltinServers
}
