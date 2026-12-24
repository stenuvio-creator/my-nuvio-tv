# AGENT.md — working in this repo

Operating manual for AI coding agents working on **Nuvio TV Smart**. Deep reference: [`.agents/`](.agents/README.md).

## What this repo is

A TV-first media center: vanilla JavaScript/HTML/CSS (no framework) for Samsung Tizen (WGT), LG webOS (IPK) and Amazon Fire TV / Vega OS (`.vpkg`). Users install addons (Stremio-compatible) that supply catalogs and stream links; the app resolves streams (torrent / usenet / debrid), plays them, and syncs watch progress across screens.

This working copy is a personal fork of `NuvioMedia/NuvioTVSmart`: upstream merges plus local feature work (menu-editor, sidebar pages, grid views, ...). `CONTRIBUTING.md` is the **upstream** PR policy, not the rulebook for local work here — but keep changes surgical if you expect to merge upstream later.

## Hard rules

- **Done = verified**: `npm run build` + `npm test` green before claiming anything is finished. Run the area suites (`test:ambient`, `test:boot-guard`, `test:android-parity`) when you touch those areas. Fix failures; never declare done around them.
- **Small commits** with `type(scope): summary` (lowercase conventional commits) and a body that says _why_. Local commits are fine. **Never** `git push`, force-push or open a PR unless explicitly asked. No `git reset --hard` / `git clean` on uncommitted work.
- **No secrets in the repo** — `local.properties` (API keys) stays untracked; never copy keys into code or tests.
- **Simple solutions** — no new dependencies or architecture unless genuinely needed. Verify library APIs against their docs; don't invent them.
- **Fork code follows [docs/fork-code-conventions.md](docs/fork-code-conventions.md)** — new behavior in fork-owned files; upstream files only through the declared seams in `scripts/fork-seams.json`.
- **Don't touch** packaged app identifiers, signing or release flow (appinfo/config.xml ids, update manifests) without explicit approval.
- Work inside this project folder; don't modify files outside it unless asked.

## Quick commands

| Task                                     | Command                                                           |
| ---------------------------------------- | ----------------------------------------------------------------- |
| Install                                  | `npm install`                                                     |
| Build (modern + ES5 legacy bundles)      | `npm run build`                                                   |
| Full tests (functional + plugins + perf) | `npm test`                                                        |
| Single test                              | `node --test js/path/foo.test.mjs` or `node scripts/test-foo.mjs` |
| Lint / format                            | `npm run lint` / `npm run format`                                 |
| Local preview (serves `dist/`)           | `npm run serve`                                                   |
| TV packages                              | `npm run package:tizen` / `package:webos` / `package:vega`        |
| Sync into a TV wrapper project           | `npm run sync:tizen -- --path <abs>` / `npm run sync:webos`       |

## Read before you code

1. [`.agents/pitfalls.md`](.agents/pitfalls.md) — legacy-ES5, CSS and TV rules that silently break things.
2. [`.agents/conventions.md`](.agents/conventions.md) — commits, module style, i18n, CSS.
3. [`.agents/testing.md`](.agents/testing.md) — suite layout, and the trap: **new tests must be registered in `package.json`**.

Then [`.agents/codebase-map.md`](.agents/codebase-map.md) to find code, [`.agents/domain-glossary.md`](.agents/domain-glossary.md) for vocabulary, [`.agents/workflows.md`](.agents/workflows.md) for task recipes.

## What this codebase cares about

- **Old TVs are first-class**: Chromium 38/47 baselines, dual bundles, remote-control focus model, constrained CPU/RAM. Behavior parity with the Nuvio Android TV app is often intentional (see `npm run test:android-parity`).
- **The platform capability matrix** (Tizen 3-6+, webOS 3-6+, Vega 2.0) is version-dependent — torrent/P2P, plugins, subtitles and trailers vary. Read the README matrix and the platform adapter before assuming a feature exists everywhere.
- **TV UI is sensitive**: cosmetic changes can break focus/overscan/perf. Change UI to fix documented glitches, not for taste.

## Language

Docs here are in English; conversation with the user can be Italian. User-visible strings go through i18n (`res/values/strings.xml`) — never hard-code them.
