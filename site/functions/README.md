# CoderRupee control API (Pages Function + D1)

`site/functions/api/[[path]].ts` serves keys, spend and share links behind one service token.
The D1 database `coderrupee` (uuid `97098b08-75e6-4eac-95ba-fc3d0dcfc867`) holds:

| table | purpose |
|---|---|
| `api_key` | `hash` (sha256, never the key), `owner`, `label`, `created_at`, `revoked_at` |
| `spend_daily` | one row per day/project/model/owner with cost, cache savings and token counts |
| `share_link` | read-only share links for the team inbox, revocable |
| `flag` | remotely configured feature flags, `enabled` per `name` |
| `crash` | opt-in desktop crash reports |
| `attach_token` | short-lived per-user attach tokens: `hash`, `owner`, `label`, `created_at`, `expires_at`, `revoked_at` |
| `audit` | who ran what on a team server: `session_id`, `owner`, `kind`, `detail`, `project`, `created_at` |

`site/functions/schema.sql` creates every table; it is safe to re-run.

## Endpoints

All requests need `Authorization: Bearer $CODERRUPEE_SERVICE_TOKEN`, except `GET /api/flags`
and `GET /a/:id`, which are public.

| Method | Path | Body / query |
|---|---|---|
| POST | `/api/keys` | `{ owner, label? }` → `{ key }` (shown once) |
| GET | `/api/keys` | → `{ keys: [{ owner, label, created_at, revoked_at }] }` |
| POST | `/api/keys/revoke` | `{ owner }` or `{ hash }` |
| POST | `/api/spend` | `{ rows: [{ day, project, model, owner, cost, cacheSavings, input, output, cacheRead, cacheWrite }] }` |
| GET | `/api/spend?since=YYYY-MM-DD` | → grouped totals |
| POST | `/api/share` | `{ title, project, url, owner }` → `{ id }` |
| GET | `/api/share` | → `{ sessions: [...] }`, the manifest `/inbox.html` reads |
| POST | `/api/share/revoke` | `{ id }` |
| GET | `/api/flags` | → `{ flags: { name: boolean }, updated_at }`, cached 60s |
| PUT | `/api/flags/:name` | `{ enabled: boolean }` |
| POST | `/api/crash` | `{ kind, message, stack?, app_version?, platform?, owner? }` → `{ id }` |
| GET | `/api/crashes` | → `{ crashes: [...] }`, newest 100, for `/crashes.html` |
| POST | `/api/attach/token` | `{ owner, label?, ttlMs? }` → `{ token, owner, expiresAt }` (12h default, 24h max) |
| POST | `/api/attach/revoke` | `{ owner }` or `{ hash }` |
| GET | `/api/attach/verify` | attach token as `Authorization: Bearer cra_...` → `{ owner }`; no service token |
| POST | `/api/audit` | `{ rows: [{ sessionID, owner, kind, detail?, project?, time? }] }` |

## Deploying

1. Bind the database to the Pages project `coderrupee` as `DB` (dashboard: Settings → Functions → D1 bindings).
2. Set `CODERRUPEE_SERVICE_TOKEN` as an encrypted Pages secret; keep the same value on staff machines.
3. Deploy with the functions directory:

```sh
wrangler pages deploy site/out --project-name=coderrupee --branch=main --functions site/functions
```

The Pages workflow copies `site/inbox.html` and `site/inbox.json` into `site/out`; add the
`--functions` flag there once the binding exists.
