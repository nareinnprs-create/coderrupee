# models.dev snapshot notice

`models-dev-snapshot.json` is an offline fallback snapshot of the models.dev catalog
(https://models.dev, https://github.com/sst/models.dev) for CoderRupee.

- Upstream: models.dev, Copyright (c) 2025 models.dev, MIT License (see `THIRD_PARTY_NOTICES.md`).
- Snapshot date: 2026-12-22.
- Normalized for CoderRupee: only provider fields (`id`, `name`, `env`, `api`, `npm`, `models`) and
  model fields supported by `packages/core/src/models-dev.ts` are kept.
- Runtime behavior: CoderRupee still refreshes the catalog from models.dev (ETag-aware) and uses
  this snapshot only when the on-disk cache and injected build snapshot are unavailable and the
  network fetch fails.
