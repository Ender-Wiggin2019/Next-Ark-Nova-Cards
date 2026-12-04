# Masadora Art Asset Specifications

## Recommended File Layout (`public/art/masadora/<pack-id>/`)

```text
public/art/masadora/
├── shared/
│   ├── table-desktop.webp   # 1600×900 (16:9 opening stage backdrop)
│   ├── table-mobile.webp    # 900×1600 (9:16 mobile opening backdrop)
│   └── card-back.webp       # Host card aspect ratio (e.g. 640×890)
└── <pack-id>/
    ├── pack.webp            # 640×960 transparent alpha WebP (crimped foil pouch)
    ├── display/
    │   ├── <cardId>-normal.webp  # ~896px wide (used during opening & detail inspect)
    │   └── <cardId>-full.webp    # ~896px wide full-bleed vertical art
    └── thumbs/
        ├── <cardId>-normal.webp  # ~480px wide (used in binder pockets & grids)
        └── <cardId>-full.webp    # ~480px wide
```

## Common Host Card Aspect Ratios

| Game / Archetype | Base Dimensions | Aspect Ratio | Normal Art Window | Full-Art Ratio |
| --- | --- | --- | --- | --- |
| **Greed Island** | `2048 × 2947` | `0.695` | `4:3` | `2048 / 2947` |
| **SETI** | `150 × 210` (scaled) | `0.714` | `450 × 324` (`1.39`) | `560 × 780` (`0.718`) |
| **Ark Nova** | `375 × 522` (scaled) | `0.718` | `373 × 298` (`~5:4`) | `375 × 522` (`0.718`) |
| **Standard Poker / TCG** | `744 × 1039` | `0.716` | `4:3` | `63 / 88` |

## Full-Art Composition Safe Zones (`fullArt: true`, Default)

```text
+----------------------------------+  0%
| [Cost]    Calm Top Band    [Tag] |  0%–18%  (keep soft sky/shadow behind corner badges)
|                                  |
|       HERO FOCAL SILHOUETTE      |  18%–62% (main subject, eyes/face, peak contrast)
|                                  |
|  - - - - Title / Ribbon - - - -  |  56%–68% (moderate contrast)
|                                  |
|     Calm Darker Atmosphere /     |  68%–100% (protected by <FullArtCardFrame scrim="dual">)
|     Foreground Shadow Vignette   |           so rules text & bonuses remain crisp
+----------------------------------+ 100%
```

When `fullArt: true` (the default), composing the hero inside the 18%–62% vertical window allows the **same master illustration** to serve both:
- **Full-Art Rainbow editions** (`<FullArtCardFrame enabled artUrl={...} />`), and
- **Standard Window / Foil editions** (`object-position: 50% 24%`) without awkward head clipping — while still letting you supply a separate `<cardId>-normal.webp` crop whenever a card benefits from a distinct horizontal composition.

## Booster Pack Tear Seam Safe Zone

`<TearablePack>` splits the pack horizontally at **17% from the top** (`clip-path: inset(17% 0 0 0)` vs `inset(0 0 83% 0)`).
Place only the crimped foil header seal and subtle decorative trim in the top 17%; place the series title and focal artwork below 20% height so tearing feels physical and never slices a character's face in half.
