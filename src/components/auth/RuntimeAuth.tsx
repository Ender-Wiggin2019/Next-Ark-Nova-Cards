import {
  ClerkProvider,
  SignInButton as ClerkSignInButton,
  UserButton as ClerkUserButton,
  useUser,
} from '@clerk/nextjs';
import React, { createContext, useContext } from 'react';
import { useRuntimeMode } from '@/components/runtime/RuntimeModeProvider';
import { isStaticSiteBuild } from '@/lib/runtime-mode';

export type RuntimeUser = {
  id: string;
  username?: string | null;
  imageUrl?: string | null;
  primaryEmailVerificationStrategy?: string | null;
};

type RuntimeAuthContextValue = {
  enabled: boolean;
  isLoaded: boolean;
  user: RuntimeUser | null;
};

const RuntimeAuthContext = createContext<RuntimeAuthContextValue>({
  enabled: false,
  isLoaded: false,
  user: null,
});

function ClerkAuthBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, user } = useUser();
  const runtimeUser: RuntimeUser | null = user
    ? {
        id: user.id,
        username: user.username,
        imageUrl: user.imageUrl,
        primaryEmailVerificationStrategy:
          user.primaryEmailAddress?.verification?.strategy ?? null,
      }
    : null;

  return (
    <RuntimeAuthContext.Provider
      value={{ enabled: true, isLoaded, user: runtimeUser }}
    >
      {children}
    </RuntimeAuthContext.Provider>
  );
}

export function RuntimeAuthProvider({
  children,
  pageProps,
}: {
  children: React.ReactNode;
  pageProps?: Record<string, unknown>;
}) {
  const { mode, isReady } = useRuntimeMode();
  const canUseClerk = isReady && mode === 'api' && !isStaticSiteBuild;

  if (!canUseClerk) {
    return (
      <RuntimeAuthContext.Provider
        value={{ enabled: false, isLoaded: isReady, user: null }}
      >
        {children}
      </RuntimeAuthContext.Provider>
    );
  }

  return (
    <ClerkProvider {...pageProps}>
      <ClerkAuthBridge>{children}</ClerkAuthBridge>
    </ClerkProvider>
  );
}

export function useRuntimeAuth(): RuntimeAuthContextValue {
  return useContext(RuntimeAuthContext);
}

export function RuntimeSignedIn({ children }: { children: React.ReactNode }) {
  const { enabled, isLoaded, user } = useRuntimeAuth();
  if (!enabled || !isLoaded || !user) return null;
  return <>{children}</>;
}

export function RuntimeSignedOut({ children }: { children: React.ReactNode }) {
  const { enabled, isLoaded, user } = useRuntimeAuth();
  if (!isLoaded || (enabled && user)) return null;
  return <>{children}</>;
}

export function RuntimeSignInButton({
  children,
  mode = 'modal',
  forceRedirectUrl,
}: {
  children: React.ReactNode;
  mode?: 'modal' | 'redirect';
  forceRedirectUrl?: string;
}) {
  const { enabled } = useRuntimeAuth();
  if (!enabled) return null;

  return (
    <ClerkSignInButton mode={mode} forceRedirectUrl={forceRedirectUrl}>
      {children}
    </ClerkSignInButton>
  );
}

export function RuntimeUserButton(
  props: React.ComponentProps<typeof ClerkUserButton>,
) {
  const { enabled } = useRuntimeAuth();
  if (!enabled) return null;
  return <ClerkUserButton {...props} />;
}
