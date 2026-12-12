import type { Scheme } from './settings';

/** what the PC's colour theme (Az Dashboard's, usually the wheel's own) is put on */
export const WHEEL_THEMES = ['off', 'background', 'delta', 'both'] as const;
export type WheelTheme = (typeof WHEEL_THEMES)[number];

export interface Colours extends Scheme {
  /** the theme colour lines and edges take, null for the stylesheet's own */
  accent: string | null;
  /** the theme's colours for the moving backgrounds to draw in; empty for their own */
  palette: readonly string[];
}

/** closer than this (rgb, 0 to 441) and ahead and behind would be hard to tell apart */
const DELTA_APART = 120;

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function apart(a: string, b: string): number {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(...x.map((v, i) => v - y[i]!));
}

/**
 * The theme's colours for ahead and behind: its first, and the one furthest from that. A wheel lit symmetrically
 * starts and ends on the same colour, so the last would not do. Null when nothing is far enough apart.
 */
export function deltaPair(stops: readonly string[]): [faster: string, slower: string] | null {
  const first = stops[0];
  if (!first) return null;
  let slower = first;
  for (const stop of stops) if (apart(first, stop) > apart(first, slower)) slower = stop;
  return apart(first, slower) >= DELTA_APART ? [first, slower] : null;
}

const hex = (channels: number[]) => `#${channels.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** the same hue at full brightness, as an led shows it; a dark purple digit on a dark screen is hard to read */
export function fullBright(colour: string): string {
  const channels = rgb(colour);
  const top = Math.max(...channels);
  return top === 0 ? colour : hex(channels.map(v => (v * 255) / top));
}

const isDark = (colour: string) => Math.max(...rgb(colour)) < 128;

/** closer than this and two theme colours count as one shade in a gradient */
const SAME_SHADE = 48;

const isMirrored = (stops: readonly string[]) =>
  stops.length > 2 && stops.every((stop, i) => stop === stops[stops.length - 1 - i]);

/**
 * The theme's colours, each once, in the order they first appear, with near shades merged. A wheel's colours come one
 * per led and often alternate (yellow, red, yellow, red), and a wheel lit the same from both ends repeats itself, so
 * this is what the moving backgrounds draw in.
 */
export function themePalette(stops: readonly string[]): string[] {
  const half = isMirrored(stops) ? stops.slice(0, Math.ceil(stops.length / 2)) : stops;
  const palette: string[] = [];
  for (const stop of half) if (!palette.some(kept => apart(kept, stop) < SAME_SHADE)) palette.push(stop);
  return palette;
}

/** the palette as a gradient across the screen, mirrored when the wheel is */
export function smoothStops(stops: readonly string[]): string[] {
  const palette = themePalette(stops);
  return isMirrored(stops) && palette.length > 1 ? [...palette, ...palette.slice(0, -1).reverse()] : palette;
}

/** The scheme with the PC's theme put where the setting says. */
export function coloursInUse(picked: Scheme, wheel: WheelTheme, stops: readonly string[]): Colours {
  const onBackground = stops.length > 0 && (wheel === 'background' || wheel === 'both');
  const pair = wheel === 'delta' || wheel === 'both' ? deltaPair(stops) : null;
  return {
    ...picked,
    faster: pair ? (isDark(picked.screen) ? fullBright(pair[0]) : pair[0]) : picked.faster,
    slower: pair ? (isDark(picked.screen) ? fullBright(pair[1]) : pair[1]) : picked.slower,
    accent: onBackground ? stops[Math.floor(stops.length / 2)]! : null,
    palette: onBackground ? themePalette(stops) : [],
  };
}

const mixed = (colour: string, percent: number) => `color-mix(in srgb, ${colour} ${percent}%, transparent)`;

/** every other colour in the theme is mixed from these, so setting them on the root recolours the lot */
export function applyColours(colours: Colours): void {
  const root = document.documentElement.style;
  root.setProperty('--color-screen', colours.screen);
  root.setProperty('--color-bg', colours.screen);
  root.setProperty('--color-fg', colours.fg);
  root.setProperty('--color-off-white', colours.fg);
  root.setProperty('--color-faster', colours.faster);
  root.setProperty('--color-slower', colours.slower);
  root.setProperty('--color-led-off', colours.ledOff);
  const lines = { '--color-accent': 100, '--color-rule': 30, '--color-rule-strong': 45, '--color-edge': 65 };
  for (const [name, percent] of Object.entries(lines)) {
    if (colours.accent) root.setProperty(name, percent === 100 ? colours.accent : mixed(colours.accent, percent));
    else root.removeProperty(name);
  }
}
