@AGENTS.md

# Project Rules

## Tech stack (mandatory)

| Concern                                    | Use                                       |
| ------------------------------------------ | ----------------------------------------- |
| Framework                                  | Next.js (latest, App Router)              |
| Styling                                    | Tailwind CSS (latest version)             |
| UI primitives (dialogs, menus, tabs, etc.) | Headless UI (`@headlessui/react`)         |
| Icons                                      | Heroicons (`@heroicons/react`)            |
| Package manager                            | pnpm (`pnpm add`, `pnpm dlx`, `pnpm dev`) |

Do not substitute other frameworks, CSS libraries, component kits, icon sets, or package managers. Never use `npm install`/`npx`/`yarn`, and never commit a `package-lock.json` or `yarn.lock`.

## Standard components (use these first)

Build every page from the shared components before writing any markup of your own:

- `PageContainer`, `PageHeader`, `PageFooter` (`components/ui/page.tsx`): page frame, title row, form action bar.
- `Section`, `Section.Wrapper`, `Section.Content` and the other `Section.*` parts (`components/ui/detail.tsx`): every block of a page, including forms and detail views (rules 8 and 11).
- `DataTable` (`components/ui/data-table.tsx`): every list (rule 8).
- Failed requests and "no access" states: `QueryError` (403 renders `NoAccessBody`); a whole page the role can't open uses `NoAccessView` (`components/app/not-found-view.tsx`). Don't write a custom lock or error screen.

If one of these doesn't fit, extend it rather than copying or bypassing it.

## Working rules

1. **Prefer CLI over hand-writing boilerplate.**
   - Scaffold projects, directories, and files with commands (e.g. `pnpm create next-app@latest`, `pnpm dlx <generator>`, `mkdir -p`).
   - Only write files by hand when no command can produce them.

2. **Don't reinvent the wheel.**
   - Before writing custom code for a common problem (forms, validation, dates, data fetching, tables, auth, etc.), use a popular, actively maintained library.
   - Install the latest stable version with `pnpm add` (`pnpm add -D` for dev tools).
   - pnpm blocks dependency build scripts by default. If an install reports ignored builds, decide per package with `pnpm approve-builds` (recorded under `allowBuilds` in `pnpm-workspace.yaml`); don't approve all blindly.
   - Skip libraries that are unmaintained or unpopular.

3. **API access goes through the generated SDK.**
   - The SDK is `@zerpto/sdk`, installed from GitHub (`github:zerpto/sdk-ts`, built on install; see its `HOWTOUSE.md`). It is generated from the hosted OpenAPI spec in that repo, not here: to pick up API changes, regenerate and push the SDK repo, then `pnpm update @zerpto/sdk`. Import its classes and types from `@zerpto/sdk`.
   - The SDK is camelCase and parses date fields into `Date` (`invoiceDate`, `dueDate`). Date-only values are local midnight of the stated day: format them with `useFormatDay()`, compare or key them with `dayKey()`, and turn a date-input string into a request value with `toDate()` / `optDate()` (`src/lib/format.ts`). The API's own error bodies and the `field` in them stay snake_case on the wire (`new_password`), so `applyActionError` maps use wire names.
   - The browser calls the API through `sdk` (`src/lib/api/sdk.ts`, one client per tag, e.g. `sdk.customerInvoices.createArInvoice({ idempotencyKey, arInvoiceInput })`); request bodies go under the schema name in camelCase. Don't call `fetch` by hand; the SDK middleware attaches the Bearer token and handles refresh.
   - Addresses are built from the region hierarchy (`/v1/regions`): use `<AddressFields>` (`src/components/address/`) with `AddressValue`, `addressFromApi` and `addressToBody` (`src/lib/address.ts`). Every level is a dropdown; where a level has no regions it becomes a text input.
   - Success bodies are `{data, meta}`. Wrap calls in `callApi` (mutations, returns `ActionResult`) or use `useApiQuery(path, request, send)` (`src/lib/api/query.ts`, queries), which unwrap it to the record, or `{data, pagination}` for a list. `useApiQuery` takes the spec path template (`/v1/users/{id}`) as the cache key so `invalidateResource` works.
   - Paginated lists (`?page=&per_page=`, or `?cursor=&limit=` for the few cursor lists) use `useCursorList` (any path in `LISTS`, `src/lib/api/lists.ts`; optional `filters`; returns `rows`) or `useAllRows` for small lookup lists (`src/lib/api/use-cursor-list.ts`). To list another resource, add it to `LISTS`. Show lists with `DataTable` (`components/ui/data-table.tsx`).
   - After a mutation, refresh with `invalidateResource(queryClient, "/v1/...")` (`src/lib/api/invalidate.ts`); it covers the list, `{id}` details and sub-paths.
   - Mutations go in `src/lib/api/platform-api.ts`, `billing-api.ts`, `finance-api.ts`, `operations-api.ts` (Phase 2: orders, stock, bank, approvals, webhooks), `tax-api.ts` and `assets-api.ts` (Phase 3; API plan and usage-alert calls are in `billing-api.ts`) or `src/lib/auth/auth-api.ts` and return `ActionResult`. Show errors with `useApiErrorMessage()`; by default it shows the API's own `message` as-is — only add a code to `errors.codes` when that error needs a specific, translated message instead.
   - Operations with `security: []` must be listed in `PUBLIC_PATHS` (`sdk.ts`).
   - Money is a decimal string: format it with `useFormatMoney()` (`src/lib/format.ts`) and do arithmetic with `Decimal` (`decimal.js`), never with `Number`/floats.
   - Sales (AR) and purchases (AP) share components; the differences live in `DOCS` (`src/lib/finance.ts`). Finance screens are in `src/components/finance/`, reports in `src/components/reports/`.
   - Document actions (post, confirm, cancel…) run through `useDocActions` (`src/lib/use-doc-actions.ts`); after posting stock or order documents call `invalidateOperations`. Line items use `LineItemsEditor`; page bodies use `PageContainer` (full width by default).
   - Send `Idempotency-Key` where the spec lists it; rotate the key after a 4xx (`shouldRotateIdempotencyKey`).
   - Tokens live in Web Storage via `src/lib/auth/token-store.ts` only. Never read or write them anywhere else, and never log them.
   - Signed-in pages go under `src/app/(app)/` (the layout adds the sidebar shell and `<RequireSession>`); auth pages go under `src/app/(auth)/`.
   - `API_BASE_URL` is set in `.env` (template: `.env.example`). Settings the browser needs are read at run time through `runtimeEnv()` (`src/lib/runtime-env.ts`), never as `NEXT_PUBLIC_*`.

4. **All UI text is translated (English + Bahasa Indonesia).**
   - Uses next-intl. Never hard-code user-facing strings; add keys to both `messages/en.json` and `messages/id.json` (same keys; `en.json` is the type source, so missing keys fail `tsc`).
   - Client: `useTranslations`; server: `getTranslations`; page titles: `export const generateMetadata = pageMetadata("key")`.
   - Zod schemas are factories taking `t` (`createXSchema(tv)` in `src/lib/validations/`), so validation messages are translated.
   - Format dates and numbers with next-intl's `useFormatter`; pass `useNow()` to `relativeTime`.

5. **Form layout: modal or page, by field count.**
   - A form with 5 or fewer fields opens in a modal (`Dialog`).
   - A form with more than 5 fields gets its own page (`/…/new`, `/…/[id]/edit`), like the invoice and order forms.
   - Count the inputs the user fills in (selects, switches and each line-item row's inputs count; hidden fields and a fixed line-item table count as one).

6. **Check the latest docs.**
   - Tailwind and Next.js APIs change between major versions. Follow the current docs, not older patterns.

7. **List rows open a view page, not the edit form.**
   - Clicking a row (or its name) in a list goes to the read-only detail page (`/…/[id]`), not `/…/[id]/edit`.
   - Edit is a separate action: an "Edit" button on the view page and an "Edit" item in the row menu, both leading to `/…/[id]/edit`.
   - Roll this out per list as pages are reviewed; a list without a view page yet keeps linking to edit until it gets one.

8. **Lists use the compact, full-bleed table.**
   - Every list page shows its rows with `DataTable` (`components/ui/data-table.tsx`). A table that `DataTable` can't express (grouped, tree, report) wraps in `TableFrame` and takes its classes from `tableStyles` in the same file. Don't put a list table in a `Card` or copy cell padding.
   - The table runs to the edge of the content area, top and bottom rules only, no ring or rounding (`TableFrame`, which uses `bleed`). See "Full-width blocks" below for how it passes under the sidebar.
   - Compact rows: `py-2` cells, 13px text, `text-xs` header. Keep row content to one line where it can; shrink avatars and badges to fit rather than adding padding.
   - Page side padding is `--gutter` (`globals.css`), the only value to change when retuning spacing. Don't hard-code `px-4 sm:px-6 lg:px-10` on pages or tables.
   - **Full-width blocks run under the frosted sidebar.** Every block with `bleed` (list tables, detail and form sections, tab bars, banners, insights) reaches the window's left edge on desktop, passing behind the translucent, blurred menu (main app and settings), so its bands show through. For that to read in light mode the page background is `zinc-100` with white blocks on it (dark: `zinc-950` with `white/5` blocks); keep full-width blocks on a white (or `white/5`) background. Content stays put: pad a block's left edge with `pl-(--row-start)` (table first cells `first:pl-(--row-start)`), the right edge with `pr-(--gutter)`; never pad a full-width block's left edge with `--gutter`. Centered or column content shifts by `--rail-offset` (`DetailSplit` and `DetailStats` do this for their columns). The sidebar width lives only in `--shell-rail` (set by `AppShell` and `SettingsShell`, animated on collapse, 0 on phones, in dialogs and in the side panel).
   - Tables inside a document (invoice and order lines, journal lines) stay in their `Card`; this rule is for list pages.

9. **Small records open in a side panel from the list.**
   - For records with few fields (items so far; vendors and customers have their own page, see below), a row opens the record in a full-height panel on the right, on the URL `/…/[id]`. The list stays beside it and usable. A pasted or reloaded `/…/[id]` shows the same thing: the list with the panel open (there is no separate full detail page).
   - Built from a parallel-route slot, no interception. See `catalog/items/` for the pattern: `layout.tsx` renders `<SidePanelLayout panel={panel}>` (`components/ui/side-panel.tsx`); the list lives in `(list)/layout.tsx` so it stays mounted, and `(list)/page.tsx` and `(list)/[id]/page.tsx` return `null`; `@panel/[id]/page.tsx` renders `<SidePanel closeHref>` around the detail component with `embedded`; `@panel/default.tsx`, `@panel/page.tsx`, `@panel/new/page.tsx` and `@panel/[id]/edit/page.tsx` return `null` (a slot keeps its old content on client navigation unless a route in it matches). `new` and `[id]/edit` stay outside the `(list)` group.
   - The panel is resizable by dragging its left edge (min 22rem, max half the window up to 80rem, default 28rem; double-click resets, arrow keys/Home/End work on the handle). The width is remembered in the browser and drives both the panel and the list's right padding through the `--side-panel-w` CSS variable in `globals.css`; use that variable, never a fixed width, for anything that sits beside the panel.
   - Edit stays a full page. Its back link, Cancel and save use `useBackTarget().go()`, which steps back in history, so the user lands on the list with the panel they came from.
   - Other lists adopt this when asked; until then they keep opening the full detail page. A detail component used in the panel takes an `embedded` prop (no back link, no card frame, one column), and the list highlights the open row and ignores a click on it.
   - Vendors and customers are the exception: `/purchases/vendors/[id]` (`VendorPage`: purchase orders, goods receipts, bills, payments) and `/sales/customers/[id]` (`CustomerPage`: sales orders, deliveries, invoices, payments) are dedicated pages with an info band, collapsible insights and tabs, the open tab kept in `?tab=`. A customer's documents open under the customer (`/sales/customers/[id]/orders|deliveries|invoices|payments/[docId]`, `customer-documents.tsx`: the regular detail components with a back link to the customer's tab). They share `party-page-parts.tsx` (`PartyTabs`, `PartyInfoBand`, `InvoicesTab`, `PaymentsTab`, `PickOrderDialog`) and `PartyInsights`: build any new party page from those. Records that other documents hang off get a page like this rather than a panel.

10. **Page titles carry their left-menu icon.**

- `PageHeader` shows the icon of the left-menu entry whose link best matches the URL (`useNavIcon`, from `components/app/nav-config.ts` and `settings-nav.ts`), so `/…/new` and `/…/[id]/edit` pages keep their section's icon. A new menu entry gets it automatically; define its icon once, in the nav config.
- A page with no menu entry shows none. Pass `icon` to `PageHeader` to override it, or `icon={null}` to hide it.

11. **Detail, create and edit pages are compact and full-bleed.**

- A detail page, and the create/edit form page of a record, (invoice, order, payment, journal, asset, webhook…) is built from the tokens and components in `components/ui/detail.tsx` (`Section`, `Section.Content`, `DetailSplit`, `DetailStats`, `DetailMeta`, `detailStyles`), not hand-picked paddings or `Card`. Don't copy a local `Meta` helper.
- **`Section` is the default section wrapper for every page.** It is full-bleed (`bleed`), has a white background, and encodes its own border logic: bold top rule always, thin bottom rule between sections, bold bottom rule on the last section, adjacent sections overlap by 1 px so borders never double. Stack `<Section>` blocks directly — no wrapper div, no `space-y-*`, no `divide-*`.
- **Two section designs.** `bleed` (the default, above) and `card`: `variant="card"` on a `Section`, or on `Section.Wrapper` for every section inside that doesn't set its own. A card is a rounded white block inside the content area (it stops beside the sidebar, no rules), 12px from its neighbours; `--gutter`, `--row-start` and `--rail-offset` are reset inside, so `Section.Content`, `detailStyles` and tables need no change. Its title row has a divider under it. Both designs take an optional `footer` (a right-aligned band at the bottom: totals, a "View all" link, buttons). Choose per page; the order detail page uses a card for its facts and bleed for its lines.
- **`Section.Content` is the default content wrapper inside a section.** It applies `detailStyles.block` (`pr-(--gutter) pl-(--row-start) py-3`) so text lines up with the page title. Use it instead of writing the class string by hand. Pass `className` for extra overrides (e.g. `<Section.Content className="py-10">`).
- Components that are already full-bleed (e.g. `DataTable`) go directly inside `<Section>` without a `Section.Content` wrapper.
- Like list tables (rule 8), sections run under the frosted sidebar. Never pad a section's left edge with `--gutter`; always use `--row-start` (via `Section.Content` or `detailStyles.block`).
- Facts grids use `detailStyles.grid`; table cells use `detailStyles.th/td` (`px-3 py-2`, `first:pl-(--row-start) last:pr-(--gutter)`) with a `text-xs` header; list rows use `detailStyles.row`. The title is `text-xl`, subtitle `mt-0.5`.
- Banners and alerts on a detail page are full-bleed too (`bleed border-y pr-(--gutter) pl-(--row-start) py-2.5`). Side-panel detail views (rule 9) follow the same density.
- Retune density in `detailStyles`, not page by page.
- Create/edit form pages use the same sections: each group of fields sits in a `<Section><Section.Content className="flex flex-col gap-3">…</Section.Content></Section>`, never a `Card` with `p-6`. The line-item editor and other tables inside a form run full-bleed with gutter cells.

12. **Charts use Recharts through `components/charts/`.**

- Pages never import `recharts` directly: use or add a themed wrapper in `components/charts/` (`MonthlyBars`, `StackedBar`, `FunnelChart` so far). Install nothing else for charts.
- Colors come from the `--viz-*` tokens in `globals.css` (light and dark steps chosen separately), never hard-coded hex. Billed/paid is a colorblind-validated pair; ordinal data (funnel steps, aging buckets) uses a one-hue or severity ramp. Don't use the brand red against green for two series. Check a new palette with the `dataviz` skill's validator.
- Every chart has a legend or direct labels (color is never the only identity), a tooltip, `role="img"` with an `aria-label`, and a visually hidden data table (`SrTable`). No animation. Money is a decimal string formatted with `useFormatMoney()`; compact axis numbers with `useFormatter()`.
- Charts on a record's page sit in a full-bleed `DetailSection` (rule 11). Data comes from one hook per page so a mock can be swapped for real aggregation without touching the UI (`usePartyInsights` is still mock data).

13. **Breadcrumbs: automatic by default, declared where the URL guess is wrong.**

- The trail is derived from the URL and the left menu (`useBreadcrumbs`). A page nested under a record (a document under a vendor or customer, an edit page) declares its own: `crumbs` on `PageHeader`, or `useBreadcrumbTrail(...)` when data loads before the header exists (use a `"…"` placeholder so a raw id never shows). Both take the trail after "Dashboard"; inline arrays are fine.
- `useCrumbs()` (`src/lib/breadcrumbs.ts`) is generic and only knows the left menu: `c.nav(href)` is one crumb for a menu entry, `c.menu(href)` the entry under its group. Anything specific to a page (a vendor, a tab, a document number) is a plain `{ label, href? }` written in that page, never added to the helper. A crumb's `href` may carry a query string (`?tab=bills`); the last crumb is the current page and never links.
- Lists and `/new` pages keep the automatic trail.

14. **Links: one component, plain text that turns purple on hover, no underline.**

- Every link that navigates (in text, tables, detail pages, lists) uses `TextLink` (`components/ui/text-link.tsx`). Don't hand-write link class strings or use a bare `Link` with `hover:underline`.
- At rest a link looks like the text around it: same colour, size and weight. On hover it turns brand purple (`brand-700`, `brand-400` in dark). It is never underlined, not even on hover, and keeps a visible focus outline.
- A link in muted text (a description) passes its muted colour as `className`; the hover purple still wins. Don't wrap the link's text in an element with its own colour, or the hover colour won't reach it.
- A link that has to look like a button (a "New …" or "Edit" action) is the same component with its button variant (`TextLink` takes the `buttonStyles` variants), not a separate styled `Link`. `buttonStyles` stays for real `<button>`s.

15. **DataTable: one line per row, one column per piece of information, at `lg` and up.**

- From the `lg` breakpoint up, every piece of information has its own column, and every cell is a single line. Nothing is stacked under another value (a date, party, description or code under a number or name) and nothing is packed beside it in the same cell (a badge or status next to a name, an "overdue" tag next to a date); each gets a dedicated column, with `hideBelow` where space is short.
- Below `lg` (medium and smaller), a cell may stack several lines. The values of the hidden columns move under the first column's text, written once as a block shown only below `lg` (`lg:hidden`) next to the column shown from `lg` (`hideBelow: "lg"`), as the journal list does for the description.
- Long text is cut with `truncate` and a max width instead of wrapping, so the row height stays the same. Badges and avatars shrink to fit rather than adding padding (see rule 8).

16. **Non-core extensions are loosely coupled: `web.app` never knows them by name.**

- A non-core extension (anything whose `core` flag is false in `GET /v1/iam/extensions`: orders, inventory, invoicing, tax, partners…) is a plug-in. `web.app` is its host, not its owner. The host must work, build and pass `tsc` with that extension absent, disabled or not yet written.
- Source code in `web.app` (including `src/lib/permissions.ts`, `nav-config.ts`, `settings-nav.ts`, `enabled-pages.ts`, `feature-map.ts`, `messages/*.json`) must not name a non-core extension's permission keys or modules, routes, menu or settings entries, labels, icons, feature names or domain types. Do not add a line to `AREAS` in `permissions.ts` for a non-core page, and do not hard-code its path, key or text anywhere else.
- Everything about a non-core extension arrives at run time from the platform: the sidebar and settings menu (`GET /v1/iam/menu`, with each entry's `label`, `icon`, `route`, `permission`, `group`), the permission catalogue and the user's grants (`GET /v1/iam/permissions`, `GET /v1/auth/me`), the extension list and manifest (`GET /v1/iam/extensions`), and its screens from the federated remote the host loads (`src/lib/extension-host/`).
- Decide access from the key a menu entry or manifest names (`access.has(key)`, `access.permissionLocked(key)`), never from a path table. Labels and icons come from the menu entry. Hosts may map icon names generically, but never per extension.
- New screens for a non-core service live in that service's own `federation/` project (`srv.<name>/federation`), not in `web.app`. Shared pieces needed by several frontends go in `web.ui`, additively.
- Core extensions (`core: true`: IAM, reference data, relay and the other ones installed with the platform) are part of the platform, so `web.app` may know them by name. Keep that knowledge small and prefer the same run-time sources.
- Legacy: the pages and rules `web.app` still has for non-core extensions (for example the inventory and purchasing entries in `AREAS`, local finance, inventory and order screens) are frozen debt. Fix bugs there, but add nothing, and delete each piece when its service's federated frontend takes over. Say so in your summary when you touch one.
- When a task needs `web.app` to know something about a non-core extension, stop and put it in the contract (the manifest or menu schema) or in the extension instead, then read it at run time.
