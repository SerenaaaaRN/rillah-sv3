# rillah-sv3 — Portfolio + Admin CMS (rillah.dev)

Primary context for AI agents. Read this file before changing anything. When a habit conflicts with a rule below, the rule wins.

One package: SvelteKit 3 + Svelte 5 (runes forced) on Cloudflare Workers, with Supabase for Postgres, Auth, and Storage. No separate backend — server `load` + `actions` are the API. **Bun** is the package manager and dev/build runtime (`bun --bun vite dev|build|preview`); **Cloudflare Workers** is the deploy target. No `svelte.config.js`; Kit 3 config lives in `vite.config.ts`.

## 1. Tooling

### Skills — load before the matching task

| Skill                              | Use for                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `svelte-code-writer`               | MUST for any `.svelte`, `.svelte.ts`, `.svelte.js` create, edit, or review. Svelte 5 docs + validation. |
| `svelte-core-bestpractices`        | MUST when touching reactivity (`$state`/`$derived`/`$effect`), event handling, a11y, or performance.    |
| `supabase`                         | MUST for `src/lib/supabase/*`, `locals.supabase` queries, Auth, Storage buckets, SSR (`@supabase/ssr`). |
| `supabase-postgres-best-practices` | MUST when changing `types.ts` tables, `.select()/.order()/.eq()` queries, indexes, or RLS.              |

### MCP

| MCP      | Tools                                                                          | Use for                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `svelte` | `list-sections` → `get-documentation` → `svelte-autofixer` → `playground-link` | MUST for any Svelte/SvelteKit question. ALWAYS run `svelte-autofixer` before returning Svelte code. NEVER call `playground-link` once code lands in project files. |

## 2. What this project is

A personal portfolio and single-admin CMS for Duhairillah (Software Engineer). Business model: personal branding plus SEO
(`sitemap.xml`, `robots.txt`, JSON-LD from `src/lib/seo/site.ts`), deployed on Cloudflare Workers. `SITE_NAME` is `Rillah`.

Public pages:

- `/` — intro/hero (`View My Work` CTA), scrolltelling, about, skills, career, education, GitHub contribution calendar
  (`activity.svelte` + `contribution.svelte`, streamed via `<Activity>`), certificates preview, guestbook. A scroll-progress
  ruler (`scroll-progress` + `heading-flow`, `src/lib/ruler`, `lenis`) runs on `(landing)`. User-facing copy is Indonesian; code and comments are English.
- `/projects` — grid with category filter, search, and sort. `/projects/[id]` accepts a UUID or slug (UUID + slug → 301 to
  the slug) and shows an embla carousel of images plus the video.
- `/certificates` — full grid, sharing `certificate-lightbox.svelte` with the landing preview.
- `/blog` — static writing page, `noindex`, not prerendered.

The landing has **no projects section on purpose**. Projects' entry points are the hero CTA, the sidebar, and the mobile
dock; `/projects` is the single home for work, so do not re-add a preview section to `/`.

## 3. Route map

| Route                 | Responsibility                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| `(landing)/`          | Public SEO pages: `/`, `projects`, `certificates`, `blog`. See the notes below.                        |
| `(auth)/login`        | `LoginSchema`, `signInWithPassword`, Indonesian error mapping. Signed-in visitors are redirected away. |
| `(auth)/logout`       | `POST` only: `locals.supabase.auth.signOut()` then `redirect(303, '/login')`.                          |
| `(dashboard)/`        | Layout guard for every `/admin/*` route. Sets `prerender = false` (the tree contains actions).         |
| `(dashboard)/admin`   | Overview: exact counts plus 3 latest rows per table via `getAdminOverview`.                            |
| `(dashboard)/admin/*` | `projects` and `certificates` CRUD: list, `new/` insert, `[id]/` update, plus `_components/*` forms.   |
| root                  | Root layout, auth load, `+error.svelte`, `layout.css`, `robots.txt` and `sitemap.xml` handlers.        |

Landing notes:

- `+page.server.ts` loads certifications and guestbook in one `Promise.all` and returns `github` un-awaited; `+page.svelte`
  renders `<Activity github={data.github} />`. `activity.svelte` streams it (`{#await}` + skeleton, `Contribution` on success,
  fallback on `null`/`{:catch}`) in `<section id="activity" class="scroll-section">`. The guestbook action also lives on `+page.server.ts`.
- `(landing)/+layout.svelte` renders `<ScrollProgress />`; `<ScrollToTop />` is no longer used (the `scroll-to-top.svelte` file remains, now wired to `lenisRef`, but is not rendered).
- `career.svelte` is an accordion **on mobile only** (`IsMobile`); every description stays visible on desktop.
- `education.svelte` is a 2-column grid with an institution eyebrow, a duration badge, and a `GraduationCap` fallback when
  `image` is null.
- `robots.txt` sets `prerender = true`; `/blog` is `noindex` and not prerendered. Root layout owns `layout.css`, `ModeWatcher`,
  `theme()`, and the auth invalidation on sign-in/out.

Root config: `vite.config.ts` is canonical (tailwind + sveltekit, adapter-cloudflare `fallback: 'plaintext'`, `routes`
include `/*` exclude `<all>`, `platformProxy.persist`, runes forced outside `node_modules`) — do not remove. `wrangler.jsonc`
holds the Workers entry and assets (`compatibility_flags: nodejs_als`, `vars: {}`); secrets go through
`npx wrangler secret put`, never `vars`. Import order and formatting come from `prettier.config.js` and `eslint.config.js`;

## 4. Module map (`src/lib`)

| Module              | Contents                                                                                                                                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/ui`     | Locally styled Bits UI primitives (accordion, badge, button, card, dialog, field, select, sheet, sidebar, table, tabs, …). NEVER rebuild or duplicate one.                                                                                      |
| `components/shared` | `seo-head`, `section-heading/*`, `stat-card`, `blur-fade`, `flickering-grid`, `eyebrow`, `mac-window`, `filter-toolbar`, `file-upload`, `delete-confirm`, `animated-theme-toggler`. (`scroll-to-top.svelte` exists but is not rendered.)        |
| `components/layout` | `app-sidebar/*` (dashboard nav), `landing-sidebar/*` (public nav), `dock-mobile`, `dynamic-breadcrumb`, `footer`, `scroll-progress`, `heading-flow`.                                                                                            |
| `supabase`          | `ssr.ts` (`createSupabaseServerClient`, `createSupabaseLayoutServerClient`), `client.ts` (`getBrowserClient`/`createSupabaseBrowserClient`, `uploadPublicFile`, `buildStoragePath`), `static.ts` (`createStaticClient`), `types.ts`.            |
| `server`            | `content.ts` (query layer), `github.ts`, `actions.ts`. Server-only.                                                                                                                                                                             |
| `schema`            | zod source of truth: `projects.ts`, `certificate.ts`, `guestbook.ts`. `ProjectSchema`, `CertificateSchema`, `GuestbookSchema`.                                                                                                                  |
| `hooks`             | Reactive hooks, `*.svelte.ts` (see UI conventions).                                                                                                                                                                                             |
| `utils.ts`          | `cn()` plus the `WithoutChild`, `WithoutChildren`, `WithoutChildrenOrChild`, `WithElementRef` types.                                                                                                                                            |
| `utils/`            | Domain helpers: `array`, `bytes`, `date`, `error`, `form`, `image`.                                                                                                                                                                             |
| `seo`               | `site.ts`: site constants, canonical/absolute URLs, and the JSON-LD builders.                                                                                                                                                                   |
| `data`              | Static content: `career`, `education`, `skills`, `social`, `scrolltelling`, `github` (zod).                                                                                                                                                     |
| `ruler`             | Scroll-ruler instrument for `scroll-progress` + `heading-flow`: `landing-data` (`HERO_SECTION_ID`, `RULER_SECTIONS`), `ruler-engine` (`lenisRef`, `subscribeFrame`, Lenis RAF loop), `ruler-shared`, `ruler-tunables`. Sets `html[data-ruler]`. |

### Query layer — `src/lib/server/content.ts`

- Public reads: `getProjects`, `getProjectCards`, `getProjectByParam`, `getCertificates`, `listCertifications`, `listGuestbook`, `listProjectSlugs`.
- Writes: `insertGuestbook`.
- Admin: `getAdminOverview`, `listAdminProjects`, `listAdminCertificates`.
- Also exports `UUID_RE`. On failure it logs and returns `[]`/`null` — it never throws, because public pages must still render. `insertGuestbook` returns `error.message|null`; `listGuestbook` logs `console.warn`.
- `getCertificates` orders `display_order` then `created_at` DESC; `listCertifications` orders `display_order` only (no tiebreaker); `listProjectSlugs` returns `{slug, updated_at}`.
- Admin: `getAdminOverview` (`.limit(3)` + `count:'exact'`), `listAdminProjects`/`listAdminCertificates` (`.limit(100)` + `count:'exact'`, `total`).

### Action helpers — `src/lib/server/actions.ts`

`parseForm(schema, record)` returns a `{ data, errors }` union (`errors` = `zod.flatten().fieldErrors`); `validationFail(errors)` is
`fail(400, { error: 'Validation failed.', errors })`; `dbFail(message)` is `fail(500, { error: message })`; `missingIdFail(noun)` is
`fail(400, { error: 'Missing <noun> id.' })`.

### SEO — `src/lib/seo/site.ts`

`SITE_URL`, `SITE_NAME`, `SITE_LOCALE`, `TWITTER_HANDLE`, `GOOGLE_SITE_VERIFICATION`, `DEFAULT_OG_IMAGE`, `SAME_AS`,
`canonicalUrl`, `absoluteUrl`, `personSchema`, `webSiteSchema`, `breadcrumbSchema`, `creativeWorkSchema`.

## 5. Server conventions

- Keep routes thin. Every project/certificate/review read goes through the `content.ts` helpers above; inline
  `supabase.from(...)` chains are allowed only for single-table specialist actions (admin delete, detail by id, slug clash
  check). Duplicated query rules drift silently.
- Admin write flow: `parseForm(Schema, formDataToRecord(form))` → `validationFail(errors)` when parsing fails → **projects-only
  slug clash** `.eq('slug').maybeSingle()` (create) / `.eq('slug').neq('id', id).maybeSingle()` (update; certificates have no slug)
  → `dbFail(error.message)` → `throw redirect(303, '/admin/...')`. The matching `load` `.single()`s one row by `id` and throws
  404 when it is missing. `[id]` update sets `updated_at` for projects.
  - Exception: `(dashboard)/admin/projects/new` `create` uses `fail(500, { error: error.message || 'Failed to create project.' })`, not `dbFail`.
- ALWAYS `formDataToRecord(form)` (`utils/form.ts`) before zod. NEVER `Object.fromEntries(formData)` — it leaks `File`
  objects into string schemas.
- ALWAYS `mapRowTo*` on read and `mapInputToRow` on write (`schema/projects.ts`, `schema/certificate.ts`). NEVER map a row
  inline. `mapInputToRow` adds a GitHub OpenGraph thumbnail (`getGithubThumbnailUrl`) when project `image` is empty; writes
  `null` for empty `github`/`demo`/`video`/`issuer`/`image_url`; `formatDisplayDate` for certificate `date`.
- ALWAYS use `locals.supabase` under `(dashboard)`. `createStaticClient()` is for public reads only; in admin it has no session,
  so RLS hides the rows you meant to edit. In `(landing)`, home `(landing)/+page.server.ts` and `sitemap.xml` use
  `createStaticClient()`; `/projects`, `/certificates`, `/projects/[id]` use `locals.supabase`.
- Ordering: projects `.order('display_order')` then `.order('created_at', { ascending: false })`; certificates `.order('display_order')`
  (`getCertificates` adds `.order('created_at', { ascending: false })`; `listCertifications` does not); guestbook
  `.order('created_at', { ascending: false })` with NO limit (intentional, small data).
- Admin loads set `cache-control: private, no-store`. Lists + overview `depends('supabase:projects'|'supabase:certificates')`
  and `.limit()` (100 / 3); `[id]` loads set `private, no-store` without `depends`; `count: 'exact'`. Deletes call
  `invalidate('supabase:projects'|'supabase:certificates')` on the targeted tag (via `delete-confirm.svelte`) instead of refreshing everything.
- Logging: `console.error('[content] <fn> failed:', …)` in `content.ts`, `console.error('[admin/...] load failed:', …)` in
  admin routes, `console.warn('[github] …')` for public fallbacks, `console.warn` for `listGuestbook`, `console.error('[landing] guestbook insert failed:', …)`. NEVER throw on a public load failure.
- Guestbook action (public): honeypot `website` filled → silent `{ success: true }` (never reveal it); `GuestbookSchema.safeParse`
  (name 2–30, message 3–300, `<script`/`<iframe` rejected) → `fail(400, { error: firstMessage })`; insert failure →
  `fail(500, { error: 'Something went wrong. Please try again later.' })`; success → `{ success: true }` and the enhanced form re-runs the load.
- **Uploads**: only through `uploadTask({ bucket, slug, kind })` plus `uploadPublicFile(bucket, file, opts)`. **No `folder`**.
  `UploadTaskOptions`: `bucket`, `slug?: string | (()=>string)` (default `'temp'`), `kind?: 'image'|'video'` (default `'image'`),
  `maxBytes?`, `mimePrefix?`, `compress?: boolean | CompressImageOptions`. `file-upload.svelte` passes `uploadTask({ bucket, slug: () => slug, kind })`.
  The hook owns the policy — `image`: **5 MB**, `image/*`, **JPEG/PNG/WebP → WebP** by `compressImage()` (1920 px, q0.85; oversized WebP re-encoded;
  **GIF/SVG/HEIC/other passthrough**; browser Canvas; size checked after compress); `video`: **50 MB**, `video/*`, never compressed.
  `uploadPublicFile` re-checks `maxBytes`, `getPublicUrl()`, `upsert:false`. **Storage path `{slug}/{slug}-{Date.now()}.{ext}`** (not `{Date.now()}-{slug}`);
  `sanitizeSegment` lowercase `[^a-z0-9.\-_]→-`, fallback `'temp'`; ext `[^a-z0-9]→''`, `bin`. One folder per slug; images + video in the same folder.
  Buckets `project-images`, `certificate-images` (`PROJECT_IMAGE_BUCKET`, `CERTIFICATE_IMAGE_BUCKET`). Uploads are client-side (`getBrowserClient`);
  the URL lands in a hidden input of the same form; no upload action.

## 6. Database and schema

| Table                 | Columns                                                                                                                                              | Notes                                                          |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `projects`            | `id`, `title`, `slug` (unique), `description`, `github`, `demo`, `tags[]`, `category`, `features[]`, `display_order`, `image[]`, `video`, timestamps | `Insert` requires `title`, `slug`, `description`.              |
| `certificates`        | `id`, `title`, `issuer`, `date`, `image_url`, `display_order`, `created_at`                                                                          | `date` is the display string `15 September 2026`, never ISO.   |
| `reviews` (guestbook) | `id` (serial), `name`, `message`, `created_at`                                                                                                       | Public insert; no limit (small dataset); honeypot + XSS guard. |

Rules:

- Update `src/lib/supabase/types.ts` by hand whenever SQL changes. There is no codegen and no migrations folder in the repo.
  Types `ProjectsRow`, `CertificatesRow`, `ReviewsRow`, `Database`; constants `PROJECTS_TABLE`, `PROJECTS_SELECT`, `CERTIFICATES_TABLE`, `CERTIFICATES_SELECT`, `REVIEWS_TABLE`, `REVIEWS_SELECT`, `UNSORTED_ORDER`. (`projects.category` is `string|null` in the row; the zod schema constrains writes.)
- IDs: projects and certificates are `uuid` generated server-side, reviews are integers. NEVER coerce a project id to a number.
- Arrays are `text[]`, but forms submit CSV or JSON strings: `parseJsonOrCsv()` via zod `.transform()` on write,
  `asStringArray()` on read. NEVER store the raw CSV.
- `display_order` blank or missing MUST preprocess to `UNSORTED_ORDER` (99), never `0`. `z.coerce.number().int().min(0)`.
- `category` is a SINGLE string, `z.enum(PROJECT_CATEGORIES)`: Full Stack App, Data Science, AI, Education. Edited with the local Bits UI-based
  `Select type="single"`, rendered as one `secondary` badge, filtered with a single select. It was migrated from `text[]`
  (legacy multi-value rows kept their first element) — never write an array or CSV here.
- Schemas `ProjectSchema`, `CertificateSchema`, `GuestbookSchema`; mappers `mapRowToProject`/`mapRowToCertificate`, `mapInputToRow`,
  `toProjectCard`, `mapCertificateToCertification`. `github`/`demo` read `''`, written `null`; `GuestbookEntry`.
- Dates: certificates store the display string. Use `formatDisplayDate()` on write, `parseDisplayDateToISO()` on read,
  `toDateInputValue()` for `<input type="date">`, and **`formatFullDate`/`formatDisplayDate`/`timeAgo`** for output (`baru saja`,
  `mnt lalu`, `jam lalu`, `hari lalu`, else `id-ID`). **`formatDate` does not exist.** NEVER `new Date(row.date)` on certificate strings.
- Storage: public URLs via `getPublicUrl()`; the path is sanitized and slug-prefixed inside `buildStoragePath()` (`{slug}/{slug}-{Date.now()}.{ext}`).

## 7. UI conventions

- Co-locate private components in `_components/*` beside the route; `_`-prefixed files are never routes. Shared UI belongs in
  `src/lib/components/*`, never in `src/routes`. `(landing)/_components/*` (`activity`, `scrolltelling`, `contribution`, `certificates`, `guestbook`, …).
- Runes only: `$props`, `$state`, `$derived`, `$effect`. `vite.config.ts` forces `runes: true`. NEVER `export let`,
  `on:click`, `$$props`, or stores for local UI state. `$app/state` for `page`, `$app/forms`, `$app/navigation`.
- Data comes from `load`. No tanstack-query, no client-side Supabase fetch for SSR data. Public detail routes keep their
  `cache-control: public, max-age=30, s-maxage=300`.
- UI primitives are Bits UI only, wrapped locally in `src/lib/components/ui`. Official LLM-friendly docs:
  `https://bits-ui.com/docs/llms.txt` (full), plus `/docs/getting-started`, `/docs/styling`, `/docs/child-snippet`,
  `/docs/ref`, `/docs/agents/*`. Style with `class`/`style` and Bits UI native `data-*` attributes; use the `child` snippet
  for scoped styles/transitions and `ref` for DOM access. `data-part="…"` is our neutral component-part hook — never
- Surfaces are the local `Card`; never add a custom `Surface`/`Chip` wrapper. Tags are `Badge` — `secondary` or `outline`,
  `size="md"` (h-6) on the landing, `size="sm"` (h-5) in tables and toolbars.
- Icons are `phosphor-svelte` only. Colors come from tokens (`bg-background`, `text-foreground`, `border-border`, `brand`, `brand-ink`, …); NEVER
  hardcode a color. Radius is `0` everywhere — NEVER add `rounded-*`. `@utility scroll-section` (`scroll-mt-20 pt-6`); `html[data-ruler='on']`.
- Class merging uses `cn()` from `src/lib/utils.ts`; the `WithoutChild`/`WithoutChildren`/`WithoutChildrenOrChild`/`WithElementRef` types live there
  too. Domain helpers stay in `src/lib/utils/`.
- Navigation: `ui/sidebar/*` is the primitive (dashboard only); `layout/landing-sidebar/*` and `layout/app-sidebar/*` are
  compositions; `layout/dock-mobile.svelte` is the generic mobile dock (**`menu`, `fullMenu`, optional `header`, `onNavigate`** — not `items`).
  Public nav is single-sourced in `landing-sidebar/constant.ts` (**`getMenu(isAuthenticated, mode?)`**, not `publicNavItems`/`buildPublicMenu`):
  `/admin` "Dashboard" when signed in, `/login` "Login" otherwise; `mode==='full'`. NEVER hardcode nav items, never link `/profile`.
- Hooks live in `src/lib/hooks/*.svelte.ts`: kebab-case, arrow functions, no `use-` prefix. Current set: `debounce`
  (internal, only `searchFilter` uses it; 300 ms), `searchFilter` (landing projects + certificates only, not admin tables; `slugField`-style `slugify` is `slug-field`),
  `reduced-motion` (`ReducedMotion`), `slug-field` (`slugField`), `upload-task` (`uploadTask`), `is-mobile` (`IsMobile`; sidebars, conditional layout mount, mobile-only career accordion),
  `theme`. Add a hook only if it owns reactive state and is used in two or more places.
- `theme` (`src/lib/hooks/theme.svelte.ts`): `d` toggles `setMode` across `['light','dark']`, **ignores `contentEditable`/`input/textarea/select/button/a[href]/[tabindex]`, no `Ctrl/Meta/Alt`**; **also auto-sets mode by hour (6–18 light, else dark)** via `SvelteDate`; `userPrefersMode`. (`ModeWatcher`.)
- Styling: Tailwind v4 tokens in `src/routes/layout.css`; self-hosted `woff2` `@font-face`, `display: swap`, no Google Fonts. Fonts:
  **Inter `100 900` → `font-sans`**, **Bricolage Grotesque `200 800` → `font-display`**, **Instrument Serif `400` + italic → `font-serif`**, **JetBrains Mono `100 800` → `font-mono`**.
  Do not add a new `@font-face`; match existing variable ranges (not a blanket `100 900`).
- Naming: `kebab-case.svelte`, `PascalCase` zod schemas, `UPPER_SNAKE` table and bucket constants, `mapRowToX`/`mapInputToRow`/
  `toProjectCard` mappers. Form state is `{ status: 'idle' | 'success' | 'error', message, errors? }`.
- SEO: every public page renders `SeoHead` with helpers from `src/lib/seo/site.ts` (canonical URL, JSON-LD). NEVER write meta
  tags by hand. `hooks.server.ts` `seoRedirect` lowercases path + strips trailing slashes + collapses `//` with 301 before routing,
  **skipped when `building`, GET/HEAD only**.

## 8. Auth and access

Single admin, no roles or RBAC. The only guards are `hooks.server.ts` and `(dashboard)/+layout.server.ts`.

| Role × resource                          | Public pages | Guestbook POST                 | `/login`       | `/admin/*`                            | `/logout`                 |
| ---------------------------------------- | ------------ | ------------------------------ | -------------- | ------------------------------------- | ------------------------- |
| Anonymous                                | read         | allowed (honeypot + zod + XSS) | view + POST    | 303 → `/login?redirectTo=%2Fadmin...` | —                         |
| Authenticated (any `supabase.auth` user) | read         | allowed                        | 303 → `/admin` | full CRUD                             | `POST` clears the session |

- Rely on the `(dashboard)` layout guard for admin. NEVER add a second per-page session check — duplicate redirects corrupt
  `redirectTo`. `(dashboard)` `prerender=false`; `!locals.session` → `redirect(303, /login?redirectTo=${encodeURIComponent(pathname+search)})`.
- Auth decisions use `await locals.safeGetSession()` (cookie `sb-*-auth-token` pre-check [name starts `sb-`, includes `auth-token`], then `getUser()`, then `getSession()`). NEVER call
  `supabase.auth.getSession()` in server code **for authorization** — it trusts unvalidated storage. `+layout.ts` reuses
  `data.session` and never calls `getSession()`. `hooks.server.ts` populates `locals.supabase`/`locals.session`/`locals.user`; filters `content-range`/`x-supabase-api-version`;
  `+layout.server.ts` returns `session`, `user`, `cookies` (`sb-*`); `+layout.ts` `depends('supabase:auth')`, browser `createSupabaseBrowserClient(fetch)`, server `createSupabaseLayoutServerClient`, `isBrowser`.
- **`LoginSchema` is local** to `(auth)/login/+page.server.ts`, not in `schema/`: `email` (`Email wajib diisi.`/`Email tidak valid.`), `password` (`Password wajib diisi.`),
  `redirectTo` (`z.string().optional().default('/admin')`). `signInWithPassword`. `redirectTo` defaults to `/admin`. Indonesian error `Invalid login credentials` → **`Email atau password salah.`** (trailing period);
  otherwise `error.message`; `fail(400, { status:'error', message, email })`; `Validasi gagal.`. `fail(400,…)` so the field can refill.
- The redirect target ALWAYS goes through `safeRedirectTo()` — relative paths only, **`startsWith('/') && !startsWith('//') && !includes('\\')`**, fallback `/admin` — blocks open redirects like `//evil.com`. Same policy in `load` + action.
- Root layout `onAuthStateChange` → `invalidate('supabase:auth')` when `expires_at` changes. `(auth)/logout` `POST`, `signOut`, `throw redirect(303,'/login')`. `src/app.d.ts` `App.Locals`.

## 9. Quality gates and performance

| Command               | Runs                                                                 |
| --------------------- | -------------------------------------------------------------------- |
| `bun run dev`         | `bun --bun vite dev`                                                 |
| `bun run build`       | `bun --bun vite build`                                               |
| `bun run start`       | `bun --bun vite preview`                                             |
| `bun run check`       | `svelte-kit sync && svelte-check --tsconfig ./tsconfig.json`         |
| `bun run check:watch` | `svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --watch` |
| `bun run lint`        | `prettier --check . && eslint .`                                     |
| `bun run format`      | `prettier --write .`                                                 |

`bun run check` and `bun run lint` MUST pass before push — the Cloudflare build fails on `svelte-check` errors. Formatting is
tabs, single quotes, no trailing commas, 100 columns, with import sorting (`@ianvs/prettier-plugin-sort-imports`, `prettier-plugin-svelte`, `prettier-plugin-tailwindcss`, `tailwindStylesheet`, `importOrder`) and Tailwind class sorting. Bun package manager + `bun --bun`; Cloudflare Workers deploy.

- GitHub calendar: module-level `githubCache` with a 6 h TTL (`GITHUB_TTL_MS`) inside `github.ts`. Serve the cache while it is
  fresh; on failure return `null` and `console.warn`. The landing returns `github` un-awaited so certifications and the
  guestbook are never blocked — never await it sequentially. `GITHUB_TIMEOUT_MS=10s` `AbortSignal.timeout`; headers `User-Agent`, `Accept`, `X-GitHub-Api-Version`, `Authorization Bearer`; `payload.errors`; `GithubCalendarSchema`; missing token→null; `GITHUB_USERNAME?.trim()||'SerenaaaaRN'`.
- Project detail sets `public, max-age=30, s-maxage=300`. Admin loads set `private, no-store`. Public lists select explicit
  columns, never `select('*')`. `(landing)` `/projects` `/certificates` `/projects/[id]` `public,max-age=30,s-maxage=300`.
- Images: compress before upload and prefer the `image[0]` thumbnail (`toProjectCard`, `image[0] ?? null`). GitHub OG thumbnail fallback (`getGithubThumbnailUrl`). Videos live beside images in the slug
  folder, max 50 MB, never inlined as base64.
- Fonts: self-hosted `woff2` with `display: swap`; no Google Fonts links; match existing `@font-face` ranges (Inter `100 900`, Bricolage `200 800`, Instrument Serif `400`, JetBrains Mono `100 800`); no new `@font-face`.
- Bundle: private site, no package publishing (`private: true`). Route code imports through the `#lib/*` alias from
  `package.json`, never a `node_modules` path. `#lib` alias. `.env` not committed; secrets `wrangler secret put`.
- Latency target: keep public `load` under ~500 ms P50 (explicit selects, no joins). New queries need `.limit()` and, if they
  filter or sort on it, a `display_order` index.

## 10. Data flow

| Data                      | Loader                                                               | Cache                            | Invalidated by                                                            |
| ------------------------- | -------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------- |
| `session`, `user`         | `+layout.server.ts` → `+layout.ts`                                   | per request via `safeGetSession` | `onAuthStateChange` → `invalidate('supabase:auth')`                       |
| GitHub calendar           | `fetchGithubCalendar()`                                              | module cache, 6 h                | TTL only                                                                  |
| Certifications, guestbook | `listCertifications`, `listGuestbook`                                | per request                      | full page reload                                                          |
| Projects grid             | `getProjectCards` (`/projects`), `getCertificates` (`/certificates`) | per request                      | full page reload                                                          |
| Admin lists and overview  | `listAdminProjects`, `listAdminCertificates`, `getAdminOverview`     | `private, no-store`              | delete → `invalidate('supabase:projects')` or `('supabase:certificates')` |
| Project detail            | `getProjectByParam`                                                  | edge 5 min, browser 30 s         | UUID + slug → 301 to the slug                                             |

Certifications/guestbook on `(landing)/+page.server.ts` use `createStaticClient()`; `/projects`, `/certificates`, `/projects/[id]` use `locals.supabase`. `github` is un-awaited → `<Activity>`.

Mutations are `<form method="POST" action="?/create|?/update|?/delete|?/guestbook" use:enhance>` against server `actions`,
returning `fail()` or `redirect()`. `?/create` (new), `?/update` (`[id]`), `?/delete`, `?/guestbook`. Keep `id`/`slug` in hidden inputs. NEVER `fetch()` a form action — use `use:enhance` or a
native submit. `delete-confirm.svelte` `invalidate(invalidateTag)`. `throw redirect(303,…)`. Projects `[id]` update sets `updated_at`.

## 11. Environment

| Variable                          | Side   | Notes                                                                                                                                                 |
| --------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_SUPABASE_URL`             | client | MUST be set. Supabase project URL. `public: true, static: true`. (`$app/env/public`.)                                                                 |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | client | MUST be set. Publishable (anon) key, not a secret. `public: true, static: true`.                                                                      |
| `GH_READ_USER_TOKEN_PERSONAL`     | server | GitHub GraphQL token. schema `input ?? ''`; missing → warning + `null` calendar; page still renders. `npx wrangler secret put`. (`$app/env/private`.) |
| `GITHUB_USERNAME`                 | server | schema `input ?? ''`; effective default `SerenaaaaRN`.                                                                                                |

Declared in **`src/env.ts`** with **`defineEnvVars`** from **`@sveltejs/kit/env`**, exported as `variables`. Public keys `public:true, static:true`; private keys `schema`. Consumed through
`$app/env/public`, `$app/env/private`, `$app/env` (`building`) and `locals`/helpers — **not `platform.env`** (removed in Kit 3). `.env.example` lists all four.
`wrangler.jsonc` `vars:{}`; secrets `npx wrangler secret put`. NEVER prefix a secret with `PUBLIC_`, never commit `.env`. `src/env.ts` + `src/app.d.ts`.

## 12. Known gaps

- RLS policies and the migration history live outside this repo (Supabase dashboard). Verify them there before assuming a
  policy exists or that a column change is safe.
- No APM is wired up, so the latency figures above are estimates rather than measurements.
