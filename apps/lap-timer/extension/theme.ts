// Az Dashboard (a SimHub plugin on the same PC) writes the LED theme it is showing here whenever it changes: the
// wheel's colours from ATSR Hub, or a theme picked in it. Only SimHub can see the wheel's colours, hence the file. It
// also says when its LEDs go to sleep and wake, for the screen to do the same.
const RELATIVE = 'AzDashboard/theme.json';

/** the file's text, or null with no Az Dashboard on this PC */
export function readThemeFile(): string | null {
  try {
    const base = Deno.env.get('LOCALAPPDATA');
    return base ? Deno.readTextFileSync(`${base}/${RELATIVE}`) : null;
  } catch {
    return null;
  }
}
