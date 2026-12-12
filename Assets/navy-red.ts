// Navy and red: a deep navy field with a red glow slanting across it and a low yellow sun in the
// corner, and red and yellow dashes charging up the slant. They charge harder with the car's speed.

export interface AnimationData {
  time: number; // seconds since the animation started
  dt: number; // seconds since the previous frame
  width: number; // 800
  height: number; // 480
  live: boolean; // true while the car is being driven
  speed: number; // km/h, 0 when not driving
  delta: number | null; // seconds vs reference lap, negative = ahead, null = nothing to compare
  colours: { background: string; text: string; faster: string; slower: string }; // CSS colours
  theme: readonly string[]; // the wheel theme's colours while it is on the background, else empty
}

/** how far everything leans, in radians; negative rises to the right */
const SLANT = -0.5;
/** long enough to cover the screen corner to corner once it is turned */
const SPAN = 1100;
const HALF = SPAN / 2;

const DASHES = 44;
// the wheel theme: while it is on, data.theme holds a few '#rrggbb' colours and this background draws in them
type Rgb = [number, number, number];
const hexRgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const rgba = (c: Rgb, alpha = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`;
/** part of the way to white */
const paler = (c: Rgb, f: number): Rgb => [c[0] + (255 - c[0]) * f, c[1] + (255 - c[1]) * f, c[2] + (255 - c[2]) * f];
/** the same hue lit as brightly as it goes, as a wheel's led shows it */
const lit = (c: Rgb): Rgb => {
  const top = Math.max(c[0], c[1], c[2], 1);
  return [(c[0] * 255) / top, (c[1] * 255) / top, (c[2] * 255) / top];
};
/** the theme's colour nearest f (0 to 1) along it; never a mix, which between two far colours turns muddy */
const themeAt = (theme: readonly string[], f: number): Rgb =>
  hexRgb(theme[Math.round(Math.max(0, Math.min(1, f)) * (theme.length - 1))]);

// in the theme: the field in its first colour, the band and dashes in its last, the sun and a few dashes its middle
let red = 'rgb(232, 28, 58)';
let yellow = 'rgb(255, 206, 0)';
let paintedFor: string | null = null;

// each dash: how far along the slant it is, which lane it runs in, and how it looks
const along = new Float32Array(DASHES);
const lane = new Float32Array(DASHES);
const long = new Float32Array(DASHES);
const thick = new Float32Array(DASHES);
const rush = new Float32Array(DASHES);
const glow = new Float32Array(DASHES);
const isYellow = new Uint8Array(DASHES);

let ready = false;
let navy: HTMLCanvasElement | null = null;
let band: HTMLCanvasElement | null = null;
let sun: HTMLCanvasElement | null = null;
let beat = 0;

function small(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')!];
}

function relane(i: number): void {
  lane[i] = (Math.random() - 0.5) * 620;
  long[i] = 50 + Math.random() * 190;
  thick[i] = 2 + Math.random() * 6;
  rush[i] = 120 + Math.random() * 300;
  glow[i] = 0.2 + Math.random() * 0.45;
  isYellow[i] = Math.random() < 0.3 ? 1 : 0;
}

/** the still parts are painted once, small, and stretched onto the screen each frame; again when the theme changes */
function paint(w: number, h: number, theme: readonly string[]): void {
  paintedFor = theme.join();
  const themed = theme.length > 0;
  const field: Rgb = themed ? lit(themeAt(theme, 0)) : [16, 40, 110];
  const stripe: Rgb = themed ? lit(themeAt(theme, 1)) : [232, 28, 58];
  const glow: Rgb = themed ? lit(themeAt(theme, 0.5)) : [255, 190, 0];
  red = rgba(stripe);
  yellow = themed ? rgba(glow) : 'rgb(255, 206, 0)';

  let ctx: CanvasRenderingContext2D;
  [navy, ctx] = small(w / 4, h / 4);
  const deep = (f: number): Rgb => [field[0] * f, field[1] * f, field[2] * f];
  const wash = ctx.createLinearGradient(0, 0, navy.width, navy.height * 0.5);
  wash.addColorStop(0, themed ? rgba(deep(0.4), 0.8) : 'rgba(16, 40, 110, 0.8)');
  wash.addColorStop(0.55, themed ? rgba(deep(0.3), 0.5) : 'rgba(14, 30, 86, 0.5)');
  wash.addColorStop(1, themed ? rgba(deep(0.2), 0.3) : 'rgba(30, 14, 52, 0.3)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, navy.width, navy.height);

  [band, ctx] = small(1, 64);
  const across = ctx.createLinearGradient(0, 0, 0, 64);
  across.addColorStop(0, rgba(stripe, 0));
  across.addColorStop(0.5, rgba(stripe, 0.34));
  across.addColorStop(1, rgba(stripe, 0));
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, 1, 64);

  [sun, ctx] = small(128, 128);
  const disc = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  disc.addColorStop(0, themed ? rgba(paler(glow, 0.2), 0.44) : 'rgba(255, 214, 40, 0.44)');
  disc.addColorStop(0.45, themed ? rgba(glow, 0.36) : 'rgba(255, 190, 0, 0.36)');
  disc.addColorStop(0.5, themed ? rgba(glow, 0.16) : 'rgba(255, 150, 0, 0.16)');
  disc.addColorStop(1, themed ? rgba(glow, 0) : 'rgba(255, 110, 0, 0)');
  ctx.fillStyle = disc;
  ctx.fillRect(0, 0, 128, 128);
}

function setUp(): void {
  ready = true;
  for (let i = 0; i < DASHES; i++) {
    relane(i);
    along[i] = (Math.random() - 0.5) * SPAN;
  }
}

export function draw(ctx: CanvasRenderingContext2D, data: AnimationData): void {
  const { width: w, height: h, colours } = data;
  if (!ready) setUp();
  const theme = data.theme ?? [];
  if (theme.join() !== paintedFor) paint(w, h, theme);

  ctx.fillStyle = colours.background;
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(navy!, 0, 0, w, h);

  const pace = Math.min(Math.max(data.speed, 0), 300) / 300;
  const drive = 0.35 + 1.9 * pace;
  beat += data.dt;

  // the sun sits low in the corner, behind everything that moves, and breathes slowly
  const size = 380 * (1 + 0.035 * Math.sin(beat * 0.8));
  ctx.drawImage(sun!, w * 0.95 - size / 2, h * 0.97 - size / 2, size, size);

  // turn the page so the slanted parts can be drawn level
  ctx.translate(w / 2, h / 2);
  ctx.rotate(SLANT);
  ctx.drawImage(band!, -HALF, 30, SPAN, 170);

  for (let i = 0; i < DASHES; i++) {
    along[i] += rush[i] * drive * data.dt;
    if (along[i] - long[i] > HALF) {
      relane(i);
      along[i] = -HALF;
    }
    ctx.globalAlpha = glow[i];
    ctx.fillStyle = isYellow[i] ? yellow : red;
    ctx.fillRect(along[i] - long[i], lane[i], long[i], thick[i]);
    // a brighter head on each dash, so it reads as moving even in a still frame
    ctx.globalAlpha = Math.min(glow[i] + 0.3, 1);
    ctx.fillRect(along[i] - 10, lane[i], 10, thick[i]);
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
