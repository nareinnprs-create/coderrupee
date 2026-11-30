# Debian slim, not Alpine: the release ships glibc linux binaries, and an Alpine image
# cannot run them. The musl targets are opt-in (see script/build.ts).
FROM debian:bookworm-slim AS base

# Disable the runtime transpiler cache by default inside Docker containers.
# On ephemeral containers, the cache is not useful
ARG BUN_RUNTIME_TRANSPILER_CACHE_PATH=0
ENV BUN_RUNTIME_TRANSPILER_CACHE_PATH=${BUN_RUNTIME_TRANSPILER_CACHE_PATH}
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates ripgrep \
  && rm -rf /var/lib/apt/lists/*

FROM base AS build-amd64
COPY dist/coderrupee-linux-x64/bin/coderrupee /usr/local/bin/coderrupee

FROM base AS build-arm64
COPY dist/coderrupee-linux-arm64/bin/coderrupee /usr/local/bin/coderrupee

ARG TARGETARCH
FROM build-${TARGETARCH}
RUN coderrupee --version
ENTRYPOINT ["coderrupee"]
