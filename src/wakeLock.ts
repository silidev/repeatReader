import type { WakeLockAdapter } from './types';

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keeps the mobile screen awake during active repeat playback when supported.
 */
export function createWakeLockAdapter(): WakeLockAdapter {
  let sentinel: WakeLockSentinelLike | null = null;
  let desired = false;
  let listenerBound = false;

  async function requestLock(): Promise<void> {
    if (typeof navigator === 'undefined') {
      return;
    }
    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock || (sentinel && !sentinel.released)) {
      return;
    }
    try {
      sentinel = await nav.wakeLock.request('screen');
    } catch {
      sentinel = null;
    }
  }

  function bindVisibilityListener(): void {
    if (listenerBound || typeof document === 'undefined') {
      return;
    }
    listenerBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && desired) {
        void requestLock();
      }
    });
  }

  async function acquire(): Promise<void> {
    desired = true;
    bindVisibilityListener();
    await requestLock();
  }

  async function release(): Promise<void> {
    desired = false;
    if (!sentinel) {
      return;
    }
    try {
      await sentinel.release();
    } catch {
      // Ignore release errors when document is already inactive.
    } finally {
      sentinel = null;
    }
  }

  return { acquire, release };
}
