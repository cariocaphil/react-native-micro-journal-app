import { describe, expect, it, jest } from '@jest/globals';

import { createAppearancePersistenceQueue } from '@/theme/appearance-persistence-queue';

describe('createAppearancePersistenceQueue', () => {
  it('persists the latest preference when enqueues overlap', async () => {
    const saves: string[] = [];
    let releaseFirst: () => void = () => undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const save = jest.fn(async (preference: 'system' | 'light' | 'dark') => {
      if (preference === 'light') {
        await firstGate;
      }
      saves.push(preference);
      return true;
    });

    const queue = createAppearancePersistenceQueue(save);

    queue.enqueue('light');
    queue.enqueue('dark');

    releaseFirst();

    await Promise.resolve();
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(saves[saves.length - 1]).toBe('dark');
    expect(save).toHaveBeenCalledWith('dark');
  });

  it('continues after a failed save', async () => {
    const save = jest
      .fn<(preference: 'system' | 'light' | 'dark') => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    const queue = createAppearancePersistenceQueue(save);

    queue.enqueue('light');
    await new Promise((resolve) => setTimeout(resolve, 0));

    queue.enqueue('dark');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(save).toHaveBeenCalledWith('light');
    expect(save).toHaveBeenCalledWith('dark');
  });

  it('continues draining after a throwing save while another write is pending', async () => {
    let releaseFirst: () => void = () => undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let resolveDarkSaved: () => void = () => undefined;
    const darkSaved = new Promise<void>((resolve) => {
      resolveDarkSaved = resolve;
    });

    const save = jest.fn(async (preference: 'system' | 'light' | 'dark') => {
      if (preference === 'light') {
        await firstGate;
        throw new Error('disk full');
      }
      resolveDarkSaved();
      return true;
    });

    const queue = createAppearancePersistenceQueue(save);
    queue.enqueue('light');
    queue.enqueue('dark');

    releaseFirst();
    await darkSaved;

    expect(save).toHaveBeenCalledWith('dark');
  });
});
