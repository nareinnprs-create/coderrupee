import { sentryVitePlugin } from "@sentry/vite-plugin"
import { defineConfig } from "electron-vite"
import appPlugin from "@coderrupee/app/vite"
import * as fs from "node:fs/promises"
import pkg from "./package.json"

const CODERRUPEE_SERVER_DIST = "../coderrupee/dist/node"

const channel = (() => {
  const raw = process.env.CODERRUPEE_CHANNEL
  if (raw === "dev" || raw === "beta" || raw === "prod") return raw
  if (process.env.CODERRUPEE_CHANNEL === "latest") return "prod"
  return "dev"
})()

const nodePtyPkg = `@lydell/node-pty-${process.platform}-${process.arch}`

const sentry =
  process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
    ? sentryVitePlugin({
        authToken: process.env.SENTRY_AUTH_TOKEN,
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        telemetry: false,
        release: {
          name: process.env.SENTRY_RELEASE ?? process.env.VITE_SENTRY_RELEASE,
        },
        sourcemaps: {
          assets: "./out/renderer/**",
          filesToDeleteAfterUpload: "./out/renderer/**/*.map",
        },
      })
    : false

export default defineConfig({
  main: {
    define: {
      "import.meta.env.CODERRUPEE_CHANNEL": JSON.stringify(channel),
      // Baked at build time: the packaged app cannot see build-time env vars at
      // runtime, so process.env.CODERRUPEE_UNSIGNED was always undefined there.
      "import.meta.env.CODERRUPEE_UNSIGNED": JSON.stringify(process.env.CODERRUPEE_UNSIGNED === "1" ? "1" : "0"),
    },
    build: {
      rollupOptions: {
        input: { index: "src/main/index.ts", sidecar: "src/main/sidecar.ts" },
        // Optional Negotiate proxy-auth import inside the bundled server dist;
        // absent at runtime the dynamic import throws into the existing fallback.
        external: ["kerberos"],
        // Keep this identical to electron-vite's Node 20.11+ shim. Its regex insertion can
        // corrupt bundled TypeScript, while a Rollup banner places the shim safely.
        output: {
          banner: `
// -- CommonJS Shims --
import __cjs_mod__ from 'node:module';
const __filename = import.meta.filename;
const __dirname = import.meta.dirname;
const require = __cjs_mod__.createRequire(import.meta.url);
`,
        },
      },
      externalizeDeps: { include: [nodePtyPkg] },
    },
    plugins: [
      {
        name: "coderrupee:node-pty-narrower",
        enforce: "pre",
        resolveId(s) {
          if (s === "@lydell/node-pty") return nodePtyPkg
        },
      },
      {
        name: "coderrupee:virtual-server-module",
        enforce: "pre",
        resolveId(id) {
          if (id === "virtual:coderrupee-server") return this.resolve(`${CODERRUPEE_SERVER_DIST}/node.js`)
        },
      },
      {
        name: "coderrupee:copy-server-assets",
        async writeBundle() {
          for (const l of await fs.readdir(CODERRUPEE_SERVER_DIST)) {
            if (!l.endsWith(".wasm")) continue
            await fs.mkdir("./out/main/chunks", { recursive: true })
            await fs.writeFile(`./out/main/chunks/${l}`, await fs.readFile(`${CODERRUPEE_SERVER_DIST}/${l}`))
          }
        },
      },
    ],
  },
  preload: {
    build: {
      rollupOptions: {
        input: { index: "src/preload/index.ts" },
        output: {
          format: "cjs",
          entryFileNames: "[name].js",
        },
      },
    },
  },
  renderer: {
    define: {
      "import.meta.env.VITE_CODERRUPEE_CHANNEL": JSON.stringify(channel),
      "import.meta.env.VITE_CODERRUPEE_VERSION": JSON.stringify(process.env.CODERRUPEE_VERSION ?? pkg.version),
    },
    plugins: [appPlugin, sentry],
    publicDir: "../../../app/public",
    root: "src/renderer",
    build: {
      sourcemap: true,
      rollupOptions: {
        input: {
          main: "src/renderer/index.html",
        },
      },
    },
  },
})
