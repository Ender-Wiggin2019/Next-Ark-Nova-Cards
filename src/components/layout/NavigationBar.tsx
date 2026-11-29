import * as Dialog from '@radix-ui/react-dialog';
import { m, useMotionTemplate, useMotionValue } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTranslation } from 'next-i18next';
import React from 'react';
import { navigationItems } from '@/config/nav';
import { cn } from '@/lib/utils';

function NavItem({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const isActive = useRouter().pathname === href;
  return (
    <li>
      <Link
        href={href}
        className={cn(
          'relative block whitespace-nowrap px-3 py-2 transition',
          isActive
            ? 'text-primary-700 dark:text-primary-400'
            : 'hover:text-primary-600 dark:hover:text-primary-400',
        )}
      >
        {children}
        {isActive && (
          <span className='absolute inset-x-1 -bottom-px h-px bg-gradient-to-r from-primary/0 via-primary/70 to-primary/0' />
        )}
      </Link>
    </li>
  );
}

function Desktop({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const { t } = useTranslation('common');

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const radius = useMotionValue(0);
  const handleMouseMove = React.useCallback(
    ({ clientX, clientY, currentTarget }: React.MouseEvent) => {
      const bounds = currentTarget.getBoundingClientRect();
      mouseX.set(clientX - bounds.left);
      mouseY.set(clientY - bounds.top);
      radius.set(Math.sqrt(bounds.width ** 2 + bounds.height ** 2) / 2.5);
    },
    [mouseX, mouseY, radius],
  );
  const background = useMotionTemplate`radial-gradient(${radius}px circle at ${mouseX}px ${mouseY}px, var(--spotlight-color) 0%, transparent 65%)`;

  return (
    <nav
      onMouseMove={handleMouseMove}
      className={cn(
        'group relative',
        'rounded-full bg-gradient-to-b from-sage-50/70 to-white/90',
        'shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur-md',
        'dark:from-sage-900/70 dark:to-sage-950/90 dark:ring-sage-100/10',
        '[--spotlight-color:rgb(236_252_203_/_0.6)] dark:[--spotlight-color:rgb(217_249_157_/_0.07)]',
        className,
      )}
      {...props}
    >
      <m.div
        className='pointer-events-none absolute -inset-px rounded-full opacity-0 transition-opacity duration-500 group-hover:opacity-100'
        style={{ background }}
        aria-hidden='true'
      />

      <ul className='flex bg-transparent px-3 text-sm font-medium text-foreground'>
        {navigationItems.map(({ href, text }) => (
          <NavItem key={href} href={href}>
            {t(text)}
          </NavItem>
        ))}
      </ul>
    </nav>
  );
}

function MobileNavItem({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Dialog.Close asChild>
        <Link href={href} className='block py-2'>
          {children}
        </Link>
      </Dialog.Close>
    </li>
  );
}

function Mobile({ className }: { className?: string }) {
  const { t } = useTranslation('common');
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          className={cn(
            'group flex w-28 items-center justify-between rounded-full bg-gradient-to-b from-sage-50/20 to-white/80 px-4 py-2 text-sm font-medium text-foreground shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur-md focus:outline-none focus-visible:ring-2 dark:from-sage-900/30 dark:to-sage-950/80 dark:ring-white/10 dark:hover:ring-white/20 dark:focus-visible:ring-primary/80',
            className,
          )}
        >
          {t('nav.go')}
          <svg
            viewBox='0 0 8 6'
            aria-hidden='true'
            className='ml-3 h-auto w-2 stroke-sage-500 group-hover:stroke-sage-700 dark:group-hover:stroke-sage-400'
          >
            <path
              d='M1.75 1.75 4 4.25l2.25-2.5'
              fill='none'
              strokeWidth='1.5'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
          </svg>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className='fixed inset-0 z-50 bg-sage-800/40 backdrop-blur data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 dark:bg-black/80' />
        <Dialog.Content className='fixed inset-x-4 top-8 z-50 origin-top rounded-3xl bg-gradient-to-b from-sage-100/75 to-white p-8 ring-1 ring-sage-900/5 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 dark:from-sage-900/50 dark:to-sage-950 dark:ring-sage-800'>
          <div className='flex flex-row-reverse items-center justify-between'>
            <Dialog.Close className='-m-1 p-1' aria-label='Close menu'>
              <svg
                viewBox='0 0 24 24'
                aria-hidden='true'
                className='h-6 w-6 text-sage-500 dark:text-sage-400'
              >
                <path
                  d='m17.25 6.75-10.5 10.5M6.75 6.75l10.5 10.5'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='1.5'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                />
              </svg>
            </Dialog.Close>
            <Dialog.Title className='text-sm font-medium text-sage-600 dark:text-sage-400'>
              {t('nav.go')}
            </Dialog.Title>
          </div>
          <nav className='mt-6'>
            <ul className='-my-2 divide-y divide-sage-500/20 text-base text-foreground dark:divide-sage-100/5'>
              {navigationItems.map(({ href, text }) => (
                <MobileNavItem key={href} href={href}>
                  {t(text)}
                </MobileNavItem>
              ))}
            </ul>
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const NavigationBar = {
  Desktop,
  Mobile,
} as const;
