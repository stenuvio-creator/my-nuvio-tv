# .agents — agent reference for Nuvio TV Smart

Working notes for AI coding agents (and humans) on this codebase. The operating rules live one level up in [`../AGENT.md`](../AGENT.md); this folder is the deep reference.

## Read in this order

| When you need                                      | Read                                         |
| -------------------------------------------------- | -------------------------------------------- |
| The big picture: boot, layers, wiring              | [architecture.md](architecture.md)           |
| To find code                                       | [codebase-map.md](codebase-map.md)           |
| Product vocabulary (addons, streams, debrid, ...)  | [domain-glossary.md](domain-glossary.md)     |
| How to write code here (style, commits, i18n, CSS) | [conventions.md](conventions.md)             |
| How behavior is verified                           | [testing.md](testing.md)                     |
| Build, package, ship                               | [build-and-release.md](build-and-release.md) |
| What breaks builds and TVs                         | [pitfalls.md](pitfalls.md)                   |
| End-to-end task recipes                            | [workflows.md](workflows.md)                 |

## Suggested paths through the docs

- **First session in this repo**: [architecture.md](architecture.md) -> [codebase-map.md](codebase-map.md) -> [pitfalls.md](pitfalls.md).
- **Fixing a bug**: [workflows.md](workflows.md) -> [testing.md](testing.md).
- **Changing UI/CSS**: [conventions.md](conventions.md) -> [pitfalls.md](pitfalls.md).
- **Packaging / TV testing**: [build-and-release.md](build-and-release.md).

Docs are in English. Keep them factual and update them when the code moves — stale paths are worse than missing docs.

Last updated: 2026-12-24.
