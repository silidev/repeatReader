import { describe, it, vi } from 'vitest';
import { forcePwaUpdate, type PwaRegistrationLike } from '../src/pwaUpdate';
import { assertEquals } from './testUtils';

const FILE_PATH = import.meta.url;

describe('forcePwaUpdate', () => {
  it('returns offline without clearing caches or reloading when offline', async () => {
    const name = 'returns offline without clearing caches or reloading when offline';
    const clearCaches = vi.fn(async () => undefined);
    const reload = vi.fn();

    const result = await forcePwaUpdate({
      isOnline: () => false,
      getRegistrations: async () => [],
      clearCaches,
      reload
    });

    assertEquals(result, 'offline', name, FILE_PATH);
    assertEquals(clearCaches.mock.calls.length, 0, name, FILE_PATH);
    assertEquals(reload.mock.calls.length, 0, name, FILE_PATH);
  });

  it('updates, skips waiting, unregisters, clears caches, and reloads when online', async () => {
    const name = 'updates, skips waiting, unregisters, clears caches, and reloads when online';
    const postMessage = vi.fn();
    const update = vi.fn(async () => undefined);
    const unregister = vi.fn(async () => true);
    const clearCaches = vi.fn(async () => undefined);
    const reload = vi.fn();

    const reg: PwaRegistrationLike = {
      waiting: { postMessage },
      update,
      unregister
    };

    const result = await forcePwaUpdate({
      isOnline: () => true,
      getRegistrations: async () => [reg],
      clearCaches,
      reload
    });

    assertEquals(result, 'updated', name, FILE_PATH);
    assertEquals(update.mock.calls.length, 1, name, FILE_PATH);
    assertEquals(postMessage.mock.calls[0]?.[0], { type: 'SKIP_WAITING' }, name, FILE_PATH);
    assertEquals(unregister.mock.calls.length, 1, name, FILE_PATH);
    assertEquals(clearCaches.mock.calls.length, 1, name, FILE_PATH);
    assertEquals(reload.mock.calls.length, 1, name, FILE_PATH);
  });
});
