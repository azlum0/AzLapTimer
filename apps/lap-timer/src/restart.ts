import type { BridgethingClient } from '@bridgething/client';
import { useEffect, useState } from 'react';

/** minutes to wait before each restart of one outage; the last repeats */
export const RESTART_WAITS_MINUTES = [2, 5, 15, 30, 60];
const COUNT_KEY = 'restart.count';

/** how long to wait with the link down, given how many restarts this outage has already had */
export function restartWaitMs(count: number, scale = 1): number {
  const minutes = RESTART_WAITS_MINUTES[Math.min(count, RESTART_WAITS_MINUTES.length - 1)]!;
  return minutes * 60_000 * scale;
}

/** `?restart=0.1` shortens every wait to a tenth, for trying it without sitting through minutes */
function waitScale(): number {
  const override = Number(new URLSearchParams(window.location.search).get('restart'));
  return override > 0 ? override : 1;
}

/**
 * Restarts the Car Thing while nothing is heard from the PC, and counts the seconds to it.
 *
 * On a powered hub the Car Thing stays up through a PC restart, and its USB side can stop answering: the PC's
 * firmware reaches it at power-on, then Windows never does. Only a restart of the Car Thing brings it back, and the
 * device reopens the app it was showing, so the lap timer comes straight back. Silence is the sign to go on, not the
 * daemon's capabilities: with the cable's link gone the daemon goes on believing the desktop app is there. A restart
 * cannot help while the PC is off or the desktop app is closed, so the waits grow, and the count is kept in the
 * device's store across restarts until the PC is heard again.
 */
export function useLinkRestart(client: BridgethingClient | null, silent: boolean): number | null {
  const [count, setCount] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!client) return;
    const read = () =>
      void client.store.get({ key: COUNT_KEY }).then(reply => reply.ok && setCount(Number(reply.response.value) || 0));
    if (client.connectionState === 'open') read();
    return client.on(event => {
      if (event.type === 'open') read();
    });
  }, [client]);

  useEffect(() => {
    if (!client || silent || !count) return;
    setCount(0);
    void client.store.delete({ key: COUNT_KEY });
  }, [client, silent, count]);

  useEffect(() => {
    setLeft(null);
    if (!client || !silent || count === null) return;
    const due = performance.now() + restartWaitMs(count, waitScale());
    let restarting = false;
    const tick = () => {
      const ms = due - performance.now();
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      // with the daemon out of reach too there is no one to ask, so wait for it
      if (ms > 0 || restarting || client.connectionState !== 'open') return;
      restarting = true;
      // noted first, so the next start knows this outage has already had a restart
      void client.store
        .put({ key: COUNT_KEY, value: String(count + 1) })
        .catch(() => {})
        .then(() => client.system.reboot());
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [client, silent, count]);

  return left;
}
