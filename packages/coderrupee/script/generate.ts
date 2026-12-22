import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const dir = path.resolve(__dirname, "..")

process.chdir(dir)

const modelsUrl = process.env.CODERRUPEE_MODELS_URL || "https://models.dev"
const bundledModelsPath = path.resolve(dir, "../core/src/models-dev-snapshot.json")
export const modelsData = process.env.MODELS_DEV_API_JSON
  ? await Bun.file(process.env.MODELS_DEV_API_JSON).text()
  : await fetch(`${modelsUrl}/api.json`)
      .then((x) => {
        if (!x.ok) throw new Error(`HTTP ${x.status}`)
        return x.text()
      })
      .catch(async (error) => {
        console.warn(`models.dev fetch failed (${error}); using bundled snapshot`)
        return Bun.file(bundledModelsPath).text()
      })
console.log("Loaded models.dev snapshot")
