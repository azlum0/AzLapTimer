import { describe, expect, test } from 'bun:test';
import { RESTART_WAITS_MINUTES, restartWaitMs } from '../src/restart';

describe('restartWaitMs', () => {
  test('the first restart of an outage comes after two minutes', () => {
    expect(restartWaitMs(0)).toBe(2 * 60_000);
  });

  test('later restarts wait longer, then settle on the last wait', () => {
    const waits = [0, 1, 2, 3, 4, 5, 20].map(count => restartWaitMs(count) / 60_000);
    expect(waits).toEqual([2, 5, 15, 30, 60, 60, 60]);
    expect(RESTART_WAITS_MINUTES.at(-1)).toBe(60);
  });

  test('a scale shortens every wait for trying it out', () => {
    expect(restartWaitMs(1, 0.1)).toBe(30_000);
  });
});
