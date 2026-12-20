# Live provider recording harnesses

Status: deterministic replay works without keys. No OpenAI/Anthropic/Google/Groq/OpenRouter/etc. keys are present in this environment; only `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_KEY` are set (scope/validity for Workers AI recording not verified). Live provider drift therefore cannot be re-recorded here.

## `packages/coderrupee` native LLM cassettes

`test/session/llm-native-recorded.test.ts` replays four cassettes from `test/fixtures/recordings/session/` (OpenAI API key, OpenAI OAuth, CoderRupee proxy, Anthropic). `test/session/structured-output-integration.test.ts` uses the local `TestLLMServer` and needs no keys.

Record with `RECORD=true` (unset `CI`) from `packages/coderrupee`:

```sh
# All scenarios whose credentials are present; selected scenarios with missing creds fail clearly.
RECORD=true OPENAI_API_KEY=... ANTHROPIC_API_KEY=... bun test test/session/llm-native-recorded.test.ts

# One scenario at a time via CODERRUPEE_RECORDED_SCENARIO (or RECORDED_PROVIDER):
RECORD=true CODERRUPEE_RECORDED_SCENARIO=openai-api-key OPENAI_API_KEY=... bun test test/session/llm-native-recorded.test.ts
RECORD=true CODERRUPEE_RECORDED_SCENARIO=anthropic-api-key ANTHROPIC_API_KEY=... bun test test/session/llm-native-recorded.test.ts
RECORD=true CODERRUPEE_RECORDED_SCENARIO=openai-oauth CODERRUPEE_RECORD_OPENAI_AUTH='{"type":"oauth","refresh":"...","access":"...","expires":...,"accountId":"..."}' bun test test/session/llm-native-recorded.test.ts
RECORD=true CODERRUPEE_RECORDED_SCENARIO=coderrupee-proxy CODERRUPEE_RECORD_CONSOLE_TOKEN=... CODERRUPEE_RECORD_ZEN_ORG_ID=... bun test test/session/llm-native-recorded.test.ts
```

Optional overrides: `CODERRUPEE_RECORD_OPENAI_API_KEY`, `CODERRUPEE_RECORD_ANTHROPIC_API_KEY`, `CODERRUPEE_RECORD_OPENAI_BASE_URL`, `CODERRUPEE_RECORD_ZEN_CONNECTION`. Replay mode fails if a scenario is selected and its cassette is missing.

## `packages/ai` provider cassettes

`test/provider/*.recorded.test.ts` replays from `test/fixtures/recordings/` by default. Recording writes selected cassettes only when `RECORD=true`, `CI` is unset, and required env is present. `test/lib/recorded-runner.ts` now fails a selected test with the missing variable names when `RECORDED_PREFIX`/`RECORDED_PROVIDER`/`RECORDED_TAGS`/`RECORDED_TEST` filters are set and required env is missing; unfiltered `RECORD=true` skips unconfigured providers.

Fixed stale `@opencode/ai` / `@opencode/http-recorder` test imports to the renamed `@coderrupee/*` packages and adapted `test/recorded-test.ts` to the current `@coderrupee/http-recorder` API (`HttpRecorder.http` / `HttpRecorderInternal.cassetteLayer`). HTTP recorded provider tests replay again without keys.

Known gap: `test/provider/openai-responses-websocket.recorded.test.ts` and its three fixtures use the legacy `connection` WebSocket cassette format that the current `@coderrupee/http-recorder` schema does not support (current format uses `open: { url, headers }` and has no WebSocket constructor adapter). Replay fails fast with a clear error instead of hitting the network, and recording that test fails fast instead of deleting the cassette. Migrating those fixtures or adding a constructor adapter is separate work.

```sh
cd packages/ai
bun run setup:recording-env -- --check     # status of provider env vars in .env.local/shell
bun run setup:recording-env                # interactive; writes .env.local (auto-loaded by Bun)
# Or export keys directly, e.g. OPENAI_API_KEY=...

# Record one cassette group:
RECORD=true RECORDED_PREFIX=openai-responses-cache bun test test/provider/openai-responses-cache.recorded.test.ts
RECORD=true RECORDED_PROVIDER=openai bun test test/provider/golden.recorded.test.ts
RECORD=true RECORDED_PREFIX=groq-chat bun test test/provider/groq.recorded.test.ts
```

Provider env names are defined in `script/setup-recording-env.ts` (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `XAI_API_KEY`, `DEEPSEEK_API_KEY`, `CEREBRAS_API_KEY`, `TOGETHER_API_KEY`, `MISTRAL_API_KEY`, `MINIMAX_API_KEY`, `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_KEY`/`CLOUDFLARE_API_TOKEN`, `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY` for Bedrock, media providers, etc.). `RECORD=true` with `CI` set throws.

## `packages/http-recorder`

`README.md` documents auto record/replay, `CI=true` missing-cassette failure, redaction, and `HttpRecorder.http` / `socket`. Deterministic record/replay tests run without keys; see test results in the task report for the current WebSocket test status.

## Unverified without keys

- Live provider API drift, model id/version changes, and refreshed request/response fixtures.
- OpenAI OAuth and CoderRupee proxy live flows.
- Cloudflare Workers AI / AI Gateway recording (env present but scope unverified).
- Real streaming/timing behavior (cassettes buffer responses by design).
