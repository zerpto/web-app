# syntax=docker/dockerfile:1
#
# The web app as a Next.js standalone server. Kept small: Alpine, the Node executable alone, and
# only the files Next.js traced for the server.
#
# The build context is this repository, wherever it is checked out. From its root:
#
#   docker build -t web-app --build-arg NEXT_PUBLIC_API_BASE_URL=https://api.example.com .
#   docker run --rm -p 3000:3000 web-app
#
# web.ui and web.sdk are downloaded from GitHub at the refs below. What is sent to the builder is
# limited by Dockerfile.dockerignore, beside this file. In the build stages this repository is
# placed in a directory `web.app` beside the downloaded ones, so the relative paths in
# package.json and next.config.ts resolve unchanged.

# Corepack ships with Node up to 24.
ARG NODE_VERSION=24
# Of the Node image and the runtime image; they must match, as the Node executable moves between them.
ARG ALPINE_VERSION=3.22

# Format: <repository>.git#<commit, tag or branch>. Pinned to commits until these repositories have
# release tags; a commit is written in full (40 characters) and must be pushed. For private
# repositories, give BuildKit a token: --secret id=GIT_AUTH_TOKEN
ARG UI_REF=https://github.com/zerpto/web-ui.git#2ddce39989a9806cdaff6cdd44ac6a4ebbb2fc1a
ARG SDK_REF=https://github.com/zerpto/web-sdk.git#58fafaf2ef5280e2426f7233ded7b4af815c10ad

# --- Shared web packages -----------------------------------------------------
# Downloaded once; the build stage copies from them.
FROM scratch AS web-ui
ARG UI_REF
ADD ${UI_REF} /

FROM scratch AS web-sdk
ARG SDK_REF
ADD ${SDK_REF} /

# --- Build -------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine${ALPINE_VERSION} AS build
ENV COREPACK_HOME=/opt/corepack \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NEXT_TELEMETRY_DISABLED=1 \
    pnpm_config_verify_deps_before_run=false
# The pnpm version is the `packageManager` field of each package.json.
RUN corepack enable

# Manifests first, so source changes keep the dependency layers.
COPY --from=web-ui /package.json /pnpm-lock.yaml /app/web.ui/
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml /app/web.app/

# web.ui resolves its own imports from its own node_modules.
WORKDIR /app/web.ui
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store
# web.sdk is used built: its `prepare` script writes dist/, which is not in git. Its package.json
# names no pnpm version, so one is given here.
COPY --from=web-sdk / /app/web.sdk/
WORKDIR /app/web.sdk
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    corepack pnpm@11.0.3 install --frozen-lockfile --store-dir /pnpm/store
WORKDIR /app/web.app
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

COPY --from=web-ui / /app/web.ui/
COPY . ./

# Inlined into the browser bundle, so they are set at build time, not at run time (see
# .env.example). None of them is a secret.
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ARG NEXT_PUBLIC_SALES_EMAIL
ARG NEXT_PUBLIC_SALES_WHATSAPP

# NEXT_PRIVATE_STANDALONE is Next's switch for `output: "standalone"`, set here so next.config.ts
# stays the same for local work. The result is gathered in /out, laid out as the standalone server
# expects it.
RUN test -n "${NEXT_PUBLIC_API_BASE_URL}" \
        || { echo "set --build-arg NEXT_PUBLIC_API_BASE_URL" >&2; exit 1; } \
    && NEXT_PRIVATE_STANDALONE=true pnpm run build \
    && server=".next/standalone/web.app" \
    && { test -f "${server}/server.js" || { echo "no standalone server in ${server}" >&2; exit 1; }; } \
    && mkdir -p /out \
    && cp -a .next/standalone/. /out/ \
    && out="/out/web.app" \
    && cp -a public "${out}/" \
    && cp -a .next/static "${out}/.next/" \
    && rm -rf "${out}/.next/cache" \
    && find /out -name '*.map' -delete

# --- Node executable ---------------------------------------------------------
# The Node image without npm, Corepack and Yarn: only the executable is copied from it.
FROM node:${NODE_VERSION}-alpine${ALPINE_VERSION} AS node

# --- Runtime -----------------------------------------------------------------
FROM alpine:${ALPINE_VERSION} AS runtime

# libstdc++ for Node, tini to reap processes and pass signals on, ca-certificates for outgoing TLS.
RUN apk add --no-cache ca-certificates libstdc++ tini \
    && adduser -D -u 1000 node

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

COPY --from=node /usr/local/bin/node /usr/local/bin/node

# The standalone server with its traced dependencies.
COPY --from=build /out/ /app/
# The Next.js cache is the only thing the server writes.
RUN install -d -o node -g node /app/web.app/.next/cache

WORKDIR /app/web.app
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/`).then((r) => process.exit(r.status < 500 ? 0 : 1), () => process.exit(1))"]

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "server.js"]
