// AnimalCard.tsx

import { useEquippedEdition } from '@masadora/react';
import { Sparkle } from 'lucide-react';
import Image from 'next/image';
import { useTranslation } from 'next-i18next';
import React from 'react';
import AbilityComponent from '@/components/abilities/Ability';
import Constriction from '@/components/icons/abilities/Constriction';
import Hypnosis from '@/components/icons/abilities/Hypnosis';
import Venom from '@/components/icons/abilities/Venom';
import Enclosures from '@/components/icons/Enclosures';
import Pilfering from '@/components/icons/interaction/Pilfering';
import Money from '@/components/icons/Money';
import ReefEffect from '@/components/icons/marine_world/ReefEffect';
import WaveIcon from '@/components/icons/marine_world/WaveIcon';
import Tag from '@/components/icons/Tag';
import AnimalCardWrapper from '@/components/wrapper/AnimalWrapper';
import { getArkNovaAltArtUrl } from '@/lib/masadora/config';
import { cn } from '@/lib/utils';

import { AnimalCard as AnimalCardType } from '@/types/AnimalCard';
import { CardSource } from '@/types/CardSource';
import { KeyWord } from '@/types/KeyWords';

export interface AnimalAltArtOverride {
  url: string;
  finish: string;
  isFullArt?: boolean;
}

interface AnimalCardProps {
  animal: AnimalCardType;
  /** Optional explicit alt art override (used inside Pack Opening & Collector Binder). Pass `null` to force original art. */
  altArt?: AnimalAltArtOverride | null;
}

export const BaseAnimalCard: React.FC<AnimalCardProps> = ({
  animal,
  altArt,
}) => {
  const { t } = useTranslation('common');
  const equipped = useEquippedEdition(animal.id);

  const activeAltArt: AnimalAltArtOverride | null =
    altArt !== undefined
      ? altArt
      : equipped
        ? {
            url: getArkNovaAltArtUrl(animal.id, 'display'),
            finish: equipped.finish,
            isFullArt: equipped.finish === 'full-art',
          }
        : null;

  const isFullArt = Boolean(activeAltArt?.isFullArt);

  if (animal.directUseImage && animal.image && !activeAltArt) {
    return (
      <AnimalCardWrapper id={animal.id}>
        <Image
          src={animal.image}
          alt={t(animal.name)}
          width={373}
          height={497}
          className='h-full w-full rounded-md object-cover'
        />
      </AnimalCardWrapper>
    );
  }

  let dataSize = 1;
  if (animal.reputation !== undefined) dataSize += 1;
  if (animal.conservationPoint !== undefined) dataSize += 1;

  const topStyle: React.CSSProperties | undefined =
    activeAltArt && !isFullArt
      ? {
          backgroundImage: `url("${activeAltArt.url}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center 25%',
        }
      : isFullArt
        ? { backgroundImage: 'none', backgroundColor: 'transparent' }
        : undefined;

  return (
    <div
      className={cn(
        activeAltArt && 'ark-alt-card-host',
        isFullArt && 'ark-full-art-card',
        activeAltArt?.finish === 'foil' && 'ark-foil-card',
      )}
      data-masadora-finish={activeAltArt?.finish}
    >
      <AnimalCardWrapper id={animal.id}>
        {isFullArt && activeAltArt ? (
          <>
            <img
              src={activeAltArt.url}
              alt={t(animal.name)}
              className='ark-full-art-bg'
              draggable={false}
              decoding='async'
            />
            <div className='ark-full-art-scrim' aria-hidden='true' />
          </>
        ) : null}

        <div className='ark-card-top' style={topStyle}>
          {!activeAltArt && animal.image && (
            <Image
              src={animal.image}
              alt='animal Image'
              width={373}
              height={497}
              className='absolute h-3/5 rounded-md object-cover'
            />
          )}
          {animal.abilities?.map((ability, index) =>
            ability.keyword === KeyWord.CONSTRICTION ? (
              <Constriction key={index} />
            ) : ability.keyword === KeyWord.HYPNOSIS ? (
              <Hypnosis key={index} />
            ) : ability.keyword === KeyWord.VENOM ? (
              <Venom key={index} />
            ) : ability.keyword === KeyWord.PILFERING_1 ||
              ability.keyword === KeyWord.PILFERING_2 ? (
              <Pilfering key={index} />
            ) : null,
          )}
          {animal.reefDwellerEffect !== undefined &&
            animal.reefDwellerEffect.length > 0 && (
              <ReefEffect>
                <AbilityComponent
                  ability={animal.reefDwellerEffect[0]}
                  style='icon'
                />
              </ReefEffect>
            )}
          <div className='ark-card-top-left'>
            <Enclosures
              size={animal.size}
              rock={animal.rock}
              water={animal.water}
              electrical={animal.electrical}
              specialEnclosures={animal.specialEnclosures}
              canBeInStandardEnclosure={animal.canBeInStandardEnclosure}
            />
            <div className='animal-card-cost'>
              <Money value={animal.price} />
            </div>

            <div className='zoo-card-prerequisites'>
              {animal.requirements &&
                animal.requirements.map((tag, index) => (
                  <div key={index} className='zoo-card-badge'>
                    <Tag type={tag} />
                  </div>
                ))}
            </div>
          </div>
          <div className='ark-card-top-right'>
            {animal.tags.map((tag, index) => (
              <div key={index} className='zoo-card-badge'>
                <Tag type={tag} />
              </div>
            ))}
          </div>
        </div>

        <div className='ark-card-middle'>
          <div className='ark-card-number'>{animal.id}</div>
          {animal.source === CardSource.PROMO && (
            <div className='ark-card-exp'>
              <Sparkle className='opacity-30' />
            </div>
          )}
          <div className='ark-card-title-wrapper'>
            <div
              className={cn('ark-card-title pt-1', {
                'scale-90 text-xs': t(animal.name).length > 28,
              })}
            >
              {t(animal.name)}
            </div>
            <div className='ark-card-subtitle sf-hidden -mt-2'>
              {animal.latinName}
            </div>
          </div>
        </div>
        <div className='ark-card-bottom'>
          {animal.wave !== undefined && animal.wave && <WaveIcon />}
          <div className='zoo-card-bonuses' data-size={dataSize.toString()}>
            {animal.reputation !== undefined && animal.reputation > 0 && (
              <div className='zoo-card-bonus reputation'>
                {animal.reputation}
              </div>
            )}
            {animal.conservationPoint !== undefined &&
              animal.conservationPoint > 0 && (
                <div className='zoo-card-bonus conservation'>
                  {animal.conservationPoint}
                </div>
              )}
            <div className='zoo-card-bonus appeal'>{animal.appeal}</div>
          </div>
          {animal.abilities && (
            <div className='animal-ability'>
              {animal.abilities.map((ability, index) => {
                const isReefDweller =
                  animal.reefDwellerEffect !== undefined &&
                  animal.reefDwellerEffect.some(
                    (reefDwellerAbility) =>
                      reefDwellerAbility.keyword === ability.keyword,
                  );
                return (
                  <AbilityComponent
                    key={index}
                    ability={ability}
                    isReefDweller={isReefDweller}
                    style='full'
                  />
                );
              })}
            </div>
          )}
        </div>
      </AnimalCardWrapper>
    </div>
  );
};
