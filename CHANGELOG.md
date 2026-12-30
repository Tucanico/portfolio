# Changelog

Every medium-to-big change to the site, newest first. The entry format lives in [CLAUDE.md](CLAUDE.md).

**Update rule:** add an entry after every medium-to-big change. Small changes that accumulate into a medium one get a single combined entry. Tiny isolated tweaks (typos, one-line lint) need no entry. If in doubt, write it.

<!-- Template

## YYYY-MM-DD HH:MM — type(scope): one-line summary

Body paragraph: what changed and why. Reference files with [path](path) links.

`<short-sha>`

-->

---

## 2026-12-30 11:02 — chore(infra): rename the project to portfolio

The project is now called `portfolio` in the status endpoint, [package.json](package.json), [README.md](README.md) and on GitHub, because that says what it is in the admin site's list of apps. It was done before the endpoint went live, since an app's short name in the status format is meant to stay fixed. The MongoDB database and the Cloudinary folder keep the name `personal-site`: the saved visits and the image links depend on it.

## 2026-12-30 10:51 — chore(content): drop a repeated tag and reformat projects.json

Ciao Claudia listed MongoDB twice, so its page showed the tag twice; the schema now rejects repeated technologies in a project's stack. [public/projects.json](public/projects.json) is also rewritten the way the admin site will save it (`JSON.stringify` with 2 spaces, every list item on its own line), so that its first save doesn't change over 200 lines and later diffs show only the real edit. Apart from the tag, the data is identical.

## 2026-12-30 10:49 — feat(content): content schema, checked before every build

[content.schema.json](content.schema.json) describes every field of [public/projects.json](public/projects.json) in JSON Schema: labels, help texts, allowed values and formats. The admin site will build its editing form from it and save to `main`, where an edit goes live without anyone reading it first, so `npm run build` now runs [scripts/check-content.mjs](scripts/check-content.mjs) before Next.js and stops on a problem, naming the entry and the field. Until now only broken JSON or a missing `projects` list stopped a build. Images are limited to Cloudinary links and files in `public/`, because `next/image` breaks the page for any other address. The script also checks what a schema can't: IDs used twice, technologies that point to a project that doesn't exist, and icon files that aren't there. `ajv` is a new development dependency. Tried with 16 kinds of bad content; the current content passes.

## 2026-12-30 10:46 — feat(api): status endpoint for the admin site

`GET /api/status` ([pages/api/status.ts](pages/api/status.ts)) answers in version 1 of the status format shared by all the apps the admin site shows: the deployed commit, whether the visit database can be reached, visit totals (24 hours, 7 days, 30 days, all time) and how many projects and technologies the site has. It returns totals only, never single visits, and needs the header `Authorization: Bearer <STATUS_TOKEN>`; without the variable set it refuses everyone. The visit figures share one item so that a database outage shows as one error and one unreadable figure instead of five problems. The endpoint gives up on the database after 5 seconds, because the driver waits 30, and never repeats the driver's message, which can contain the cluster's address. Checked against a local stand-in for MongoDB: working, empty, failing the query, hanging, unreachable and not configured. [README.md](README.md) covers the new variable.

## 2026-12-30 10:17 — fix(deps): mongodb 7.10.1 and patched lint tooling, npm audit clean

`mongodb` went from 6.0.0 to 7.10.1 for a critical advisory ([GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c)): with a `mongodb+srv://` address, which this site uses, forged DNS answers could send the database connection to another server. The fix only exists from 7.8.0 on; 8.0.0 was left out because it is a bigger jump and not needed for it. `npm audit fix` cleared the rest in [package-lock.json](package-lock.json), all development tooling: minimatch (possible since `typescript-eslint` 8.79.0 accepts version 11), cross-spawn and semver. `npm audit` reports 0 vulnerabilities. No code changed: lint and build pass, and against a local stand-in for MongoDB the visit logger saves visits and reconnects after a failure as before.

## 2026-12-30 10:08 — fix(design): quick tour arrows no longer cover the text on tablets

Between 551 and about 870px wide the side arrows of the quick tour covered the edge of the text: by 4px up to 768px, and by up to 16px just above, where the arrows are larger. The side padding in [speeddate.module.css](styles/speeddate.module.css) was narrower than the arrows plus their margin; it is now 4.25rem up to 768px and 5.5rem above, 8px more than the arrows need. Wider screens look the same because the text is capped at 720px. Checked all 10 slides at 551, 768, 820, 880 and 1440px, and at 390 and 320px, where the arrows sit in the bottom bar.

## 2026-12-30 10:00 — fix(design): quick tour arrows on phones, tour popup closes on Esc and outside clicks

On phones the arrows of the quick tour covered the edge of the text by 4px and left it a 208px column at 320px. Up to 550px wide they now sit in a bar fixed to the bottom of the screen and the text uses the full width ([speeddate.module.css](styles/speeddate.module.css)). Slides can be taller than a phone screen and the arrows are now reachable from any scroll position, so [speed-date.tsx](pages/speed-date.tsx) opens every slide at the top. Checked all 10 slides at 1440, 390 and 320px: nothing is wider than the screen, the end of every slide clears the bar, and desktop keeps its layout.

[SpeedDatePopup.tsx](components/SpeedDatePopup.tsx) only closed with its two buttons. Esc and a click outside the card now close it too, the same as "No"; a click inside doesn't.

## 2026-12-30 09:59 — fix(db): reconnect after a failed MongoDB connection

[lib/mongodb.ts](lib/mongodb.ts) connected once, when the module loaded, and every request awaited that same promise. If the first attempt failed (a paused Atlas cluster, a network blip), every visit that server process handled returned a 500 until the process was recycled, even with the database back, which also defeated the browser's retry. It now exports `getClient()`, which connects on the first request, shares the working connection and drops a failed attempt, so the next request connects again; [visit.ts](pages/api/visit.ts) is its only user. Checked with production builds and a local stand-in for MongoDB started after two failed requests: the old build kept returning 500, the new one returned 201 and sent the inserts.

## 2026-12-30 09:49 — fix(projects): drag the orbits around their real centre, retry failed visits

Dragging the orbits on desktop turned the planets by the wrong amount: `pageToSvg` in [Orbits.tsx](components/projects/Orbits.tsx) scaled the pointer position by width only and ignored where the viewBox starts vertically (about 82 units down), so angles were measured around a point below the visible centre. It now uses the SVG's own screen matrix, which also covers letterboxing. In the browser, a 90 degree drag around the centre turns the planets 90 degrees at 1440, 1920 and 1000 px wide; the old formula gives 53. Phones have no orbit dragging.

[VisitLogger.tsx](components/VisitLogger.tsx) marked the visit as recorded on any response, because `fetch` only rejects on network errors, so a visit lost to a 500 (a paused Atlas cluster, for example) was never retried. It now sets the flag only on a successful response, and the next page load in that session tries again.

## 2026-12-30 09:12 — docs(workflow): keep open threads in a local SESSION.md

[CLAUDE.md](CLAUDE.md) now imports `SESSION.md`, a short list of the open threads of the work in progress, and says how to maintain it. Conversation history can be cleared or expire, and whatever was still open then went with it. The file is in [.gitignore](.gitignore) because it describes one machine's work in progress; planned work stays in [TODO.md](TODO.md).

## 2026-11-12 09:59 — chore(content): remove the 2023 CV PDF

Deleted `public/Jacopo Lombardo.pdf`, a one-page Canva export from 2023. No page linked to it, but everything in `public/` is served, so it was still downloadable at `/Jacopo%20Lombardo.pdf` with the old `jacopo.lombardo@outlook.com` address; the site everywhere else uses `job@jacopolombardo.com`.

## 2026-11-12 09:12 — chore(deps): React 19 and react-bootstrap 2.10

Moved to React and React DOM 19.3.1 (with `@types/react` and `@types/react-dom` 19.3.0) because Next.js 16.4 warns that React 18 support is deprecated and goes away in Next.js 17. react-bootstrap went from 2.8.0 to 2.10.10: 2.8.0 pulled in `@react-aria/ssr` 3.8.0, whose peer range stops at React 18. No code used anything React 19 removed (`defaultProps` or `propTypes` on function components, string refs, legacy context, `ReactDOM.render`, `useRef` without an argument), and the type check passes on the 19 types. The generated pages are identical to the React 18 build, markup and data. In the browser, the home, quick tour, privacy and a project page show no console errors or hydration warnings at 1440, 390 and 320 px and match the live site in screenshots, and the speed-date popup, the mobile menu, the Orbits/List toggle and the quick tour arrows behave as they do on the live site. The minimatch finding from `npm audit` stays open: its fix is only in minimatch 11, and even the latest `@typescript-eslint/typescript-estree` requires `^10.2.2`.

## 2026-11-11 16:34 — fix(deps): Next.js 16.4.6 and patched zod and source-map-js for the open Dependabot alerts

Dependabot had 73 open alerts on `main`. 67 were stale (the installed versions were already outside every vulnerable range) and 6 were real: Next.js 16.3.6 (remote code execution in the image optimizer with SVG files, which matters here because the site uses `next/image` with Cloudinary images, and a Server Actions denial of service that doesn't apply since the site has none), zod 4.6.5 (lint tooling only) and source-map-js 1.2.1 (Sass and PostCSS at build time). Bumped `next` and `eslint-config-next` to 16.4.6 and updated zod (4.6.7) and source-map-js (1.2.2) in the lockfile; `npm audit` also stopped reporting a critical Next.js cache advisory and a high one in sharp. Next 16.4 renames CSS Module classes (`homepage-module__9JzY8q__navbar` becomes `_9JzY8q_navbar`): nothing in the code refers to the generated names, every class the pages use exists in the CSS, the page data is unchanged, and screenshots of the home, quick tour, privacy and a project page at 1440, 390 and 320 px match the live 16.3.6 site. The build now warns that React 18 support is deprecated in Next.js 16 and will be removed in Next.js 17. Seven moderate `npm audit` findings remain, all one minimatch issue inside the ESLint TypeScript tooling.

## 2026-11-11 15:56 — refactor(db): read the content from projects.json at build time, MongoDB only for visits

The pages ([pages/index.tsx](pages/index.tsx), [pages/privacy.tsx](pages/privacy.tsx), [pages/speed-date.tsx](pages/speed-date.tsx), [pages/project/[id].tsx](pages/project/[id].tsx)) and the sitemap ([app/sitemap.ts](app/sitemap.ts)) now read [public/projects.json](public/projects.json) through [lib/content.ts](lib/content.ts) instead of the `projects`, `technologies` and `content` collections. The file was already the source of truth and every content change needed a rebuild anyway, so the database copy only added the `npm run push-json` step and a way for deploys to fail: a free Atlas cluster pauses after a stretch with no connections, and the build then stopped. MongoDB now stores only the visits ([pages/api/visit.ts](pages/api/visit.ts)). The build no longer connects to it (checked with an unreachable `MONGODB_URI`), and the project pages build in about 2 s instead of 18 s. Every generated page and the sitemap came out identical to the last MongoDB build. Removed the push script and its npm script, and updated [README.md](README.md) and [docs/MONGODB_SETUP.md](docs/MONGODB_SETUP.md). The three content collections were then dropped from Atlas.

## 2026-11-11 15:21 — feat(content): Mistral AI for Very Bad Jokes, and MongoDB off its stack

Very Bad Jokes now generates its jokes with Mistral instead of OpenAI, so its stack in [public/projects.json](public/projects.json) lists Mistral AI after TypeScript. It also listed MongoDB, which the app has never used, so MongoDB is gone from its stack and Very Bad Jokes is off the MongoDB technology's projects. The description already said "AI-generated" without naming a provider, so it stays. Mistral AI joins the Technologies section as a Platform, after RevenueCat (the last one of that type), Familiar and behind the "+", linked to Very Bad Jokes. Its icon is the Simple Icons logo (CC0) in Mistral's brand orange `#FA520F`, rendered to a 512x512 transparent PNG at [public/Icons/Stack/MistralAI.png](public/Icons/Stack/MistralAI.png). Unlike the other icons it is served from `public/` rather than Cloudinary, because this repo has no Cloudinary credentials; `next/image` handles both. Pages read MongoDB at build time, so all of this shows after `npm run push-json` and the next deploy.

## 2026-09-25 — feat(content): BackToLife's technologies in the Technologies section

BackToLife's stack now also lists Dart and PHP next to Flutter and Laravel, and its nine technologies are in the Technologies section of [public/projects.json](public/projects.json), each linked to the project: Flutter, Dart and Laravel are shown by default, MySQL, Firebase, Swift, Kotlin, RevenueCat and PHP sit behind the "+"; all Proficient except PHP (Familiar). Each entry goes after the last existing one of its type, so the file stays grouped. The icons are 512x512 transparent PNGs like the existing ones, rendered from Devicon's colour SVGs (MIT) and, for RevenueCat, the Simple Icons logo in its brand colour `#F2545B`; the site loads them from Cloudinary, and the source files are kept in [public/Icons/Stack/](public/Icons/Stack/) (replacing an older 256px Firebase.png). Pushed to MongoDB and checked collapsed and expanded at 1440, 390 and 320px: MySQL's dark-blue logo is as faint in grayscale as the existing MariaDB one and regains its colour on hover.

## 2026-09-25 — feat(projects): highlight BackToLife and open the quick tour with it

BackToLife is the most relevant work, so it is now `highlighted` (the ★ marker and filter in the orbits) and opens the projects part of the quick tour on [speed-date.tsx](pages/speed-date.tsx), ahead of the other four. The tour's steps were hard-coded for exactly four projects (1 to 4, then 5 to 8 for about and contact); they are now derived from the number of projects loaded, so the list can change without breaking the tour. Checked the tour at 1440, 390 and 320px (10 steps at each width) and the orbit marker. At 320px every project slide already overflows the screen and the side arrows overlap the text; that predates this change.

## 2026-09-25 — feat(projects): add BackToLife

Added BackToLife to [public/projects.json](public/projects.json) and pushed it to MongoDB: a professional project, marked `isShared` because it spans mobile apps and a web backend, so it orbits in the convergence zone next to VidBase and appears under Software Engineering in the list view. It is appended after VidBase so VidBase keeps its orbit. Its stack (Flutter, Laravel, MySQL, Firebase, RevenueCat, Swift, Kotlin) shows as tags on the project page; none of these are in the Technologies section yet. Checked the orbits and the new project page at 1440, 390 and 320px.

## 2026-09-25 — fix(design): no white flash on first load, drop styled-components

The dark background and white text came from a styled-components `createGlobalStyle`, and without a styled-components SSR setup it was only injected by JavaScript: the server HTML and CSS had Bootstrap's white body, so every first visit painted white until hydration. The two declarations now live in [global.css](styles/global.css), and styled-components (`ThemeProvider`, `styles/ThemeConfig.ts`, `types/styled-components.d.ts`) is gone; it existed only for this.

## 2026-09-25 — feat(seo): link previews, canonical URLs, robots.txt and sitemap

With the site on jacopolombardo.com, [pages/_app.tsx](pages/_app.tsx) now sets a default description, a canonical URL per route, Open Graph and Twitter tags (preview image: the intro photo cropped to 1200x630 by Cloudinary), from constants in [lib/site.ts](lib/site.ts); project pages override the description and title with the project's own. [public/robots.txt](public/robots.txt) points to [app/sitemap.ts](app/sitemap.ts), which lists the pages and every project and is generated at build time like the pages. `<html>` now has `lang="en"`.

## 2026-09-25 — fix(security): Windows-only TLS workaround, bounded visit logging

[lib/mongodb.ts](lib/mongodb.ts) and the push-json script enabled `SSL_OP_LEGACY_SERVER_CONNECT` everywhere, including on Vercel; it re-enables insecure legacy TLS renegotiation and was only a Windows development workaround, so it is now applied on `win32` only. [pages/api/visit.ts](pages/api/visit.ts) is public and stored whatever it was sent (up to 1 MB per request), so anyone could fill the free Atlas cluster: requests are now capped at 4 KB, every stored string is length-limited, and screen sizes must be plausible numbers.

## 2026-09-25 — perf: smaller pages and less background work

`projectsData.ts` imported all of `public/projects.json` into the client bundle as a fallback for an empty collection, while the same projects also came through page props as double-encoded JSON with Mongo's `_id`: the fallback is gone and the props are a plain array without `_id`. `StarBackground` server-rendered 300 random circles (54 KB, 43% of the home HTML) that the browser then re-generated differently; it now renders in the browser only (home HTML 126 KB to 71 KB). The `Orbits` animation loop only runs while the projects section is on screen, and the site respects `prefers-reduced-motion` (orbits, star twinkle, framer-motion via `MotionConfig`). The full `bootstrap.css` (233 KB, 30.8 KB gzipped) is replaced by [styles/bootstrap.scss](styles/bootstrap.scss), Bootstrap's own reboot, containers, transitions, nav and navbar sources (25 KB, 5.5 KB gzipped). Poppins comes from `next/font` as self-hosted woff2 with `font-display: swap` and the real 400 to 700 weights, replacing a single Regular TTF with no `font-display` whose heavier weights were faked by the browser; headings and the intro subtitle are visibly bolder as a result, which is what the CSS always specified.

Checked in three batches against a baseline of the previous build, with screenshots of the home, privacy, speed-date and a project page at 1440, 390 and 320px plus the open mobile menu and the speed-date popup. The first two batches match the baseline apart from text anti-aliasing mode; the font batch differs only in text weight, with identical page heights.

## 2026-09-25 — chore(cleanup): dead code, unused CSS and dependencies, tooling, docs

Removed unused code: `SectionHeader`, `ProjectCard`, the `components/Projects.tsx` re-export, `app/globals.css`, the unused and broken `/api/get-projects` and `/api/project-by-id` routes, the dummy-data seed scripts, `"use client"` directives (no effect in the Pages Router), the placeholder fields of the `Project` type, and the CSS module classes nothing uses (taking `composes` into account). The unused flaticon and picsum image hosts are gone from [next.config.js](next.config.js). TypeScript 5.2 moved to 6.0.3 (what editors now run; `typescript-eslint` supports up to 6.0), the `@types` packages to current React 18 and Node 22, and the dev tools to `devDependencies`. [README.md](README.md) and [docs/MONGODB_SETUP.md](docs/MONGODB_SETUP.md) were rewritten to match the site as it is.

## 2026-09-24 — chore(deps): upgrade to Next.js 16

Upgraded `next` and `eslint-config-next` from 15.5.26 to 16.3.6, since the 15.x line only gets security backports now. `eslint-config-next` 16 needs ESLint 9 or later, so `eslint` moved from 8.48.0 to 9.39.5 (not 10: `eslint-plugin-react` doesn't support it yet), and [eslint.config.mjs](eslint.config.mjs) replaces `.eslintrc.json` with the same `core-web-vitals` rules in flat-config form. `next lint` is gone and `next build` no longer lints, so the `lint` script is now `eslint .`, which also covers files `next lint` skipped; ESLint 9 flagged two file-wide `react-hooks/exhaustive-deps` disables as unused, and they were removed. `images.domains` is deprecated, so [next.config.js](next.config.js) uses `remotePatterns`. Next 16 stops forcing instant scrolling on route changes when `<html>` has `scroll-behavior: smooth` (set in [global.css](styles/global.css) for the section links), so the new [pages/_document.tsx](pages/_document.tsx) opts back in with `data-scroll-behavior="smooth"`. Builds now use Turbopack, and Next rewrote [tsconfig.json](tsconfig.json) (`jsx: react-jsx`, `.next/dev/types`). Checked with typecheck, lint, a real-data build (31 pages) and screenshots of the home, privacy, speed-date and a project page at 1440, 390 and 320px: identical to the Next 15 build apart from the random background stars. Next's default 404 page, which the site uses, is restyled slightly.

## 2026-09-24 — fix(db): fail the build when MongoDB can't be reached

Every data page (`index`, `privacy`, `speed-date`, `project/[id]`) caught MongoDB errors and returned empty props, no paths or `notFound`, so `next build` reported success and shipped an empty site. That is what happened while the Atlas cluster was paused. No page revalidates and project paths use `fallback: false`, so all data is read once at build time: without the catches, a failed load now fails the build instead of deploying empty pages. [lib/mongodb.ts](lib/mongodb.ts) also wraps the connection error with a hint, because a paused cluster only shows up as `querySrv ENOTFOUND`. Checked both ways: a build against a nonexistent cluster fails with the new message, and a build with the real database still prerenders all 31 pages.

## 2026-09-24 — chore(deps): upgrade styled-components and remove unused emotion packages

`styled-components` 6.0.8 shipped the Babel toolchain (`@babel/core`, `preset-env`, `preset-react` and more) as runtime dependencies, and the unused `@emotion/react` and `@emotion/styled` brought `@emotion/babel-plugin`, `babel-plugin-macros`, `cosmiconfig` and `yaml`. Together they were behind most of the Babel and yaml security alerts. Upgrading to 6.5.3 and uninstalling emotion (nothing imported it) takes the install from 555 to 362 packages; only `@babel/runtime`, needed by react-bootstrap, remains. 6.5.3 types `DefaultTheme` as an empty interface meant to be extended, so `theme.body` in [ThemeConfig.ts](styles/ThemeConfig.ts) stopped typechecking: [types/styled-components.d.ts](types/styled-components.d.ts) now extends it with the shape of `darkTheme`. Checked with a real-data build and a before/after screenshot comparison at 1440, 390 and 320px: identical apart from the randomly placed background stars.

## 2026-09-24 — docs(workflow): add CLAUDE.md, CHANGELOG.md and TODO.md

Added [CLAUDE.md](CLAUDE.md) with the working rules imported from the atag project: a commit block at the end of medium and big changes, checks before it, one-line commit messages without AI attribution, no em dash inside sentences, desktop and phone checks for visual changes, and the discipline for this changelog and [TODO.md](TODO.md). The checks are `npm run lint` and `npm run build` because this site has no test suite. Left out atag's infrastructure rules (Coolify, Prisma, Supabase, e2e) and its "menus close only on an outside click" rule, because [NavBar.tsx](components/NavBar.tsx) closes the mobile menu on link tap on purpose: its links scroll within the page, so nothing remounts the header.

## 2026-09-24 — fix(deps): bump next to 15.5.26 and patch vulnerable dependencies

Bumped `next` and `eslint-config-next` from 15.5.15 to 15.5.26 in [package.json](package.json) to clear GitHub's Dependabot alerts, including two unauthenticated remote code execution advisories fixed in 15.5.24. Next pins `postcss` to exactly 8.4.31, even in 15.5.26, so a `postcss@<8.5.28` override joins the existing picomatch and minimatch ones. `npm audit fix` moved the remaining transitive packages (flatted, js-yaml, nanoid, immutable, browserslist, brace-expansion, yaml, sharp, the Babel packages) to patched versions within their ranges in [package-lock.json](package-lock.json). `npm audit` went from 19 vulnerable packages (2 critical) to 0; lint and build pass.
