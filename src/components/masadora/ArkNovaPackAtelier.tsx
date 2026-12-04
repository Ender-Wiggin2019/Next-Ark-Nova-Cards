import {
  type DrawnEdition,
  type OpeningRecord,
  summarizePackOdds,
} from '@masadora/core';
import { defaultPreloader } from '@masadora/engine';
import {
  AutoFitCardFrame,
  CardEffectSurface,
  CollectorBinder,
  PackOpeningStage,
  PackShowcase3D,
  useMasadora,
} from '@masadora/react';
import {
  Check,
  Download,
  Gift,
  RotateCw,
  Sparkles,
  Ticket,
  Upload,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslation } from 'next-i18next';
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { BaseAnimalCard } from '@/components/cards/animal_cards/BaseAnimalCard';
import { Button } from '@/components/ui/button';
import { AnimalsData } from '@/data/Animals';
import {
  ARK_NOVA_ALT_LORE,
  ARK_NOVA_CARD_BACK_URL,
  ARK_NOVA_PACK_COVER_URL,
  type ArkNovaCollectibleCard,
  getArkNovaAltArtUrl,
  resolveArkNovaEffect,
  SOVEREIGN_SANCTUARY_CARD_IDS,
  SOVEREIGN_SANCTUARY_PACK_ID,
  type TArkNovaFinish,
} from '@/lib/masadora/config';
import type { AnimalCard } from '@/types/AnimalCard';

const FINISH_ORDER: readonly TArkNovaFinish[] = ['print', 'foil', 'full-art'];

function ArkNovaCardBack({ hint }: { hint?: string }) {
  return (
    <div className='relative flex h-full w-full flex-col items-center justify-end overflow-hidden bg-[#0e1b16]'>
      <img
        src={ARK_NOVA_CARD_BACK_URL}
        alt='Ark Nova Collector Card Back'
        className='absolute inset-0 h-full w-full object-cover'
        draggable={false}
      />
      {hint ? (
        <span className='relative z-10 mb-5 rounded-full border border-amber-300/50 bg-black/65 px-3 py-1 text-xs font-semibold tracking-wider text-amber-200 backdrop-blur-sm'>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

export default function ArkNovaPackAtelier() {
  const { t, i18n } = useTranslation('common');
  const isZh = i18n.language.startsWith('zh');
  const {
    config,
    collection,
    dailySupply,
    busy,
    ready,
    openPack,
    equip,
    claimDailySupply,
    exportBackup,
    importBackup,
  } = useMasadora<ArkNovaCollectibleCard>();

  const [activeOpening, setActiveOpening] = useState<OpeningRecord | null>(
    null,
  );
  const [inspectTarget, setInspectTarget] = useState<{
    cardId: string;
    finish: TArkNovaFinish;
  } | null>(null);
  const [inspectFlipped, setInspectFlipped] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupText, setBackupText] = useState('');

  const pack = config.packs[0];
  const animalById = useMemo(() => {
    const map = new Map<string, AnimalCard>();
    for (const animal of AnimalsData) {
      map.set(animal.id, animal);
    }
    return map;
  }, []);

  // L0 upfront asset prewarming so pack tearing & card flip stay 0ms jank
  useEffect(() => {
    defaultPreloader.warmMany(
      [ARK_NOVA_PACK_COVER_URL, ARK_NOVA_CARD_BACK_URL],
      'high',
    );
    defaultPreloader.warmMany(
      SOVEREIGN_SANCTUARY_CARD_IDS.map((id) =>
        getArkNovaAltArtUrl(id, 'thumbs'),
      ),
      'low',
    );
  }, []);

  const freePacks =
    collection.freePackBalances[SOVEREIGN_SANCTUARY_PACK_ID] ?? 0;
  const odds = useMemo(
    () =>
      pack ? summarizePackOdds(config.catalog, pack, collection.owned) : [],
    [collection.owned, config.catalog, pack],
  );
  const totalEditions =
    SOVEREIGN_SANCTUARY_CARD_IDS.length * FINISH_ORDER.length;
  const ownedEditionsCount = collection.owned.filter(
    (item) => item.copies > 0 && item.packId === SOVEREIGN_SANCTUARY_PACK_ID,
  ).length;
  const packComplete = odds.length === 0;
  const canOpen =
    ready &&
    !busy &&
    !packComplete &&
    (freePacks > 0 || (pack ? collection.balance >= pack.cost : false));

  const handleOpenPack = async () => {
    if (!pack || !canOpen) return;
    try {
      const res = await openPack({
        packId: pack.id,
        source: freePacks > 0 ? 'gift' : 'currency',
      });
      setActiveOpening(res.opening);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : isZh
            ? '开启卡包失败'
            : 'Failed to open pack',
      );
    }
  };

  const handleClaimDaily = async () => {
    try {
      await claimDailySupply(SOVEREIGN_SANCTUARY_PACK_ID);
      toast.success(
        isZh
          ? '已领取今日补给：2 包荒野博物志 + 20 保育券！'
          : 'Claimed daily supply: 2 free packs + 20 tokens!',
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to claim daily supply',
      );
    }
  };

  const handleEquip = async (cardId: string, finish: TArkNovaFinish | null) => {
    try {
      await equip({
        cardId,
        finish,
        packId: finish ? SOVEREIGN_SANCTUARY_PACK_ID : undefined,
      });
      toast.success(
        finish
          ? isZh
            ? '已装备异画！首页卡牌库与详情页已实时生效。'
            : 'Alt-art equipped! Live across the card database & detail pages.'
          : isZh
            ? '已切回原版卡面。'
            : 'Reverted to standard artwork.',
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Equip failed');
    }
  };

  const handleExportBackup = async () => {
    const json = await exportBackup();
    setBackupText(json);
    setBackupOpen(true);
    try {
      await navigator.clipboard?.writeText(json);
      toast.success(
        isZh ? '本地存档 JSON 已复制到剪贴板' : 'Local save JSON copied!',
      );
    } catch {
      /* modal still displays text */
    }
  };

  const handleImportBackup = async () => {
    try {
      await importBackup(backupText);
      setBackupOpen(false);
      toast.success(isZh ? '已恢复本地异画收藏存档！' : 'Local save restored!');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Invalid backup JSON',
      );
    }
  };

  const openingPreloadUrls = useMemo(() => {
    if (!activeOpening) return [];
    return [
      ARK_NOVA_CARD_BACK_URL,
      ...activeOpening.cards.map((c) =>
        getArkNovaAltArtUrl(c.cardId, 'display'),
      ),
    ];
  }, [activeOpening]);

  const binderItems = useMemo(() => {
    return SOVEREIGN_SANCTUARY_CARD_IDS.map((cardId) => {
      const ownedForCard = collection.owned.filter(
        (o) =>
          o.cardId === cardId &&
          o.copies > 0 &&
          o.packId === SOVEREIGN_SANCTUARY_PACK_ID,
      );
      const bestFinish: TArkNovaFinish = ownedForCard.some(
        (o) => o.finish === 'full-art',
      )
        ? 'full-art'
        : ownedForCard.some((o) => o.finish === 'foil')
          ? 'foil'
          : 'print';
      const equipped = collection.equipped[cardId];
      const activeFinish = (equipped?.finish as TArkNovaFinish) ?? bestFinish;
      return {
        id: cardId,
        badge: `#${cardId}`,
        owned: ownedForCard.length > 0,
        ownedFinishes: ownedForCard.map((o) => o.finish as TArkNovaFinish),
        activeFinish,
        isEquipped: Boolean(equipped),
        previewUrl: getArkNovaAltArtUrl(cardId, 'thumbs'),
      };
    });
  }, [collection.equipped, collection.owned]);

  const inspectAnimal = inspectTarget
    ? animalById.get(inspectTarget.cardId)
    : undefined;
  const inspectOwnedFinishes = inspectTarget
    ? collection.owned
        .filter(
          (o) =>
            o.cardId === inspectTarget.cardId &&
            o.copies > 0 &&
            o.packId === SOVEREIGN_SANCTUARY_PACK_ID,
        )
        .map((o) => o.finish as TArkNovaFinish)
    : [];
  const inspectEquipped = inspectTarget
    ? collection.equipped[inspectTarget.cardId]?.finish === inspectTarget.finish
    : false;

  if (!pack) return null;

  return (
    <div className='mx-auto flex w-full max-w-6xl flex-col gap-8 pb-16'>
      {/* Atelier Header & Pure-Browser Wallet Bar */}
      <section className='relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-br from-[#0f221b] via-[#132922] to-[#0a1411] p-6 text-amber-50 shadow-2xl md:p-8'>
        <div className='flex flex-col justify-between gap-6 md:flex-row md:items-center'>
          <div className='space-y-2'>
            <div className='inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-amber-300'>
              <Sparkles className='h-3.5 w-3.5' />
              <span>
                {isZh
                  ? 'Powered by Masadora · 纯浏览器异画工坊'
                  : 'Powered by Masadora · Browser Alt-Art Atelier'}
              </span>
            </div>
            <h1 className='text-2xl font-bold tracking-tight text-amber-50 md:text-3xl'>
              {isZh
                ? '荒野博物志 · 异画卡包'
                : 'Sovereign Sanctuary · Alt-Art Packs'}
            </h1>
            <p className='max-w-2xl text-sm text-emerald-100/80'>
              {isZh
                ? '拆开限定博物志卡包，解锁方舟动物园明星动物的典藏、金箔与极光全幅异画。所有藏品保存在本机 IndexedDB，可一键装备并在全站图鉴与单卡页实时呈现 WebGL 箔光。'
                : 'Tear open botanical collector packs to unlock Archive Print, Holo Foil, and Hyper-Prismatic Full-Art editions. Stored locally in IndexedDB — equip any unlocked edition across the entire Ark Nova database.'}
            </p>
          </div>

          <div className='flex flex-wrap items-center gap-3'>
            <div className='flex items-center gap-2 rounded-2xl border border-amber-300/30 bg-black/35 px-4 py-2.5'>
              <Gift className='h-4 w-4 text-emerald-300' />
              <div className='text-xs'>
                <div className='text-emerald-200/70'>
                  {isZh ? '免费卡包' : 'Free Packs'}
                </div>
                <div className='text-base font-bold text-emerald-200'>
                  {freePacks}
                </div>
              </div>
            </div>

            <div className='flex items-center gap-2 rounded-2xl border border-amber-300/30 bg-black/35 px-4 py-2.5'>
              <Ticket className='h-4 w-4 text-amber-300' />
              <div className='text-xs'>
                <div className='text-amber-200/70'>
                  {isZh ? '保育券' : 'Tokens'}
                </div>
                <div className='text-base font-bold text-amber-200'>
                  {collection.balance}
                </div>
              </div>
            </div>

            <Button
              type='button'
              variant='secondary'
              size='sm'
              disabled={!ready || busy || dailySupply?.claimed}
              onClick={handleClaimDaily}
              className='rounded-full border border-emerald-400/40 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
            >
              <Gift className='mr-1.5 h-4 w-4' />
              {dailySupply?.claimed
                ? isZh
                  ? '今日补给已领'
                  : 'Daily Claimed'
                : isZh
                  ? '领取每日补给 (+2包)'
                  : 'Daily Supply (+2 Packs)'}
            </Button>

            <Button
              type='button'
              variant='ghost'
              size='sm'
              onClick={handleExportBackup}
              className='rounded-full border border-white/15 text-amber-100/80 hover:bg-white/10 hover:text-white'
            >
              <Download className='mr-1.5 h-3.5 w-3.5' />
              {isZh ? '备份存档' : 'Backup'}
            </Button>
          </div>
        </div>
      </section>

      {/* Pack Shop Counter */}
      <section className='grid items-center gap-8 rounded-3xl border border-border bg-card/80 p-6 shadow-sm md:grid-cols-[280px_1fr] md:p-8'>
        <div className='flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b from-[#13261f] to-[#0b1512] p-6'>
          <PackShowcase3D
            coverUrl={ARK_NOVA_PACK_COVER_URL}
            alt={pack.name}
            accentColor='#f3c864'
            width={205}
            disabled={!canOpen}
            onClick={handleOpenPack}
            ariaLabel={
              isZh
                ? '点击购买并拆封荒野博物志卡包'
                : 'Open Sovereign Sanctuary pack'
            }
          />
        </div>

        <div className='flex flex-col gap-5'>
          <div>
            <div className='text-xs font-semibold uppercase tracking-widest text-amber-600 dark:text-amber-400'>
              {pack.subtitle}
            </div>
            <h2 className='mt-1 text-2xl font-bold text-foreground'>
              {isZh ? pack.name : 'Sovereign Sanctuary · Series 1'}
            </h2>
            <p className='mt-2 text-sm text-muted-foreground'>
              {isZh
                ? pack.description
                : '5 iconic Ark Nova animals in Archive Print, Holo Foil, and Hyper-Prismatic Full-Art editions. Zero duplicates until all 15 editions are collected.'}
            </p>
          </div>

          {/* Authoritative Live Odds from @masadora/core */}
          <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-3'>
            {odds.length > 0 ? (
              odds.map((bucket) => {
                const eff = resolveArkNovaEffect(bucket.id);
                return (
                  <div
                    key={bucket.id}
                    className='rounded-xl border border-border/80 bg-muted/40 px-3.5 py-2.5'
                  >
                    <div className='flex items-center justify-between text-xs font-semibold'>
                      <span style={{ color: eff.accent }}>{eff.label}</span>
                      <span>{(bucket.probability * 100).toFixed(1)}%</span>
                    </div>
                    <div className='mt-1 text-[11px] text-muted-foreground'>
                      {isZh
                        ? `剩余未拥有 ${bucket.remainingCount ?? 0} 张`
                        : `${bucket.remainingCount ?? 0} remaining`}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className='col-span-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm font-medium text-emerald-700 dark:text-emerald-300'>
                {isZh
                  ? `✦ 恭喜！本系列 ${totalEditions} 种异画版本已全部集齐！`
                  : `✦ Collection Complete! All ${totalEditions} editions unlocked!`}
              </div>
            )}
          </div>

          <div className='flex flex-wrap items-center gap-3'>
            <Button
              type='button'
              size='lg'
              disabled={!canOpen}
              onClick={handleOpenPack}
              className='rounded-full bg-gradient-to-r from-amber-500 to-amber-600 px-7 font-bold text-slate-950 shadow-lg hover:from-amber-400 hover:to-amber-500'
            >
              <Sparkles className='mr-2 h-4 w-4' />
              {packComplete
                ? isZh
                  ? '本系列已集齐'
                  : 'Series Complete'
                : freePacks > 0
                  ? isZh
                    ? `使用免费卡包拆封 (余 ${freePacks})`
                    : `Open Free Pack (${freePacks} left)`
                  : isZh
                    ? `拆封卡包 (${pack.cost} 保育券)`
                    : `Open Pack (${pack.cost} Tokens)`}
            </Button>

            <span className='text-xs text-muted-foreground'>
              {isZh
                ? `系列进度：${ownedEditionsCount} / ${totalEditions} 种版本`
                : `Progress: ${ownedEditionsCount} / ${totalEditions} editions`}
            </span>
          </div>
        </div>
      </section>

      {/* Hardcover Collector Binder */}
      <section className='space-y-4'>
        <div className='flex flex-wrap items-end justify-between gap-3'>
          <div>
            <h2 className='text-xl font-bold text-foreground'>
              {isZh ? '荒野异画集卡书' : 'Collector Alt-Art Binder'}
            </h2>
            <p className='text-sm text-muted-foreground'>
              {isZh
                ? '未解锁卡牌保持迷雾状态防止剧透；点击已收藏卡牌可 3D 鉴赏、翻转卡背并切换装备版本。'
                : 'Unowned animals remain hidden to prevent spoilers. Click any collected card for 3D WebGL inspection and equipping.'}
            </p>
          </div>
          <Link
            href='/'
            className='text-sm font-medium text-primary underline-offset-4 hover:underline'
          >
            {isZh
              ? '前往首页查看已装备效果 →'
              : 'View equipped cards on Home →'}
          </Link>
        </div>

        <CollectorBinder
          items={binderItems}
          perPage={3}
          aspectRatio='375 / 522'
          spoilerFree
          defaultView='book'
          labels={{
            bookView: isZh ? '集卡书' : 'Binder',
            gridView: isZh ? '画廊' : 'Gallery',
            unknownTitle: isZh ? '未发现物种' : 'Undiscovered',
            unknownSubtitle: isZh ? '拆包解锁异画' : 'Open pack to reveal',
          }}
          toolbarLeft={
            <span className='text-xs font-medium text-muted-foreground'>
              {isZh
                ? `已收录物种 ${binderItems.filter((i) => i.owned).length} / ${binderItems.length}`
                : `Species Unlocked ${binderItems.filter((i) => i.owned).length} / ${binderItems.length}`}
            </span>
          }
          onSelectItem={(item) => {
            setInspectFlipped(false);
            setInspectTarget({ cardId: item.id, finish: item.activeFinish });
          }}
          renderCard={(item, { lite }) => {
            const animal = animalById.get(item.id);
            if (!animal) return null;
            const effect = resolveArkNovaEffect(item.activeFinish);
            return (
              <div className='relative w-full'>
                <CardEffectSurface
                  effect={effect}
                  aspectRatio='375 / 522'
                  lite={lite}
                  tilt={!lite}
                >
                  <AutoFitCardFrame
                    baseWidth={375}
                    baseHeight={522}
                    scaleCssVar='--arkNovaZooCardScale'
                  >
                    <BaseAnimalCard
                      animal={animal}
                      altArt={{
                        url: getArkNovaAltArtUrl(item.id, 'thumbs'),
                        finish: item.activeFinish,
                        isFullArt: item.activeFinish === 'full-art',
                      }}
                    />
                  </AutoFitCardFrame>
                </CardEffectSurface>
                {item.isEquipped ? (
                  <span className='absolute right-2 top-2 z-30 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2 py-0.5 text-[10px] font-bold text-white shadow'>
                    <Check className='h-3 w-3' />
                    {isZh ? '已装备' : 'Equipped'}
                  </span>
                ) : null}
              </div>
            );
          }}
        />
      </section>

      {/* Fullscreen Ceremonial Tearable Pack Opening Stage */}
      {activeOpening ? (
        <PackOpeningStage
          opening={activeOpening}
          packCoverUrl={ARK_NOVA_PACK_COVER_URL}
          packTitle={isZh ? pack.name : 'Sovereign Sanctuary'}
          packAccent='#f3c864'
          aspectRatio='375 / 522'
          preloadUrls={openingPreloadUrls}
          resolveEffect={(ed: DrawnEdition) => resolveArkNovaEffect(ed.finish)}
          labels={{
            tearHint: isZh
              ? '横向滑动封口或点击撕开卡包'
              : 'Swipe seal or tap to tear pack',
            autoTear: isZh ? '一键撕开' : 'Auto Tear',
            tapToReveal: isZh ? '点击翻开卡牌' : 'Tap to reveal',
            loadingArt: isZh ? '正在解码高清异画…' : 'Decoding artwork…',
            skipSplash: isZh ? '点击跳过' : 'Tap to skip',
            close: isZh ? '关闭' : 'Close',
          }}
          renderCardBack={() => (
            <ArkNovaCardBack hint={isZh ? '点击揭晓' : 'Tap to Reveal'} />
          )}
          renderCard={(ed) => {
            const animal = animalById.get(ed.cardId);
            if (!animal) return null;
            return (
              <AutoFitCardFrame
                baseWidth={375}
                baseHeight={522}
                scaleCssVar='--arkNovaZooCardScale'
              >
                <BaseAnimalCard
                  animal={animal}
                  altArt={{
                    url: getArkNovaAltArtUrl(ed.cardId, 'display'),
                    finish: ed.finish,
                    isFullArt: ed.finish === 'full-art',
                  }}
                />
              </AutoFitCardFrame>
            );
          }}
          renderCardActions={(ed) => {
            const animal = animalById.get(ed.cardId);
            const lore = ARK_NOVA_ALT_LORE[ed.cardId];
            const isEq = collection.equipped[ed.cardId]?.finish === ed.finish;
            const eff = resolveArkNovaEffect(ed.finish);
            return (
              <div className='mx-auto flex max-w-md flex-col items-center gap-2.5 text-center'>
                <div className='flex items-center gap-2'>
                  <span
                    className='rounded-full border px-2.5 py-0.5 text-xs font-bold'
                    style={{ borderColor: eff.accent, color: eff.accent }}
                  >
                    {eff.label}
                  </span>
                  {ed.serialNumber ? (
                    <span className='text-xs text-amber-200/75'>
                      #{String(ed.serialNumber).padStart(3, '0')}
                    </span>
                  ) : null}
                </div>
                {animal ? (
                  <strong className='text-base text-amber-50'>
                    #{animal.id} {t(animal.name)}
                  </strong>
                ) : null}
                {lore ? (
                  <p className='text-xs leading-relaxed text-amber-100/80'>
                    {isZh ? lore.zh : lore.en}
                  </p>
                ) : null}
                <div className='mt-1 flex flex-wrap justify-center gap-2'>
                  <Button
                    type='button'
                    size='sm'
                    variant={isEq ? 'secondary' : 'default'}
                    onClick={() =>
                      handleEquip(
                        ed.cardId,
                        isEq ? null : (ed.finish as TArkNovaFinish),
                      )
                    }
                    className='rounded-full'
                  >
                    <Check className='mr-1.5 h-3.5 w-3.5' />
                    {isEq
                      ? isZh
                        ? '已装备 (点击卸下)'
                        : 'Equipped (Unequip)'
                      : isZh
                        ? '立即装备至图鉴'
                        : 'Equip Alt-Art'}
                  </Button>
                </div>
              </div>
            );
          }}
          renderCompleteFooter={() => (
            <div className='flex flex-wrap items-center justify-center gap-3'>
              <Button
                type='button'
                disabled={!canOpen}
                onClick={handleOpenPack}
                className='rounded-full bg-amber-500 font-bold text-slate-950 hover:bg-amber-400'
              >
                <Sparkles className='mr-1.5 h-4 w-4' />
                {isZh ? '再拆一包' : 'Open Another'}
              </Button>
              <Button
                type='button'
                variant='outline'
                onClick={() => setActiveOpening(null)}
                className='rounded-full border-white/25 bg-black/40 text-white hover:bg-white/15'
              >
                {isZh ? '返回集卡书' : 'Back to Binder'}
              </Button>
            </div>
          )}
          onClose={() => setActiveOpening(null)}
        />
      ) : null}

      {/* 3D Collector Inspector Modal */}
      {inspectTarget && inspectAnimal ? (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md'
          onClick={() => setInspectTarget(null)}
        >
          <div
            className='relative grid w-full max-w-3xl gap-6 rounded-3xl border border-amber-400/30 bg-[#101c17] p-6 text-amber-50 shadow-2xl md:grid-cols-[290px_1fr]'
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type='button'
              aria-label='Close'
              onClick={() => setInspectTarget(null)}
              className='absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-black/40 text-amber-100 hover:bg-white/10'
            >
              <X className='h-4 w-4' />
            </button>

            <div className='flex flex-col items-center gap-3'>
              <div className='w-[260px] max-w-full'>
                <CardEffectSurface
                  effect={resolveArkNovaEffect(inspectTarget.finish)}
                  aspectRatio='375 / 522'
                  tilt={!inspectFlipped}
                  autoShimmer
                  flipped={inspectFlipped}
                  back={<ArkNovaCardBack />}
                >
                  <AutoFitCardFrame
                    baseWidth={375}
                    baseHeight={522}
                    scaleCssVar='--arkNovaZooCardScale'
                  >
                    <BaseAnimalCard
                      animal={inspectAnimal}
                      altArt={{
                        url: getArkNovaAltArtUrl(inspectAnimal.id, 'display'),
                        finish: inspectTarget.finish,
                        isFullArt: inspectTarget.finish === 'full-art',
                      }}
                    />
                  </AutoFitCardFrame>
                </CardEffectSurface>
              </div>
              <Button
                type='button'
                size='sm'
                variant='ghost'
                onClick={() => setInspectFlipped((f) => !f)}
                className='rounded-full border border-white/15 text-xs text-amber-100 hover:bg-white/10'
              >
                <RotateCw className='mr-1.5 h-3.5 w-3.5' />
                {inspectFlipped
                  ? isZh
                    ? '翻回正面'
                    : 'Show Front'
                  : isZh
                    ? '翻转查看卡背'
                    : 'Flip Card Back'}
              </Button>
            </div>

            <div className='flex flex-col justify-between gap-4'>
              <div className='space-y-3'>
                <div className='text-xs uppercase tracking-widest text-amber-300/80'>
                  ARK NOVA · #{inspectAnimal.id}
                </div>
                <h3 className='text-2xl font-bold'>{t(inspectAnimal.name)}</h3>
                {inspectAnimal.latinName ? (
                  <p className='text-xs italic text-emerald-200/70'>
                    {inspectAnimal.latinName}
                  </p>
                ) : null}
                {ARK_NOVA_ALT_LORE[inspectAnimal.id] ? (
                  <p className='rounded-xl border border-amber-300/20 bg-black/30 p-3 text-sm leading-relaxed text-amber-100/90'>
                    {isZh
                      ? ARK_NOVA_ALT_LORE[inspectAnimal.id]?.zh
                      : ARK_NOVA_ALT_LORE[inspectAnimal.id]?.en}
                  </p>
                ) : null}

                <div className='space-y-2 pt-2'>
                  <div className='text-xs font-semibold text-emerald-200/75'>
                    {isZh ? '已拥有工艺版本' : 'Unlocked Finishes'}
                  </div>
                  <div className='flex flex-wrap gap-2'>
                    {FINISH_ORDER.map((fin) => {
                      const has = inspectOwnedFinishes.includes(fin);
                      const eff = resolveArkNovaEffect(fin);
                      const selected = inspectTarget.finish === fin;
                      return (
                        <button
                          key={fin}
                          type='button'
                          disabled={!has}
                          onClick={() =>
                            setInspectTarget({
                              cardId: inspectAnimal.id,
                              finish: fin,
                            })
                          }
                          className='rounded-full border px-3 py-1 text-xs font-semibold transition'
                          style={{
                            borderColor: selected
                              ? eff.accent
                              : 'rgba(255,255,255,0.18)',
                            opacity: has ? 1 : 0.35,
                            background: selected
                              ? 'rgba(255,255,255,0.14)'
                              : 'transparent',
                            color: has ? eff.accent : '#9ca3af',
                            cursor: has ? 'pointer' : 'not-allowed',
                          }}
                        >
                          {eff.label}
                          {!has ? (isZh ? ' (未获得)' : ' (Locked)') : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className='flex flex-wrap items-center gap-2 pt-3'>
                <Button
                  type='button'
                  onClick={() =>
                    handleEquip(
                      inspectAnimal.id,
                      inspectEquipped ? null : inspectTarget.finish,
                    )
                  }
                  className='rounded-full bg-emerald-500 font-bold text-slate-950 hover:bg-emerald-400'
                >
                  <Check className='mr-1.5 h-4 w-4' />
                  {inspectEquipped
                    ? isZh
                      ? '当前已装备（点击卸下）'
                      : 'Equipped (Unequip)'
                    : isZh
                      ? '装备此版本至全站'
                      : 'Equip Across Site'}
                </Button>
                <Link
                  href={`/card/${inspectAnimal.id}`}
                  className='rounded-full border border-white/20 px-4 py-2 text-xs font-medium text-amber-100 hover:bg-white/10'
                >
                  {isZh ? '前往单卡详情页 →' : 'Open Card Page →'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Pure-Browser Backup / Restore Modal */}
      {backupOpen ? (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm'
          onClick={() => setBackupOpen(false)}
        >
          <div
            className='w-full max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 shadow-xl'
            onClick={(e) => e.stopPropagation()}
          >
            <div className='flex items-center justify-between'>
              <h3 className='text-lg font-bold'>
                {isZh
                  ? '本机浏览器存档备份与恢复'
                  : 'Browser Save Backup & Restore'}
              </h3>
              <button type='button' onClick={() => setBackupOpen(false)}>
                <X className='h-4 w-4' />
              </button>
            </div>
            <p className='text-xs text-muted-foreground'>
              {isZh
                ? '可保存下方 JSON 并在其他浏览器粘贴恢复您的异画收藏。'
                : 'Copy this JSON to back up your IndexedDB collection or paste an existing save to restore.'}
            </p>
            <textarea
              value={backupText}
              onChange={(e) => setBackupText(e.target.value)}
              rows={8}
              className='w-full rounded-xl border border-border bg-muted/50 p-3 font-mono text-xs'
            />
            <div className='flex justify-end gap-2'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => setBackupOpen(false)}
              >
                {isZh ? '关闭' : 'Close'}
              </Button>
              <Button type='button' size='sm' onClick={handleImportBackup}>
                <Upload className='mr-1.5 h-3.5 w-3.5' />
                {isZh ? '导入恢复存档' : 'Import Backup'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
