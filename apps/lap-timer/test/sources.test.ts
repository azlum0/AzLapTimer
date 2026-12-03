import { describe, expect, test } from 'bun:test';
import { SourceManager } from '../extension/sources/index.ts';
import type { SourceFactory } from '../extension/sources/types.ts';
import type { Sample } from '../src/shared/protocol.ts';

/** a sim whose memory stays open, as it does while another program such as simhub holds it */
function heldOpen() {
  const sim = { ticks: 0, opened: 0 };
  const factory: SourceFactory = {
    name: 'Test',
    open() {
      sim.opened++;
      return {
        poll: (): Sample => ({
          sim: 'Test',
          track: 't',
          trackId: 't',
          car: 'c',
          carId: 'c',
          trackLength: 3000,
          sessionTime: sim.ticks / 60,
          live: true,
          inPit: false,
          lapDist: 0.5,
          lapTime: 40,
          lastLapTime: -1,
          speed: 50,
          lapValid: true,
        }),
        pulse: () => sim.ticks,
        close() {},
      };
    },
  };
  return { sim, factory };
}

function run(manager: SourceManager, from: number, to: number, each?: () => void) {
  let last: Sample | null = null;
  for (let now = from; now <= to; now += 16) {
    each?.();
    last = manager.poll(now);
  }
  return last;
}

describe('a sim that stops moving', () => {
  test('a pause shows as not driving, and driving again picks up', () => {
    const { sim, factory } = heldOpen();
    const manager = new SourceManager([factory], () => {});
    expect(run(manager, 0, 2000, () => sim.ticks++)?.live).toBe(true);
    expect(run(manager, 2016, 10_000)?.live).toBe(false);
    expect(manager.activeName).toBe('Test');
    expect(run(manager, 10_016, 10_200, () => sim.ticks++)?.live).toBe(true);
  });

  test('one that stands still for a minute is let go, and not taken back until it moves', () => {
    const { sim, factory } = heldOpen();
    const logs: string[] = [];
    const manager = new SourceManager([factory], message => logs.push(message));
    run(manager, 0, 2000, () => sim.ticks++);
    expect(run(manager, 2016, 70_000)).toBeNull();
    expect(manager.activeName).toBeNull();
    expect(run(manager, 70_016, 80_000)).toBeNull();
    expect(manager.activeName).toBeNull();
    expect(logs.filter(line => line === 'reading Test')).toHaveLength(1);

    sim.ticks++;
    expect(run(manager, 80_016, 82_000, () => sim.ticks++)?.live).toBe(true);
    expect(manager.activeName).toBe('Test');
  });
});
