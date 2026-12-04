import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'next-i18next';
import React, { useEffect, useState } from 'react';
import TagButton from '@/components/buttons/TagButton';
import { cn } from '@/lib/utils';

import {
  AnimalTag,
  ContinentTag,
  otherTagRequirements,
  Tag,
} from '@/types/Tags';

type RequirementFilterProps = {
  onFilterChange: (tags: Tag[]) => void;
  reset: boolean;
};

export const RequirementFilter: React.FC<RequirementFilterProps> = ({
  onFilterChange,
  reset,
}) => {
  const { t } = useTranslation('common');
  const [selectedTags, setSelectedTags] = useState<Tag[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const toggleTag = (tag: Tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  useEffect(() => {
    onFilterChange(selectedTags);
  }, [onFilterChange, selectedTags]);

  useEffect(() => {
    if (reset) {
      setSelectedTags([]);
    }
  }, [reset]);

  return (
    <nav className='menu'>
      <button
        type='button'
        aria-expanded={isOpen}
        className='group mt-1 flex w-40 items-center justify-between gap-2 rounded-full bg-gradient-to-b from-sage-50/20 to-white/80 px-4 py-2 text-sm font-medium text-foreground shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur-md transition active:scale-95 dark:from-sage-900/30 dark:to-sage-950/80 dark:ring-white/10 dark:hover:ring-white/20'
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span>{t('Requirements')}</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 opacity-50 transition-transform duration-200',
            isOpen && 'rotate-180',
          )}
        />
      </button>
      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out',
          isOpen
            ? 'mt-2 grid-rows-[1fr] opacity-100'
            : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0',
        )}
      >
        <ul className='flex flex-wrap overflow-hidden'>
          {Object.values(AnimalTag).map((tag, index) => (
            <li key={index}>
              <TagButton
                tag={tag}
                onClick={() => toggleTag(tag)}
                selected={selectedTags.includes(tag)}
              />
            </li>
          ))}
          {Object.values(ContinentTag).map((tag, index) => (
            <li key={index}>
              <TagButton
                tag={tag}
                onClick={() => toggleTag(tag)}
                selected={selectedTags.includes(tag)}
              />
            </li>
          ))}
          {otherTagRequirements.map((tag, index) => (
            <li key={index}>
              <TagButton
                tag={tag}
                onClick={() => toggleTag(tag)}
                selected={selectedTags.includes(tag)}
              />
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
};
