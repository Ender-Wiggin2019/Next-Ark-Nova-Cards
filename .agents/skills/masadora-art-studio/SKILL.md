---
name: masadora-art-studio
description: Art direction, prompt authoring, pilot testing, bitmap generation (with Full-Art bleed support enabled by default), derivative WebP export, and automated QA verification for Masadora card-pack covers, full-art & window card illustrations, card backs, and opening tabletop scenes. Defaults to using the installed `imagegen` skill; if unavailable, explicitly asks the user before choosing an alternative.
---

# Masadora Art Studio — Cohesive Card & Pack Art Pipeline

Use this skill whenever generating or refreshing visual assets for a Masadora card-pack series.

## 1. Image Generation Tool Policy (Mandatory)

Follow this exact resolution order for all raster image generation:

1. **Default — `imagegen` skill**:
   - Check whether the `imagegen` skill is available in the current agent runtime.
   - When available, invoke the `imagegen` skill following its own rules (prefer built-in `image_gen` tool; explicitly request transparent background with preserved alpha for booster pack covers; move/copy selected outputs into the project workspace asset folder and never leave project-referenced assets inside temporary/system output directories).
2. **Fallback — Ask the User**:
   - If the `imagegen` skill is **not** installed or cannot be invoked in the current environment, **STOP and ask the user** how they want to generate images (for example: another installed image generation subagent/tool, an API/CLI they prefer, user-provided illustrations, or temporary SVG/placeholder art so the interactive Masadora integration can be tested first).
   - Never silently switch to an unauthorized third-party script or fabricate non-existent image URLs.

## 2. Generation Options (Full-Art Enabled by Default)

| Option | Default | Behavior |
| --- | --- | --- |
| **`fullArt`** | **`true` (ON)** | Generate **edge-to-edge vertical Full-Art bleed illustrations** matching the full host card aspect ratio (e.g., `375 × 522`, `560 × 780`, `2048 × 2947`). Compose the hero subject in the upper-middle focal band (roughly 18%–62% height) with calmer atmospheric shadow/vignette along the top bar and bottom rules region so overlaid game typography & icons stay razor-sharp inside `<FullArtCardFrame>`. |
| **`windowArt`** | `"auto"` | When `fullArt: true` (default), either reuse the vertical full-art with `object-position: 50% 24%` for standard window finishes OR generate dedicated horizontal window crops (`4:3` / `5:4`) when the host card's art window requires distinct framing. When the user explicitly sets `fullArt: false` ("不需要全幅" / "只做插画框替换"), generate **only** window-aspect art and skip full-bleed framing. |
| **`packCover`** | **`true` (ON)** | Generate a front-facing **transparent-alpha** metallic foil booster pouch (`2:3`, e.g., `640 × 960`) with the top 17% crimp strip clear of critical faces for `<TearablePack>`. |
| **`cardBack`** | **`true` (ON)** | Generate a cohesive collector card back matching the host card aspect ratio (zero finish spoilers on the back!). |

> **Rule of thumb**: Unless the user explicitly opts out of Full-Art, **always enable `fullArt: true`** and verify full-bleed text legibility in the pilot gate before batching the rest of the series.

## 3. Plan Every Card Before Generating a Single Pixel

Read the host game's card catalog and produce a concise **1-line Art Brief** for every card in the series:

```text
<Card ID> <Card Name> | Mechanics -> Scene / Event -> Thumbnail Must-Read Silhouette -> UI Safe Zones
```

Rules for strong collectible card art:
- **Pure artwork only**: Never bake card frames, cost numbers, game icons, or rules text into the generated illustration — the host card component renders typography and icons crisply on top.
- **Readable at thumbnail size**: Avoid cluttered micro-details that turn to mud at 160px wide. Anchor each illustration with 1 clear focal subject, clean lighting hierarchy, and decisive color contrast.
- **Respect host UI safe zones**: Check where the host card places top-left costs, top-right tags, title bar, and bottom rules box. Keep those regions calm (soft sky, water, dark vignette, or clean studio gradient) so icons and text stay effortlessly legible.

## 4. Asset Types & Aspect Specifications

Consult [references/art-specs.md](references/art-specs.md) for concrete dimensions. Every complete series typically includes:

1. **Full-Art Bleed Illustration (Default ON — `fullArt: true`)** (vertical card aspect matching host card, e.g., `375 × 522`, `560 × 780`, or `2048 × 2947`):
   - Extends edge-to-edge behind `<FullArtCardFrame>` and translucent host rules panels.
   - Anchor the hero silhouette in the upper-middle focal zone (`y: 18%–62%`) so it reads brilliantly BOTH as a full-bleed card AND when framed inside an upper art window (`object-position: 50% 24%`).
   - Keep the bottom ~30% atmospheric and darker/calmer so white/cream overlay text and icons pass contrast without ugly opaque boxes.
2. **Normal / Window Alt Art (optional dedicated crop or when `fullArt: false`)** (horizontal/window composition matching the host card's art box, e.g., `4:3` or `450 × 324`):
   - Compose specifically for the window if center-cropping the vertical full-art would clip key visual clues, or when the user disabled `fullArt`.
3. **Transparent Booster Pack Cover** (vertical `2:3`, e.g., `560 × 840` or `640 × 960`, **transparent PNG/WebP with alpha**):
   - Front-facing metallic foil pouch with crimped top/bottom seals, subtle foil folds, a hero motif pulled from the series, and bold title legible even at `48px` rail thumbnail width.
   - Keep the top ~17% crimp strip clear of critical hero faces because `<TearablePack>` tears horizontally across that seam!
4. **Card Back & Tabletop Backdrop**:
   - Card back matching host aspect ratio;
   - Opening table backdrop in desktop (`16:9`) and optionally mobile (`9:16`) framing.

## 5. Pilot-First Gate (Never Batch Blindly)

1. Generate **1 booster pack cover** and **2–3 cards with the tightest UI overlays** first.
2. Place them directly into the host project's real card component (`<BaseAnimalCard>`, `<CardRender>`, `<CardFace>`, etc.) inside `<FullArtCardFrame>` + `<CardEffectSurface effect="rainbow">` and inspect side-by-side at both desktop and mobile sizes.
3. Confirm:
   - Pack cover has true alpha transparency and clean silhouette for `--msd-pack-mask`;
   - Rules text, costs, and icons read clearly over **Full-Art** backgrounds (tune `scrim="dual" | "bottom" | "dark" | "light"` or `--msd-fullart-scrim-*` tokens if needed);
   - Visual style feels cohesive across cards.
4. Only after the pilot looks sharp, generate the remaining cards in the series.

## 6. Export Derivatives & Automated QA

Keep high-res masters outside `public/` (or in `art-masters/`), then run Masadora's CLI to generate Retina-crisp WebP derivatives and validate integrity:

```sh
npx masadora art export ./art-masters/<pack-id> --out ./public/art/masadora/<pack-id> --thumb 480 --display 896
npx masadora art verify ./public/art/masadora/<pack-id>/display --min-width 480
npx masadora art verify ./public/art/masadora/<pack-id> --alpha pack.webp
```

Verify that:
- Every card ID in `masadora.config.ts` resolves to an existing, decodable WebP;
- `pack.webp` passes `--alpha pack.webp` (VP8X/VP8L alpha bit set);
- Zero duplicate SHA-256 hashes exist across distinct cards;
- Total pack asset weight fits the host app's performance budget.
