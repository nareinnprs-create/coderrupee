/** Converts a local markdown `file://` link to a filesystem path the desktop shell can open. */
export function fileHrefToPath(href: string) {
  if (!href.startsWith("file://")) return

  try {
    const url = new URL(href)

    if (url.protocol !== "file:" || url.host) return
    const pathname = decodeURIComponent(url.pathname)

    // Windows drive URLs look like /C:/path; strip the leading slash for shell.openPath.
    return /^\/[A-Za-z]:/.test(pathname) ? pathname.slice(1) : pathname
  } catch {
    return
  }
}

/** Whether a local file link should open in the system's default application rather than the side panel. */
export function opensFileLinkInSystem(target: "side" | "browser") {
  return target === "browser"
}
