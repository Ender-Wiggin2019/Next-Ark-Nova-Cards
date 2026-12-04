import * as Dialog from '@radix-ui/react-dialog';
import { ChevronDown, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTranslation } from 'next-i18next';
import React from 'react';
import { navigationItems } from '@/config/nav';
import { cn } from '@/lib/utils';

function useIsActive(href: string) {
  const { pathname } = useRouter();
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const isActive = useIsActive(href);
  return (
    <li>
      <Link
        href={href}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'relative block whitespace-nowrap px-3 py-2 transition-colors',
          isActive
            ? 'text-primary-700 dark:text-primary-400'
            : 'hover:text-primary-600 dark:hover:text-primary-400',
        )}
      >
        {children}
        {isActive && (
          <span
            aria-hidden='true'
            className='absolute inset-x-1 -bottom-px h-px bg-gradient-to-r from-primary/0 via-primary/70 to-primary/0'
          />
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
  const navRef = React.useRef<HTMLElement>(null);

  const handlePointerMove = React.useCallback(
    ({ clientX, clientY }: React.PointerEvent<HTMLElement>) => {
      const el = navRef.current;
      if (!el) return;
      const bounds = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${clientX - bounds.left}px`);
      el.style.setProperty('--spot-y', `${clientY - bounds.top}px`);
    },
    [],
  );

  return (
    <nav
      ref={navRef}
      onPointerMove={handlePointerMove}
      aria-label='Primary'
      className={cn(
        'group relative overflow-hidden',
        'rounded-full bg-gradient-to-b from-sage-50/70 to-white/90',
        'shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur-md',
        'dark:from-sage-900/70 dark:to-sage-950/90 dark:ring-sage-100/10',
        className,
      )}
      {...props}
    >
      <div
        className='nav-spotlight-glow pointer-events-none absolute -inset-px rounded-full opacity-0 transition-opacity duration-500 group-hover:opacity-100'
        aria-hidden='true'
      />

      <ul className='relative z-10 flex bg-transparent px-3 text-sm font-medium text-foreground'>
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
  const isActive = useIsActive(href);
  return (
    <li>
      <Dialog.Close asChild>
        <Link
          href={href}
          aria-current={isActive ? 'page' : undefined}
          className={cn(
            'block py-2 transition-colors',
            isActive
              ? 'font-semibold text-primary-700 dark:text-primary-400'
              : 'hover:text-primary-600 dark:hover:text-primary-400',
          )}
        >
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
          type='button'
          className={cn(
            'group flex h-10 items-center rounded-full bg-gradient-to-b from-sage-50/50 to-white/90 px-4 text-sm font-medium text-foreground shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur dark:from-sage-900/50 dark:to-sage-950/90 dark:ring-white/10 dark:hover:ring-white/20',
            className,
          )}
        >
          {t('nav.go')}
          <ChevronDown className='ml-2 h-3.5 w-3.5 text-foreground/60 transition-transform group-data-[state=open]:rotate-180' />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className='fixed inset-0 z-50 bg-sage-950/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0' />
        <Dialog.Content className='fixed inset-x-4 top-8 z-50 origin-top rounded-3xl bg-gradient-to-b from-sage-50/95 to-white p-8 ring-1 ring-sage-900/5 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 dark:from-sage-900/95 dark:to-sage-950 dark:ring-sage-800'>
          <div className='flex flex-row-reverse items-center justify-between'>
            <Dialog.Close asChild>
              <button
                type='button'
                aria-label={t('Close')}
                className='-m-1 p-1 text-foreground/70 hover:text-foreground'
              >
                <X className='h-5 w-5' />
              </button>
            </Dialog.Close>
            <Dialog.Title className='text-sm font-medium text-muted-foreground'>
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
