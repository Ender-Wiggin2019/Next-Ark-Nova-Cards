import {
  type CardBase,
  createEffectProfile,
  defineMasadoraConfig,
  EFFECT_PRESETS,
  type EffectProfile,
} from '@masadora/core';
import { AnimalsData } from '@/data/Animals';

export interface ArkNovaCollectibleCard extends CardBase {
  readonly id: string;
  readonly name: string;
  readonly latinName?: string;
  readonly appeal?: number;
  readonly conservationPoint?: number;
}

export const SOVEREIGN_SANCTUARY_PACK_ID = 'sovereign-sanctuary';

export const SOVEREIGN_SANCTUARY_CARD_IDS = [
  '401', // CHEETAH
  '402', // LION
  '406', // SIBERIAN TIGER
  '426', // AFRICAN BUSH ELEPHANT
  '341', // CAPYBARA
] as const;

export type TArkNovaFinish = 'print' | 'foil' | 'full-art';

export const ARK_NOVA_FINISH_EFFECTS: Readonly<
  Record<TArkNovaFinish, EffectProfile>
> = {
  print: createEffectProfile(EFFECT_PRESETS.prism, {
    id: 'print',
    label: '博物典藏版',
    enLabel: 'ARCHIVE PRINT EDITION',
    autoShimmer: false,
    chargeMs: 620,
    flipMs: 740,
    soundTier: 1,
    spotlight: false,
    splash: null,
  }),
  foil: createEffectProfile(EFFECT_PRESETS.holo, {
    id: 'foil',
    label: '金箔全息异画',
    enLabel: 'BOTANICAL HOLO FOIL',
    accent: '#f0b84c',
    secondary: '#7ad8ff',
    glow: 'rgba(240, 184, 76, 0.72)',
    burstColors: ['#fff5cc', '#f3c552', '#7ad8ff', '#ffffff'],
    chargeMs: 1120,
    flipMs: 960,
    soundTier: 2,
    spotlight: true,
    splash: null,
  }),
  'full-art': createEffectProfile(EFFECT_PRESETS.rainbow, {
    id: 'full-art',
    label: '极光全幅异画',
    enLabel: 'HYPER-PRISMATIC FULL ART',
    splash: {
      code: 'FULL ART',
      title: '荒 野 极 光 降 临',
      sub: 'SOVEREIGN FULL ART',
    },
  }),
};

export const ARK_NOVA_ALT_LORE: Readonly<
  Record<string, { readonly zh: string; readonly en: string }>
> = {
  '401': {
    zh: '晨光掠过塞伦盖蒂的金草，猎豹在三秒内化作一道风与尘的弧线——那是草原上最轻盈的冲刺。',
    en: 'Across sunlit Serengeti grass, the cheetah becomes a streak of amber wind — the savanna’s purest burst of speed.',
  },
  '402': {
    zh: '暮色浸染砂岩高地，鬃毛在余晖中燃起金焰。它的低吼宣告着整片草原的秩序。',
    en: 'Crowned in amber twilight atop a sandstone kopje, the lion watches over the savanna with unshaken sovereignty.',
  },
  '406': {
    zh: '寒雾漫过雪松林海，东北虎无声踏雪而来。一抹赤金纹路点亮了寂静的北国黎明。',
    en: 'Stepping silently through frost-draped cedar taiga, the Siberian tiger ignites the winter dawn.',
  },
  '426': {
    zh: '金色沙尘在暮色水潭旁升腾，巨象缓步前行，长牙映出整片非洲大陆最厚重的记忆。',
    en: 'Silhouette framed in golden dust by a twilight watering hole, the great tusker carries the living memory of the plains.',
  },
  '433': {
    zh: '晨雾缭绕翠竹幽谷，大熊猫安坐苔石之间，一缕金光穿过竹海落在它悠然的掌心。',
    en: 'In misty emerald bamboo highlands, warm morning sunbeams gather gently around the tranquil giant panda.',
  },
  '341': {
    zh: '热泉雾气氤氲，莲叶与金柚浮水，水豚闭目小憩，连金色蝴蝶也愿停在身旁。',
    en: 'In a warm lotus spring perfumed with yuzu, the unbothered capybara invites even golden butterflies to linger.',
  },
};

const collectibleCatalog: ArkNovaCollectibleCard[] = AnimalsData.filter((a) =>
  (SOVEREIGN_SANCTUARY_CARD_IDS as readonly string[]).includes(a.id),
).map((animal) => ({
  id: animal.id,
  name: animal.name,
  latinName: animal.latinName,
  appeal: animal.appeal,
  conservationPoint: animal.conservationPoint,
}));

export const ARK_NOVA_PACK_COVER_URL =
  '/art/masadora/sovereign-sanctuary/pack.webp';
export const ARK_NOVA_CARD_BACK_URL =
  '/art/masadora/sovereign-sanctuary/card-back.webp';

export function getArkNovaAltArtUrl(
  cardId: string,
  tier: 'display' | 'thumbs' = 'display',
): string {
  return `/art/masadora/${SOVEREIGN_SANCTUARY_PACK_ID}/${tier}/${encodeURIComponent(cardId)}-full.webp`;
}

export function resolveArkNovaEffect(finish: string): EffectProfile {
  if (finish === 'full-art') return ARK_NOVA_FINISH_EFFECTS['full-art'];
  if (finish === 'foil') return ARK_NOVA_FINISH_EFFECTS.foil;
  return ARK_NOVA_FINISH_EFFECTS.print;
}

export const ARK_NOVA_MASADORA_CONFIG =
  defineMasadoraConfig<ArkNovaCollectibleCard>({
    appId: 'next-ark-nova-cards',
    appName: 'Ark Nova · 荒野博物志',
    currencyName: '保育券',
    initialBalance: 30,
    catalog: collectibleCatalog,
    packs: [
      {
        id: SOVEREIGN_SANCTUARY_PACK_ID,
        name: '荒野博物志 · 第一弹',
        subtitle: 'Sovereign Sanctuary · Series 1',
        description:
          '精选 5 张方舟动物园明星动物卡，内置博物典藏、金箔全息与极光全幅三种工艺。纯浏览器本地收藏，不重复抽取，支持一键装备至全站图鉴。',
        cost: 10,
        cardsPerPack: 1,
        coverUrl: ARK_NOVA_PACK_COVER_URL,
        palette: ['#f3c864', '#52b788', '#3be8ff', '#ffffff'],
        cardIds: SOVEREIGN_SANCTUARY_CARD_IDS,
        finishes: [
          {
            id: 'print',
            weight: 60,
            label: '博物典藏版',
            isAltArt: false,
          },
          {
            id: 'foil',
            weight: 28,
            label: '金箔全息异画',
            isAltArt: false,
          },
          {
            id: 'full-art',
            weight: 12,
            label: '极光全幅异画',
            isAltArt: true,
          },
        ],
        drawPolicy: 'pool-without-replacement',
      },
    ],
    effects: ARK_NOVA_FINISH_EFFECTS,
    resolveEffect: (_card, finish) => resolveArkNovaEffect(finish),
    resolveCardArtUrl: (cardId, _finish, tier) =>
      getArkNovaAltArtUrl(cardId, tier === 'thumb' ? 'thumbs' : 'display'),
  });
