export const encodeNulTerminatedPaths = (files: string[]) => files.join("\0") + "\0"

export const encodeTopLevelLiteralPathspecs = (files: string[]) =>
  encodeNulTerminatedPaths(files.map((file) => `:(top,literal)${file}`))

// check-ignore treats a leading colon as pathspec magic but accepts and echoes a protective ./ prefix.
export const encodeCheckIgnorePaths = (files: string[]) =>
  encodeNulTerminatedPaths(files.map((file) => (file.startsWith(":") ? `./${file}` : file)))

export const decodeCheckIgnorePaths = (text: string) =>
  text
    .split("\0")
    .filter(Boolean)
    .map((item) => (item.startsWith("./:") ? item.slice(2) : item))
