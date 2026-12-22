import path from "path"

const modelsUrl = process.env.CODERRUPEE_MODELS_URL || "https://models.dev"
const bundledModelsPath = path.resolve(import.meta.dirname, "../../core/src/models-dev-snapshot.json")

export const modelsData = process.env.MODELS_DEV_API_JSON
  ? await Bun.file(process.env.MODELS_DEV_API_JSON).text()
  : await fetch(`${modelsUrl}/api.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.text()
      })
      .catch(async (error) => {
        console.warn(`models.dev fetch failed (${error}); using bundled snapshot`)
        return Bun.file(bundledModelsPath).text()
      })

console.log("Loaded models.dev snapshot")
