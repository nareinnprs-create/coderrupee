import type { ModelKey } from "./models"

// Toggling removes the model, otherwise prepends it as the newest favorite.
export function nextFavorite(favorite: ModelKey[], model: ModelKey) {
  const key = `${model.providerID}:${model.modelID}`
  const rest = favorite.filter((item) => `${item.providerID}:${item.modelID}` !== key)

  return rest.length === favorite.length
    ? [{ providerID: model.providerID, modelID: model.modelID }, ...rest]
    : rest
}
