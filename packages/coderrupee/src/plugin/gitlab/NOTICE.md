# Vendored: opencode-gitlab-auth

Source: https://gitlab.com/vglafirov/opencode-gitlab-auth (npm `opencode-gitlab-auth` 2.1.0)
License: MIT, Copyright (c) Vladimir Glafirov
Vendored on 2026-11-24.

Changes from upstream:
- `getAuthPath()` writes `Global.Path.data/auth.json` (this server's auth file) instead of an
  upstream data directory.
- `debugLog()` writes into `Global.Path.log`.