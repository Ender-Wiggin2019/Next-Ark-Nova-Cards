---
name: masadora-architect
description: End-to-end creative director, architect, and builder for adding collectible card-pack gacha, tearable pack opening, 3D WebGL holographic foil effects, collector binders, and equippable alt-art systems to any card-based game project (or scaffolding a standalone card-pack site from card data) using Masadora. Trigger whenever a user asks to build a card-pack / gacha / alt-art collectible feature for a game or dataset.
---

# Masadora Architect — From One Sentence to a Playable Card-Pack Experience

When a user says *"build a card-pack / alt-art gacha system for this project (or based on this card data)"*, own the **entire journey** — creative direction, architecture, non-intrusive UI integration, art production handoff, and real browser verification.

## Phase 1: Reconnaissance & Card Data Discovery

Before proposing or writing code, inspect the target workspace:

1. **Locate card data**: Search for catalog JSON/TS/CSV files (e.g. `cards.json`, `Animals.ts`, `cardArtPacks.ts`). Record total card count, ID format, rarity/category fields, and localization setup (`i18next`, JSON locales, or single-language).
2. **Inspect existing card components**:
   - Check how the host renders a card (responsive aspect ratio vs. fixed pixel dimensions like `375 × 522` with `--arkNovaZooCardScale` or `150px` with `--card-scale`).
   - Check whether the card already supports custom artwork (`image`, `directUseImage`, artwork window vs. full-bleed mode).
   - Never rewrite the host's core gameplay card layout from scratch when it can be wrapped with `<CardEffectSurface>` / `withCardEffects()` + `<AutoFitCardFrame>`.
3. **Check runtime & stack**:
   - React version (`18.x` or `19.x`), bundler/framework (Next.js Pages/App Router, Vite, Astro), CSS setup (Tailwind, CSS Modules, plain CSS), and whether a backend exists.

## Phase 2: Creative Direction & Worldbuilding Proposal

Do **not** dump generic placeholder UI. Bring creative craft inspired by the host game's universe:

1. **Atelier Identity**: Invent a cohesive theme matching the host game (e.g., *Field Conservation Archive & Brass Botanical Journal* for a zoo board game; *Obsidian Astrolabe Atelier* for sci-fi; *Enchanted Night Card Shop* for fantasy). Define color palette, tabletop mood, and typography accent.
2. **Curated Series & Packs**:
   - For a new integration on a large catalog (100+ cards), propose a sharp, memorable **Series 1** pack (8–16 iconic cards) or 2–4 thematic packs (e.g., Core / Rare / Spell / Biome) rather than trying to illustrate 500 cards at once.
   - Give each pack a memorable title, subtitle, pack accent color, and clear collector identity.
3. **Craftsmanship, Full-Art & Finish Tiers**:
   - **Full-Art is ON by default**: Use `createStandardFinishes({ fullArt: true })` (the default!) so every pack includes a showstopping **Hyper-Prismatic Full-Art (`full-art` / `rainbow`)** tier alongside base/foil tiers — unless the user explicitly asks for window-only art (`fullArt: false`).
   - Map domain finishes/rarities to Masadora's WebGL shader presets (`matte`, `satin`, `holo`, `cosmos`, `mythic`, `prism`, `rainbow`) via `createEffectProfile()`.
   - Decide draw policy (`pool-without-replacement` for collectible alt-art unlocking with serial numbers, or `weighted-with-replacement` + `altChance` / `pity` for classic pack-ripping).
4. **Rewarding Progression Loop**:
   - **Pure-browser mode**: Always include an immediate joy loop — e.g., **Welcome Gift Pack(s)** (`starterFreePacks`) + **Daily Supply Claim** (`dailySupply`) + **JSON Backup Export/Import** so players can rip packs immediately on visit 1 without hitting a dead wallet.
   - **Fullstack / Embedded mode**: Integrate with host currency, free gift campaigns, or timed claims.
5. **Optional Lore / Collector Notes**: Suggest 1–2 evocative sentences of original flavor lore per alt-art card shown after reveal and inside the collector binder.

Present a concise, crisp creative + technical plan (or proceed directly if the user asked you to execute autonomously).

## Phase 3: Architecture & Non-Intrusive Wiring

Read [references/integration-modes.md](references/integration-modes.md) to pick the right mode:
- **Mode 1 (Effects SDK only)**: `@masadora/engine` + `@masadora/react` (for games with existing gacha backends).
- **Mode 2 (Pure-Browser Client — default for fast embedded alt-art & static sites)**: `@masadora/core` + `@masadora/engine` + `@masadora/react` + `@masadora/storage` (`createLocalSlot` with IndexedDB).
- **Mode 3 (Embedded + Host Backend)**: `@masadora/react` + `@masadora/storage` (`createHttpSlot` or `createCustomSlot`) + optionally `@masadora/server` + `@masadora/server-adapters`.
- **Mode 4 (Standalone Fullstack)**: Scaffold via `masadora init --template standalone-fullstack` with `ModeSwitchManager` (`local` <-> `server`).

### Implementation Checklist
1. Import `@masadora/react/styles.css` once at app root (it lives inside `@layer masadora` with `--msd-*` tokens and won't break Tailwind or host CSS).
2. Create a strongly-typed `masadora.config.ts` using `defineMasadoraConfig()`.
3. Wrap the host card component cleanly (with **Full-Art support ON by default**):
   - Use `<AutoFitCardFrame baseWidth={...} baseHeight={...} scaleCssVar="...">` for fixed-pixel host cards.
   - Use `<FullArtCardFrame enabled={isFullArtFinish(finish)} artUrl={artUrl} scrim="dual">` (or `withCardEffects(..., { resolveFullArt })`) to provide edge-to-edge full-bleed art + legibility scrims, and add 2–3 lines of host CSS scoped under `[data-masadora-full-art="true"]` so the host card's opaque inner boxes turn translucent and typography turns high-contrast white/cream.
   - Wrap with `<CardEffectSurface effect={...} lite={isGridThumbnail}>` or `withCardEffects()`.
   - Always pass `lite={true}` in dense binder/catalog grids so WebGL only activates on hover, detail inspection, or pack reveal.
4. Wire `<MasadoraProvider config={...} slot={...}>` at app root (SSR-safe!).
   - In **Next.js**, lazy-load the interactive pack-opening shop page with `dynamic(..., { ssr: false })` if needed, while keeping `<MasadoraProvider>` SSR-safe at `_app.tsx` / `layout.tsx` so `useEquippedEdition(cardId)` works across the entire site.
5. Build the pack shop & binder page:
   - Pack rail / selector with `<PackShowcase3D>` + live odds readout from `summarizePackOdds()`.
   - Fullscreen `<PackOpeningStage>` passing `preloadUrls` for every card art in the opening so images `decode()` during pack charging (zero reveal flicker!).
   - `<CollectorBinder spoilerFree>` with equip/unequip button, detail inspector with 3D flip, and backup export/import (in pure-browser mode).
6. **Back-propagate equipped alt art**: In the host site's existing card components, call `useEquippedEdition(card.id)` so equipped alt art + WebGL foil automatically appear in the main catalog/game views!

## Phase 4: Art Production Handoff

Invoke the sibling **`masadora-art-studio`** skill to plan, pilot-test, generate (defaulting to the `imagegen` skill; asking the user if unavailable), export (`masadora art export`), and verify (`masadora art verify`) all pack covers, card illustrations, card backs, and tabletop backdrops.

## Phase 5: End-to-End Verification

Before finishing, verify every layer:
1. Run `masadora art verify <artDir>` (all WebP headers valid, pack cover has alpha transparency, zero duplicate hashes).
2. Run host `typecheck`, `test`, and production `build` (confirming zero SSR hydration errors in Next.js or bundle regressions in Vite).
3. Verify in a real browser at both **desktop (1440px)** and **mobile (390px)** viewports:
   - Shop displays 3D foil pack + live odds + welcome/daily supply;
   - Tearing pack triggers smooth charging -> burst -> card flip with zero image flash;
   - Unowned cards stay spoiler-free in the binder;
   - Equipping an alt art immediately updates the card on the host site's main card view.
