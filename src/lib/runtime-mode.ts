export type RuntimeMode = 'offline' | 'api';

export const RUNTIME_MODE_STORAGE_KEY = 'ark-nova-runtime-mode';
export const API_CAPABILITIES_STORAGE_KEY = 'ark-nova-api-capabilities';

export type RuntimeApiCapabilities = {
  apiAvailable: true;
  writes: {
    quizSubmit: boolean;
  };
};

/**
 * A static build must be usable without a server. Regular Next deployments
 * keep the existing API-backed behavior.
 */
export const isStaticSiteBuild = process.env.NEXT_PUBLIC_STATIC_SITE === '1';

export function getDefaultRuntimeMode(): RuntimeMode {
  return isStaticSiteBuild ? 'offline' : 'api';
}

function isRuntimeMode(value: string | null): value is RuntimeMode {
  return value === 'offline' || value === 'api';
}

export function getStoredRuntimeMode(): RuntimeMode | null {
  if (typeof window === 'undefined' || !isStaticSiteBuild) return null;

  try {
    const value = window.localStorage.getItem(RUNTIME_MODE_STORAGE_KEY);
    return isRuntimeMode(value) ? value : null;
  } catch {
    return null;
  }
}

/** Read the effective mode for data services as well as React components. */
export function getRuntimeMode(): RuntimeMode {
  return getStoredRuntimeMode() ?? getDefaultRuntimeMode();
}

export function setStoredRuntimeMode(mode: RuntimeMode): boolean {
  if (typeof window === 'undefined' || !isStaticSiteBuild) return false;

  try {
    window.localStorage.setItem(RUNTIME_MODE_STORAGE_KEY, mode);
    return true;
  } catch {
    // A private browsing context can reject localStorage writes. Do not reload
    // into a mode that the data services cannot persist or read back.
    return false;
  }
}

export function getStoredApiCapabilities(): RuntimeApiCapabilities | null {
  if (typeof window === 'undefined' || !isStaticSiteBuild) return null;

  try {
    const value = window.localStorage.getItem(API_CAPABILITIES_STORAGE_KEY);
    if (!value) return null;
    const payload = JSON.parse(value) as RuntimeApiCapabilities;
    if (
      payload?.apiAvailable !== true ||
      typeof payload?.writes?.quizSubmit !== 'boolean'
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function setStoredApiCapabilities(capabilities: RuntimeApiCapabilities): void {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(
      API_CAPABILITIES_STORAGE_KEY,
      JSON.stringify(capabilities),
    );
  } catch {
    // Capability state is advisory; API reads remain available if storage is
    // unavailable.
  }
}

export function isOfflineRuntime(): boolean {
  return getRuntimeMode() === 'offline';
}

/**
 * Static deployments may be hosted without a Worker. Probe this endpoint when switching to API
 * or restoring an API session.
 */
export async function checkApiCapabilities(): Promise<RuntimeApiCapabilities> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);

  let response: Response;
  try {
    response = await fetch('/api/capabilities', {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('API capability check timed out.');
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new Error(`API unavailable (HTTP ${response.status}).`);
  }

  let payload: RuntimeApiCapabilities;
  try {
    payload = (await response.json()) as RuntimeApiCapabilities;
  } catch {
    throw new Error('API capability response is invalid.');
  }

  if (
    payload?.apiAvailable !== true ||
    typeof payload?.writes?.quizSubmit !== 'boolean'
  ) {
    throw new Error('API capability response is incomplete.');
  }

  setStoredApiCapabilities(payload);
  return payload;
}
