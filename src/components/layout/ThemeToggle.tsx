import { useTheme } from 'next-themes';
import React, { useEffect, useState } from 'react';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className='h-10 w-10 rounded-full bg-gradient-to-b from-sage-50/50 to-white/90 shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur dark:from-sage-900/50 dark:to-sage-950/90 dark:ring-white/10' />
    );
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type='button'
      className='group relative flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-b from-sage-50/50 to-white/90 shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur transition hover:ring-sage-900/15 dark:from-sage-900/50 dark:to-sage-950/90 dark:ring-white/10 dark:hover:ring-white/20'
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <svg
        xmlns='http://www.w3.org/2000/svg'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth={1.75}
        strokeLinecap='round'
        strokeLinejoin='round'
        aria-hidden='true'
        className={`h-5 w-5 text-sage-700 transition-all duration-200 ${
          isDark
            ? 'pointer-events-none scale-50 -rotate-90 opacity-0'
            : 'scale-100 rotate-0 opacity-100'
        }`}
      >
        <circle cx='12' cy='12' r='4' />
        <path d='M12 2v2' />
        <path d='M12 20v2' />
        <path d='m4.93 4.93 1.41 1.41' />
        <path d='m17.66 17.66 1.41 1.41' />
        <path d='M2 12h2' />
        <path d='M20 12h2' />
        <path d='m6.34 17.66-1.41 1.41' />
        <path d='m19.07 4.93-1.41 1.41' />
      </svg>
      <svg
        xmlns='http://www.w3.org/2000/svg'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth={1.75}
        strokeLinecap='round'
        strokeLinejoin='round'
        aria-hidden='true'
        className={`absolute h-5 w-5 text-sage-300 transition-all duration-200 ${
          isDark
            ? 'scale-100 rotate-0 opacity-100'
            : 'pointer-events-none scale-50 rotate-90 opacity-0'
        }`}
      >
        <path d='M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' />
      </svg>
    </button>
  );
}
