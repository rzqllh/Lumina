import { act } from '@testing-library/react';
import { defaultScheduler, notifyManager } from '@tanstack/react-query';

/** Flush immediate mocked query results and React effects without waiting on host timers.
 * Use only for settled fixture actions; tests for pending states keep their real scheduling.
 */
export async function settleFixture<T>(action: () => T): Promise<T> {
  notifyManager.setScheduler(queueMicrotask);
  try {
    let result!: T;
    await act(async () => {
      result = action();
    });
    return result;
  } finally {
    notifyManager.setScheduler(defaultScheduler);
  }
}
