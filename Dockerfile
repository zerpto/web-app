# syntax=docker/dockerfile:1
#
# The web app as a Next.js standalone server. Kept small: Alpine, the Node executable alone, and
# only the files Next.js traced for the server.
#
# The build context is this repository, wherever it is checked out. From its root:
#
#   docker build -t web-app .
#   docker run --rm -p 3000:3000 -e API_BASE_URL=https://api.example.com web-app
#
# Settings are environment variables of the running container (see .env.example).
#
# Build with make (`make help`): `make build-dev` for zerpto/app:dev, `make build-prod` for a release build.
#
# @zerpto/sdk is a Git dependency: package.json names the tag and pnpm-lock.yaml the commit. After
# changing a tag, update the lockfile. What is sent to the builder is limited by
# Dockerfile.dockerignore, beside this file.
#
# TEMPORARY, while web.ui is unstable: package.json links @zerpto/ui to the local folder,
# `link:../web.ui`. The app is built in /app/web.app, so the link resolves to /app/web.ui. Two ways to
# fill it, chosen by the build argument UI_SOURCE:
#
#   path (default)  a BuildKit named context, --build-context web.ui=../web.ui (build-dev does this).
#                   Only package.json and src/ are copied to /app/web.ui; its own dependencies come
#                   from the app (the aliases in next.config.ts; there is no web.ui/node_modules).
#   git             no context: scripts/ui-git.sh rewrites the dependency to the GitHub tag UI_TAG and
#                   regenerates pnpm-lock.yaml for it (`pnpm install --lockfile-only`; the script fails
#                   if a package other than @zerpto/ui would go), so the install stays
#                   --frozen-lockfile (build-prod does this). The tag must be pushed to GitHub and
#                   contain what the app uses (EditableTable, TableTotals). For the path source,
#                   pnpm-lock.yaml must be current (`pnpm install`), or --frozen-lockfile fails.
#                   The GIT_AUTH_TOKEN build secret (never stored in the image) lets that step read a
#                   private repository.
#
# next.config.ts widens the Turbopack root and the file tracing root to the parent of the app (/app),
# so the linked source is compiled and the standalone server is always laid out under web.app/.
#
# When @zerpto/ui is back on a tag in package.json, drop UI_SOURCE, UI_TAG, scripts/ui-git.sh, the
# `FROM scratch AS web.ui` stage, the web.ui lines and the script step in the build stage, the
# `--build-context web.ui` and UI_* flags of the Makefile, and the alias block in next.config.ts. Then
# the app can be built in /app again.

# Corepack ships with Node up to 24.
ARG NODE_VERSION=24
# Of the Node image and the runtime image; they must match, as the Node executable moves between them.
ARG ALPINE_VERSION=3.22

# --- Local web.ui (temporary) ------------------------------------------------
# An empty stand-in, so the file also builds without --build-context; the named context of the same
# name replaces it. Without the context (and with UI_SOURCE=path) the link is missing and the install fails.
FROM scratch AS web.ui

# --- Build -------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine${ALPINE_VERSION} AS build
ENV COREPACK_HOME=/opt/corepack \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NEXT_TELEMETRY_DISABLED=1 \
    pnpm_config_verify_deps_before_run=false
# The pnpm version is the `packageManager` field of each package.json.
RUN corepack enable

# /app/web.app, so `link:../web.ui` is /app/web.ui.
WORKDIR /app/web.app
# Manifests first, so source changes keep the dependency layer.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# UI_SOURCE=path: the link only has to exist for the install, so web.ui's manifest comes first and its
# sources after the install. The bracketed names are wildcards on purpose: one that matches nothing
# copies nothing, so these lines also work with UI_SOURCE=git, where the context is the empty stand-in.
COPY --from=web.ui pac[k]age.json /app/web.ui/

# UI_SOURCE=git: @zerpto/ui from the GitHub tag instead of the local link (see the header). Declared
# here, after the manifest copy, so changing the arguments redoes only this step and the install. git
# is installed for it only; the token, when given, is used by git alone and removed in the same step.
COPY scripts/ui-git.sh /app/scripts/ui-git.sh
ARG UI_SOURCE=path
ARG UI_TAG=
RUN --mount=type=secret,id=GIT_AUTH_TOKEN \
    --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    if [ "${UI_SOURCE}" = git ]; then \
        apk add --no-cache git \
        && if [ -s /run/secrets/GIT_AUTH_TOKEN ]; then \
            git config --global url."https://x-access-token:$(cat /run/secrets/GIT_AUTH_TOKEN)@github.com/".insteadOf "https://github.com/"; \
        fi \
        && { sh ../scripts/ui-git.sh "${UI_TAG}"; status=$?; rm -f "$HOME/.gitconfig"; exit $status; }; \
    fi

# Also builds @zerpto/sdk: its `prepare` script writes dist/, which is not in git.
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

COPY --from=web.ui sr[c]/ /app/web.ui/src/

# COPY . brings back the repository's package.json and lockfile; with UI_SOURCE=git they differ from
# what was installed, which is harmless: nothing installs again, and the build does not check them
# (pnpm_config_verify_deps_before_run=false above).
COPY . ./

# NEXT_PRIVATE_STANDALONE is Next's switch for `output: "standalone"`, set here so next.config.ts
# stays the same for local work. The result is gathered in /out, laid out as the standalone server
# expects it.
RUN NEXT_PRIVATE_STANDALONE=true pnpm run build \
    && { test -f .next/standalone/web.app/server.js || { echo "no standalone server in .next/standalone/web.app" >&2; exit 1; }; } \
    && mkdir -p /out \
    && cp -a .next/standalone/. /out/ \
    && cp -a public /out/web.app/ \
    && cp -a .next/static /out/web.app/.next/ \
    && rm -rf /out/web.app/.next/cache \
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
