export type PwaUpdateStatus = 'updated' | 'offline';

export interface PwaRegistrationLike {
  waiting: { postMessage: (message: unknown) => void } | null;
  update: () => Promise<unknown>;
  unregister: () => Promise<boolean>;
}

export interface PwaUpdateDeps {
  isOnline: () => boolean;
  getRegistrations: () => Promise<PwaRegistrationLike[]>;
  clearCaches: () => Promise<void>;
  reload: () => void;
}

function createBrowserDeps(): PwaUpdateDeps {
  return {
    isOnline: () => (typeof navigator !== 'undefined' ? navigator.onLine : true),
    getRegistrations: async () => {
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        return [];
      }
      const regs = await navigator.serviceWorker.getRegistrations();
      return regs as unknown as PwaRegistrationLike[];
    },
    clearCaches: async () => {
      if (typeof caches === 'undefined') {
        return;
      }
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    },
    reload: () => {
      window.location.reload();
    }
  };
}

/**
 * Forces a PWA service worker update, clears cached assets, and reloads the page.
 * Returns 'offline' without clearing caches when the browser reports offline status.
 */
export async function forcePwaUpdate(
  deps: PwaUpdateDeps = createBrowserDeps()
): Promise<PwaUpdateStatus> {
  if (!deps.isOnline()) {
    return 'offline';
  }

  const registrations = await deps.getRegistrations();
  for (const reg of registrations) {
    await reg.update().catch(() => undefined);
    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
    await reg.unregister().catch(() => false);
  }

  await deps.clearCaches().catch(() => undefined);
  deps.reload();
  return 'updated';
}
