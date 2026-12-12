import { useEffect, useRef } from 'react';
import type { AnimationData, Draw } from './animations';
import type { Colours } from './colours';
import type { Frame } from './shared/protocol';

const WIDTH = 800;
const HEIGHT = 480;
/** half the display's refresh rate: smooth enough behind the numbers, and it leaves the processor for them */
const FRAME_MS = 1000 / 30;

/**
 * Runs an animation on a canvas behind the timing screens. The animation is someone else's code,
 * so a frame that throws stops the animation and leaves the timer running. With a tint, a layer over the canvas
 * recolours it, keeping the animation's light and dark, so any background takes the PC's theme. The compositor does
 * that blend; done on the canvas each frame, it held the device to 15 fps behind backgrounds drawn in lines.
 */
export function Background({ draw, frame, colours }: { draw: Draw; frame: Frame | null; colours: Colours }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // the loop outlives any one render, so it reads what is current through these
  const latest = useRef({ frame, colours });
  latest.current = { frame, colours };

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const started = performance.now();
    let last = started;
    let request = 0;
    const tick = (now: number) => {
      request = requestAnimationFrame(tick);
      if (now - last < FRAME_MS - 2) return;
      const { frame, colours } = latest.current;
      const data: AnimationData = {
        time: (now - started) / 1000,
        dt: Math.min((now - last) / 1000, 0.1),
        width: WIDTH,
        height: HEIGHT,
        live: frame?.live ?? false,
        speed: frame?.live ? frame.speed * 3.6 : 0,
        delta: frame?.live ? frame.delta : null,
        colours: { background: colours.screen, text: colours.fg, faster: colours.faster, slower: colours.slower },
        theme: [...colours.tint],
      };
      last = now;
      try {
        ctx.save();
        draw(ctx, data);
        ctx.restore();
      } catch (error) {
        cancelAnimationFrame(request);
        ctx.restore();
        ctx.clearRect(0, 0, WIDTH, HEIGHT);
        console.error('the background animation failed and has been stopped', error);
      }
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [draw]);

  const { tint } = colours;
  return (
    <>
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} className="pointer-events-none absolute inset-0" />
      {tint.length > 0 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: tint.length === 1 ? tint[0] : `linear-gradient(90deg, ${tint.join(', ')})`,
            mixBlendMode: 'color',
          }}
        />
      )}
    </>
  );
}
