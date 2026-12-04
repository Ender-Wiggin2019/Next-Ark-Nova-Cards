import React, { useEffect, useId, useState } from 'react';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

type SizeFilterProps = React.ComponentProps<typeof Slider> & {
  onFilterChange: (size: number[]) => void;
  reset: boolean;
};

/**
 * Custom SVG echoing the animal card's top-left standard enclosure hexagon:
 * pointy-top earthy-brown enclosure tile framed by a crisp white border & soft highlight.
 */
function ArkSizeHexIcon({ active }: { active: boolean }) {
  const gradId = useId();
  return (
    <svg
      viewBox='0 0 24 24'
      aria-hidden='true'
      className={cn(
        'h-[22px] w-[22px] shrink-0 drop-shadow-[0_1px_1.5px_rgba(32,20,8,0.34)] transition-transform duration-150',
        active && 'scale-105',
      )}
    >
      <defs>
        <linearGradient id={gradId} x1='18%' y1='8%' x2='82%' y2='92%'>
          <stop offset='0%' stopColor='#9a6b3e' />
          <stop offset='55%' stopColor='#7b512c' />
          <stop offset='100%' stopColor='#5c3a1c' />
        </linearGradient>
      </defs>
      {/* Subtle grey metallic card-corner plate hint behind the hex */}
      <polygon
        points='12,1.6 20.9,6.8 20.9,17.2 12,22.4 3.1,17.2 3.1,6.8'
        fill={`url(#${gradId})`}
        stroke='#ffffff'
        strokeWidth='1.85'
        strokeLinejoin='round'
      />
      {/* Delicate inner bevel rim for miniature board-game tile depth */}
      <polygon
        points='12,4.4 18.5,8.2 18.5,15.8 12,19.6 5.5,15.8 5.5,8.2'
        fill='none'
        stroke='#f6d9a8'
        strokeOpacity={active ? '0.68' : '0.42'}
        strokeWidth='0.85'
        strokeLinejoin='round'
      />
    </svg>
  );
}

export function SizeFilter({
  className,
  onFilterChange,
  reset,
  ...props
}: SizeFilterProps) {
  const [size, setSize] = useState([0]);

  const handleSizeChange = (value: number[]) => {
    setSize(value);
  };

  useEffect(() => {
    onFilterChange(size);
  }, [onFilterChange, size]);

  useEffect(() => {
    if (reset) {
      setSize([0]);
    }
  }, [reset]);

  const isFiltered = size[0] > 0;

  return (
    <div className='group flex w-48 items-center gap-2 rounded-full bg-gradient-to-b from-sage-50/20 to-white/80 px-3.5 py-2 text-sm font-medium text-amber-800 shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur-md dark:from-sage-900/30 dark:to-sage-950/80 dark:text-amber-300 dark:ring-white/10'>
      <div className='flex w-12 shrink-0 items-center gap-1.5 tabular-nums'>
        <ArkSizeHexIcon active={isFiltered} />
        <span>{size[0] === 0 ? 'All' : size[0]}</span>
      </div>
      <Slider
        value={size}
        min={0}
        max={5}
        step={1}
        onValueChange={handleSizeChange}
        className={cn('w-[60%]', className)}
        color='amber'
        {...props}
      />
    </div>
  );
}
