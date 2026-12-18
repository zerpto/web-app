This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

This project uses [pnpm](https://pnpm.io). Install dependencies, then run the development server:

```bash
(cd ../web.ui && pnpm install)
pnpm install
pnpm dev
```

The theme and shared components come from `@zerpto/ui` (`link:../web.ui`, TypeScript source); its
[README](../web.ui/README.md) covers the setup and the contract with federated extensions.
`src/components/ui/` re-exports or wraps them.

> **Temporary:** while `@zerpto/ui` is unstable, `package.json` points it at `link:../web.ui`. After the
> web.ui release, switch back to `"@zerpto/ui": "git+https://github.com/zerpto/web-ui.git#semver:~0.1.0"`
> (or the new tag), run `pnpm install`, and remove the `turbopack`/`webpack` alias block in
> `next.config.ts` and the `react`, `react-dom`, `@headlessui/react`, `@heroicons/react`, `clsx` entries in
> the `tsconfig.json` `paths`. The Docker build handles the link too (see "Docker image").

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Run with Docker

The image holds no environment settings; pass them to the container. [.env.example](.env.example)
describes each one.

```yaml
services:
  web:
    image: ghcr.io/zerpto/app:latest
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      API_BASE_URL: http://localhost:5150 # required, as the browser reaches the API
      GOOGLE_CLIENT_ID: ""
      SALES_EMAIL: ""
      SALES_WHATSAPP: ""
```

## Extensions (Module Federation)

The app loads the screens of extensions at runtime. The contract, the shared libraries and how to
build an extension are in [`@zerpto/ui`](../web.ui/README.md); the template is
`../srv.template/federation`.

**Resolution.** The app's own pages always win. Any other path reaches the catch-all route
`src/app/(app)/[...extensionPath]`:

1. Candidates are the `route` and `create_route` of the entries in `GET /v1/iam/menu`, plus those in
   the manifests of loadable extensions (`GET /v1/iam/extensions`).
2. The longest whole-segment prefix of the path wins. The extension key is the entry key up to the
   first dot.
3. The owner must be loadable: first-party, approved, enabled (or core), with `frontend.mode`
   `module-federation`, `frontend.expose` `./Routes` and an http(s) `frontend.remote`. Only that
   address is ever loaded. Otherwise the not-found view shows.
4. Access follows the entry's `permission`: outside the plan shows the plan-locked view; not held,
   not in the user's menu, or a create/edit page for a read-only user shows "no access".

Because of the catch-all, an unknown URL now shows the not-found view inside the app shell (after
sign-in) with HTTP status 200.

| Piece                                                    | File                                           |
| -------------------------------------------------------- | ---------------------------------------------- |
| Resolution (pure)                                        | `src/lib/extension-routes.ts`                  |
| Module Federation host and shared singletons             | `src/lib/extension-host/loader.ts`             |
| `apiFetch` (API base URL only, no session calls)         | `src/lib/api/extension-fetch.ts`               |
| Access checks                                            | `src/components/extensions/extension-page.tsx` |
| Loading, failure and render-error states, contract props | `src/components/extensions/extension-view.tsx` |

The extension page is rendered by `PageGate` in the layout, not by the route's `page.tsx`, so it
stays mounted while the user moves between its pages. It is remounted on a workspace switch.

When upgrading `@headlessui/react`, update `HEADLESS_UI_VERSION` in the loader.

Extensions run in the app's own page. `apiFetch` never hands them the token, but this is not a
sandbox: only first-party code may be loaded.

### Try one locally

1. In `../srv.template/federation`: `pnpm install && pnpm dev` (serves `http://localhost:3100`).
2. Run `srv.iam` (its default `EXTENSION_ALLOWED_HOSTS` allows `localhost`) and point this app's
   `API_BASE_URL` at the API that serves it.
3. Register and approve `http://localhost:3100/manifest.yaml` with the platform key; the commands are
   in [the template's README](../srv.template/federation/README.md#register-it-in-iam).
4. Run this app with `pnpm dev` on port 3000, sign in, enable **Sample** under Settings,
   Extensions, and open **Catalog, Sample** (`/sample`).

A production build of this app (`pnpm build && pnpm start`) can load only production builds of
extensions.

## Docker image

Build with make (needs Docker with BuildKit); `make help` lists the targets and variables.

```sh
make build-dev     # zerpto/app:dev, @zerpto/ui from ../web.ui (WEB_UI_DIR=... to change)
make build-prod    # zerpto/app:<version>, @zerpto/ui from the GitHub tag UI_TAG (default v0.1.1)
```

Temporary, while `@zerpto/ui` is `link:../web.ui`: the dev build passes web.ui as the named build context
`web.ui` (only its `package.json` and `src/` are used). The prod build (`UI_SOURCE=git`) runs
`scripts/ui-git.sh`, which rewrites the dependency to the tag and refreshes `pnpm-lock.yaml` inside the
build; the tag must be pushed and contain `EditableTable` and `TableTotals`. A private repository needs
`GIT_AUTH_TOKEN` (environment) or `GIT_AUTH_TOKEN_FILE`. When `@zerpto/ui` is back on a tag, delete
`UI_SOURCE`, `UI_TAG`, `scripts/ui-git.sh`, the `web.ui` stage and lines in the Dockerfile and Makefile,
and the alias block in `next.config.ts`.

## Releases

### Setting the version

The app has one version, in `package.json`. `python3 scripts/version.py set 0.2.0` writes it and
`python3 scripts/version.py check` fails if the files disagree.

On GitHub, run the workflow [Set Version](.github/workflows/version.yaml) with the new version: it opens a pull
request on `main` from `release/v<version>`. Merging it makes [Tag Version](.github/workflows/tag.yaml) push the tag
`v<version>`. The tag builds no image; publish the release (below) for that. The repository setting "Allow GitHub
Actions to create and approve pull requests" must be on, and CI does not start on that pull request by itself (close
and reopen it).

### Released images

Publishing a GitHub release builds the image for amd64 and arm64 and publishes it to the GitHub registry as
`ghcr.io/<owner>/app`, tagged with the version, its `major.minor` and `latest` (a pre-release gets only the version; see
[release-build.yaml](.github/workflows/release-build.yaml)). The release's tag must be a version, such as `v0.1.0`.
Publish it on GitHub, or with:

```sh
gh release create v0.1.0 --target main --generate-notes
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
