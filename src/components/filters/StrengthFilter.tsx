import React, { useEffect, useId, useState } from 'react';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

type StrengthFilterProps = React.ComponentProps<typeof Slider> & {
  onFilterChange: (strength: number[]) => void;
  reset: boolean;
};

/**
 * Custom SVG echoing the sponsor card's top-left strength badge:
 * rounded sponsor-blue corner tab holding the iconic black strength square
 * with 4 crisp white action-strength notches along its left edge.
 */
function ArkStrengthTileIcon({ active }: { active: boolean }) {
  const gradId = useId();
  return (
    <svg
      viewBox='0 0 24 24'
      aria-hidden='true'
      className={cn(
        'h-[22px] w-[22px] shrink-0 drop-shadow-[0_1px_1.5px_rgba(12,28,48,0.28)] transition-transform duration-150',
        active && 'scale-105',
      )}
    >
      <defs>
        <linearGradient id={gradId} x1='0%' y1='0%' x2='100%' y2='100%'>
          <stop offset='0%' stopColor='#89b4db' />
          <stop offset='100%' stopColor='#5687b5' />
        </linearGradient>
      </defs>
      {/* Sponsor card top-left steel-blue corner badge */}
      <path
        d='M2.5 2.5 H21.5 V15.5 C21.5 19.1 18.6 21.5 15 21.5 H2.5 Z'
        fill={`url(#${gradId})`}
        stroke='#ffffff'
        strokeWidth='1.35'
        strokeLinejoin='round'
      />
      {/* Iconic black action-strength square */}
      <rect x='5.8' y='5.2' width='12.4' height='12.4' rx='1' fill='#14171c' />
      {/* 4 signature white left-edge strength track notches */}
      <rect x='5.8' y='6.7' width='2.3' height='1.6' fill='#ffffff' />
      <rect x='5.8' y='9.4' width='2.3' height='1.6' fill='#ffffff' />
      <rect x='5.8' y='12.1' width='2.3' height='1.6' fill='#ffffff' />
      <rect x='5.8' y='14.8' width='2.3' height='1.6' fill='#ffffff' />
    </svg>
  );
}

export function StrengthFilter({
  className,
  onFilterChange,
  reset,
  ...props
}: StrengthFilterProps) {
  const [strength, setStrength] = useState([0]);

  const handleStrengthChange = (value: number[]) => {
    setStrength(value);
  };

  useEffect(() => {
    onFilterChange(strength);
  }, [onFilterChange, strength]);

  useEffect(() => {
    if (reset) {
      setStrength([0]);
    }
  }, [reset]);

  const isFiltered = strength[0] > 2;

  return (
    <div className='group flex w-48 items-center gap-2 rounded-full bg-gradient-to-b from-sage-50/20 to-white/80 px-3.5 py-2 text-sm font-medium text-sky-700 shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur-md dark:from-sage-900/30 dark:to-sage-950/80 dark:text-sky-300 dark:ring-white/10'>
      <div className='flex w-12 shrink-0 items-center gap-1.5 tabular-nums'>
        <ArkStrengthTileIcon active={isFiltered} />
        <span>{strength[0] <= 2 ? 'All' : strength[0]}</span>
      </div>
      <Slider
        value={strength}
        min={2}
        max={6}
        step={1}
        onValueChange={handleStrengthChange}
        className={cn('w-[60%]', className)}
        color='blue'
        {...props}
      />
    </div>
  );
}
