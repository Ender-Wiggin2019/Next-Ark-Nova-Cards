import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

import {
  checkApiCapabilities,
  getDefaultRuntimeMode,
  getStoredApiCapabilities,
  getStoredRuntimeMode,
  isStaticSiteBuild,
  RuntimeApiCapabilities,
  RuntimeMode,
  setStoredRuntimeMode,
} from '@/lib/runtime-mode';

type RuntimeModeContextValue = {
  mode: RuntimeMode;
  isReady: boolean;
  apiCapabilities: RuntimeApiCapabilities | null;
  setMode: (mode: RuntimeMode) => boolean;
};

const RuntimeModeContext = createContext<RuntimeModeContextValue>({
  mode: getDefaultRuntimeMode(),
  isReady: false,
  apiCapabilities: null,
  setMode: () => false,
});

export function RuntimeModeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mode, setModeState] = useState<RuntimeMode>(getDefaultRuntimeMode);
  const [isReady, setIsReady] = useState(false);
  const [apiCapabilities, setApiCapabilities] =
    useState<RuntimeApiCapabilities | null>(null);

  useEffect(() => {
    let active = true;

    const initialise = async () => {
      const storedMode = getStoredRuntimeMode();
      if (storedMode) setModeState(storedMode);

      let capabilities = getStoredApiCapabilities();
      // Revalidate only a persisted API session. The default offline session
      // must remain completely probe-free for true offline use.
      if (isStaticSiteBuild && storedMode === 'api') {
        try {
          capabilities = await checkApiCapabilities();
        } catch {
          capabilities = null;
        }
      }

      if (!active) return;
      setApiCapabilities(capabilities);
      setIsReady(true);
    };

    void initialise();
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback((nextMode: RuntimeMode) => {
    if (!setStoredRuntimeMode(nextMode)) return false;

    setModeState(nextMode);

    // A full reload clears React Query, component state, and auth state so a
    // mode switch cannot leak an API response into the offline view (or vice
    // versa).
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
    return true;
  }, []);

  return (
    <RuntimeModeContext.Provider
      value={{ mode, isReady, apiCapabilities, setMode }}
    >
      {children}
    </RuntimeModeContext.Provider>
  );
}

export function useRuntimeMode(): RuntimeModeContextValue {
  return useContext(RuntimeModeContext);
}
