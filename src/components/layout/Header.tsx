'use client';

import { AnimatePresence, m } from 'framer-motion';
import { usePathname } from 'next/navigation';
import React from 'react';
import {
  RuntimeSignedIn,
  RuntimeSignedOut,
  RuntimeSignInButton,
  RuntimeUserButton,
  useRuntimeAuth,
} from '@/components/auth/RuntimeAuth';
import LocaleSelector from '@/components/layout/LocaleSelector';
import RuntimeModeToggle from '@/components/layout/RuntimeModeToggle';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { useRuntimeMode } from '@/components/runtime/RuntimeModeProvider';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/Container';
import { Tooltip } from '@/components/ui/Tooltip2';
import { isStaticSiteBuild } from '@/lib/runtime-mode';
import {
  GitHubBrandIcon,
  GoogleBrandIcon,
  MailIcon,
  UserArrowLeftIcon,
} from '../../../public';
import { NavigationBar } from './NavigationBar';

export function Header() {
  return (
    <header className='sticky top-0 z-50 h-16 pt-6'>
      <Container className='w-full'>
        <div className='relative flex items-center gap-2 xl:gap-3'>
          <m.div
            className='hidden flex-1 xl:flex'
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              type: 'spring',
              damping: 30,
              stiffness: 200,
            }}
          />
          <div className='flex flex-1 justify-start xl:justify-center'>
            <NavigationBar.Mobile className='pointer-events-auto relative z-50 w-auto px-2.5 sm:px-4 xl:hidden' />
            <NavigationBar.Desktop className='pointer-events-auto relative z-50 hidden xl:block' />
          </div>
          <m.div
            className='flex justify-end gap-1.5 sm:gap-3 xl:flex-1'
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
          >
            <UserInfo />
            <RuntimeModeToggle />
            <div className='pointer-events-auto'>
              <ThemeToggle />
            </div>
            <div className='pointer-events-auto'>
              <LocaleSelector />
            </div>
          </m.div>
        </div>
      </Container>
    </header>
  );
}

function UserInfo() {
  const [tooltipOpen, setTooltipOpen] = React.useState(false);
  const { mode } = useRuntimeMode();
  const { user } = useRuntimeAuth();
  const pathname = usePathname();

  const StrategyIcon = React.useMemo(() => {
    const strategy = user?.primaryEmailVerificationStrategy;
    if (!strategy) {
      return null;
    }

    switch (strategy) {
      case 'from_oauth_github':
        return GitHubBrandIcon as (
          props: React.ComponentProps<'svg'>,
        ) => JSX.Element;
      case 'from_oauth_google':
        return GoogleBrandIcon;
      default:
        return MailIcon;
    }
  }, [user?.primaryEmailVerificationStrategy]);

  if (isStaticSiteBuild || mode !== 'api') return null;

  return (
    <AnimatePresence>
      <RuntimeSignedIn key='user-info'>
        <m.div
          className='pointer-events-auto relative flex h-10 items-center'
          initial={{ opacity: 0, x: 25 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 25 }}
        >
          <RuntimeUserButton
            afterSignOutUrl='/'
            appearance={{
              elements: {
                avatarBox: 'w-9 h-9 ring-2 ring-white/20',
              },
            }}
          />
          {StrategyIcon && (
            <span className='pointer-events-none absolute -bottom-1 -right-1 flex h-4 w-4 select-none items-center justify-center rounded-full bg-white dark:bg-sage-950'>
              <StrategyIcon className='h-3 w-3' />
            </span>
          )}
        </m.div>
      </RuntimeSignedIn>
      <RuntimeSignedOut key='sign-in'>
        <m.div
          className='pointer-events-auto'
          initial={{ opacity: 0, x: 25 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 25 }}
        >
          <Tooltip.Provider disableHoverableContent>
            <Tooltip.Root open={tooltipOpen} onOpenChange={setTooltipOpen}>
              <RuntimeSignInButton mode='modal' forceRedirectUrl={pathname}>
                <Tooltip.Trigger asChild>
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    className='group h-10 w-10 rounded-full bg-gradient-to-b from-sage-50/50 to-white/90 px-3 text-sm shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur transition dark:from-sage-900/50 dark:to-sage-950/90 dark:ring-white/10 dark:hover:ring-white/20'
                  >
                    <UserArrowLeftIcon className='h-5 w-5' />
                  </Button>
                </Tooltip.Trigger>
              </RuntimeSignInButton>

              <AnimatePresence>
                {tooltipOpen && (
                  <Tooltip.Portal forceMount>
                    <Tooltip.Content asChild>
                      <m.div
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                      >
                        Login
                      </m.div>
                    </Tooltip.Content>
                  </Tooltip.Portal>
                )}
              </AnimatePresence>
            </Tooltip.Root>
          </Tooltip.Provider>
        </m.div>
      </RuntimeSignedOut>
    </AnimatePresence>
  );
}
