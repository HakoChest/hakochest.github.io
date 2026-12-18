/**
 * mdBook 0.4.52 still writes an empty `window.onunload` workaround.
 * Chromium 158 reports it as a Permissions-Policy console error even though
 * the handler is empty. Remove only this generated workaround block.
 */
export function removeUnloadWorkaround(source) {
  return source.replace(
    /\/\/ Fix back button cache problem\r?\nwindow\.onunload = function\(\) \{ \};\r?\n\r?\n?/,
    '',
  )
}
