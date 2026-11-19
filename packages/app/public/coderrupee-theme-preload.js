;(function () {
  var NEW = {
    id: "opencode-theme-id",
    scheme: "opencode-color-scheme",
    cssLight: "opencode-theme-css-light",
    cssDark: "opencode-theme-css-dark",
  }
  var LEGACY = {
    id: "coderrupee-theme-id",
    scheme: "coderrupee-color-scheme",
    cssLight: "coderrupee-theme-css-light",
    cssDark: "coderrupee-theme-css-dark",
  }

  // Upgrade-safe: fork-era keys move into the 2.2.7 theme system's keys once. `oc-1` no longer exists.
  if (localStorage.getItem(NEW.id) === null && localStorage.getItem(LEGACY.id) !== null) {
    var legacyId = localStorage.getItem(LEGACY.id)
    localStorage.setItem(NEW.id, legacyId === "oc-1" ? "coderrupee" : legacyId)

    var legacyScheme = localStorage.getItem(LEGACY.scheme)
    if (legacyScheme) localStorage.setItem(NEW.scheme, legacyScheme)

    var legacyCssLight = localStorage.getItem(LEGACY.cssLight)
    if (legacyCssLight) localStorage.setItem(NEW.cssLight, legacyCssLight)

    var legacyCssDark = localStorage.getItem(LEGACY.cssDark)
    if (legacyCssDark) localStorage.setItem(NEW.cssDark, legacyCssDark)
  }
  localStorage.removeItem(LEGACY.id)
  localStorage.removeItem(LEGACY.scheme)
  localStorage.removeItem(LEGACY.cssLight)
  localStorage.removeItem(LEGACY.cssDark)

  var themeId = localStorage.getItem(NEW.id) || "coderrupee"
  var scheme = localStorage.getItem(NEW.scheme) || "system"
  var isDark = scheme === "dark" || (scheme === "system" && matchMedia("(prefers-color-scheme: dark)").matches)
  var mode = isDark ? "dark" : "light"

  document.documentElement.dataset.theme = themeId
  document.documentElement.dataset.colorScheme = mode
  document.documentElement.style.backgroundColor = isDark ? "#171A2E" : "#F6F7F9"

  // Update theme-color meta tag to match app color scheme
  var metas = document.querySelectorAll("meta[name='theme-color']")
  if (metas.length > 0) metas[0].setAttribute("content", isDark ? "#171A2E" : "#F6F7F9")

  // The bundled default paints at mount; only other themes need their cached css restored pre-mount.
  if (themeId === "coderrupee") return

  var css = localStorage.getItem(isDark ? NEW.cssDark : NEW.cssLight)
  if (css) {
    var style = document.createElement("style")
    style.id = "oc-theme-preload"
    style.textContent =
      ":root{color-scheme:" +
      mode +
      ";--text-mix-blend-mode:" +
      (isDark ? "plus-lighter" : "multiply") +
      ";" +
      css +
      "}"
    document.head.appendChild(style)
  }
})()
