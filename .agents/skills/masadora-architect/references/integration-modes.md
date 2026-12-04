# Masadora Integration Modes Reference

Choose the lightest mode that fits the host project:

| Mode | Packages | Storage / Server | Best For |
| --- | --- | --- | --- |
| **Mode 1: Effects SDK Only** | `@masadora/engine`, `@masadora/react` | Host keeps existing API/state | Replacing duplicated WebGL foil, tearable pack, and binder UI in mature apps (e.g. SETI v2) |
| **Mode 2: Pure-Browser Client** | `@masadora/core`, `@masadora/engine`, `@masadora/react`, `@masadora/storage` | `createLocalSlot()` (IndexedDB + Web Locks + BroadcastChannel) | Static sites, Vercel/CF Pages, zero-backend alt-art launches (e.g. Ark Nova Pilot) |
| **Mode 3: Embedded + Host Backend** | `@masadora/react`, `@masadora/storage` (`createHttpSlot` / `createCustomSlot`) + optional `@masadora/server` | Host Postgres/Prisma/Drizzle/NestJS/Next API | Existing user accounts & currencies with cloud-synced inventory |
| **Mode 4: Standalone Fullstack** | All packages + `templates/standalone-fullstack` | `ModeSwitchManager` switching between `IndexedDB` and `Node SQLite` / `Cloudflare D1` | New standalone gacha web apps (e.g. Greed Island) |

## Next.js Pages / App Router Notes

- Always import `@masadora/react/styles.css` in `_app.tsx` (Pages Router) or `layout.tsx` (App Router).
- `createLocalSlot()` safely falls back to in-memory during SSR and activates IndexedDB in the browser on client hydration. Instantiate it lazily inside `useMemo` or a client singleton guarded by `typeof window !== "undefined"`.
- For fixed-size CSS card systems (like Ark Nova `375 × 522` with `--arkNovaZooCardScale`), pass `baseWidth={375} baseHeight={522} scaleCssVar="--arkNovaZooCardScale"` to `<AutoFitCardFrame>` or `withCardEffects()`.
