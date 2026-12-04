'use client';

import {
  SignedIn,
  SignedOut,
  SignInButton,
  UserButton,
  useUser,
} from '@clerk/nextjs';
import { useRouter } from 'next/router';
import React from 'react';
import LocaleSelector from '@/components/layout/LocaleSelector';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Container } from '@/components/ui/Container';
import { Tooltip } from '@/components/ui/Tooltip2';
import {
  GitHubBrandIcon,
  GoogleBrandIcon,
  MailIcon,
  UserArrowLeftIcon,
} from '../../../public';
import { NavigationBar } from './NavigationBar';

export function Header() {
  return (
    <header className='sticky top-0 z-50 h-16 pt-4 sm:pt-5'>
      <Container className='w-full'>
        <div className='relative flex items-center justify-between gap-3'>
          <div className='hidden flex-1 xl:flex' aria-hidden='true' />

          <div className='flex items-center lg:justify-center'>
            <NavigationBar.Mobile className='pointer-events-auto relative z-50 lg:hidden' />
            <NavigationBar.Desktop className='pointer-events-auto relative z-50 hidden lg:block' />
          </div>

          <div className='flex items-center justify-end gap-2.5 xl:flex-1'>
            <UserInfo />
            <div className='pointer-events-auto'>
              <ThemeToggle />
            </div>
            <div className='pointer-events-auto'>
              <LocaleSelector />
            </div>
          </div>
        </div>
      </Container>
    </header>
  );
}

function UserInfo() {
  const [tooltipOpen, setTooltipOpen] = React.useState(false);
  const { user } = useUser();
  const { asPath } = useRouter();

  const StrategyIcon = React.useMemo(() => {
    const strategy = user?.primaryEmailAddress?.verification.strategy;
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
  }, [user?.primaryEmailAddress?.verification.strategy]);

  return (
    <>
      <SignedIn>
        <div className='pointer-events-auto relative flex h-10 items-center'>
          <UserButton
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
        </div>
      </SignedIn>
      <SignedOut>
        <div className='pointer-events-auto'>
          <Tooltip.Provider disableHoverableContent>
            <Tooltip.Root open={tooltipOpen} onOpenChange={setTooltipOpen}>
              <SignInButton mode='modal' forceRedirectUrl={asPath}>
                <Tooltip.Trigger asChild>
                  <button
                    type='button'
                    aria-label='Login'
                    className='group h-10 rounded-full bg-gradient-to-b from-sage-50/50 to-white/90 px-3 text-sm shadow-lg shadow-sage-800/5 ring-1 ring-sage-900/5 backdrop-blur transition hover:ring-sage-900/15 dark:from-sage-900/50 dark:to-sage-950/90 dark:ring-white/10 dark:hover:ring-white/20'
                  >
                    <UserArrowLeftIcon className='h-5 w-5' />
                  </button>
                </Tooltip.Trigger>
              </SignInButton>

              <Tooltip.Portal>
                <Tooltip.Content>Login</Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </Tooltip.Provider>
        </div>
      </SignedOut>
    </>
  );
}
