import { describe, expect, test } from 'bun:test';
import { Runtime } from '../extension/core.ts';
import { lastLedTurn, NO_THEME, parseTheme, type Outbound } from '../src/shared/protocol.ts';
import { coloursInUse, smoothStops, themePalette } from '../src/colours.ts';
import type { Scheme } from '../src/settings.ts';

describe('parseTheme', () => {
  test("reads Az Dashboard's file", () => {
    expect(parseTheme('{"stops":["#800080","#FF0000","#FF8C00"],"wheel":true}')).toEqual({
      t: 'theme',
      stops: ['#800080', '#ff0000', '#ff8c00'],
      wheel: true,
    });
  });

  test('anything else is no theme', () => {
    for (const text of [null, '', 'nope', '{}', '{"stops":[]}', '{"stops":["red"]}', '{"stops":["#12345"]}', '[1]'])
      expect(parseTheme(text)).toEqual(NO_THEME);
  });
});

describe('lastLedTurn', () => {
  const colours = '"stops":["#FF00D4","#00E5FF"],"zones":true,"wheel":true';

  test("reads the latest turn in Az Dashboard's file, by the stamp that goes with it", () => {
    const asleep = `{${colours},"asleep":true,"sleptAt":"2026-12-16T21:04:11.1234567+11:00","wokeAt":null}`;
    expect(lastLedTurn(asleep)).toEqual({
      asleep: true,
      stamp: '2026-12-16T21:04:11.1234567+11:00',
      at: Date.UTC(2026, 11, 16, 10, 4, 11, 123),
    });
    const awake = `{${colours},"asleep":false,"sleptAt":"2026-12-16T21:04:11+11:00","wokeAt":"2026-12-16T21:30:00+11:00"}`;
    expect(lastLedTurn(awake)?.stamp).toBe('2026-12-16T21:30:00+11:00');
    // the colours are read the same with the sleep beside them
    expect(parseTheme(asleep).stops).toEqual(['#ff00d4', '#00e5ff']);
  });

  test('no turn yet, a file from before them, or a stamp that is not a time, is none', () => {
    for (const text of [
      null,
      'nope',
      `{${colours}}`,
      `{${colours},"asleep":false,"sleptAt":null,"wokeAt":null}`,
      `{${colours},"asleep":true,"sleptAt":"soon","wokeAt":null}`,
    ])
      expect(lastLedTurn(text)).toBeNull();
  });
});

describe('coloursInUse', () => {
  const stops = ['#800080', '#ff0000', '#ff8c00'];
  const classic: Scheme = {
    label: 'Classic',
    screen: '#060809',
    fg: '#efefef',
    faster: '#2fe36d',
    slower: '#ff4136',
    ledOff: '#17191b',
  };

  test('background takes the middle stop for lines and hands the backgrounds the palette', () => {
    const colours = coloursInUse(classic, 'background', stops);
    expect(colours.accent).toBe('#ff0000');
    expect(colours.palette).toEqual(stops);
    expect([colours.faster, colours.slower]).toEqual([classic.faster, classic.slower]);
  });

  test('a wheel lit the same both ends gets the colour furthest from its first for behind', () => {
    const wheel = ['#800080', '#aa0055', '#ff0000', '#ff8c00', '#ff7400', '#ff0000', '#aa0055', '#800080'];
    const colours = coloursInUse(classic, 'delta', wheel);
    expect([colours.faster, colours.slower]).toEqual(['#ff00ff', '#ff8c00']);
  });

  test('colours too close together leave the delta alone', () => {
    const colours = coloursInUse(classic, 'delta', ['#ff0000', '#ee1010']);
    expect([colours.faster, colours.slower]).toEqual([classic.faster, classic.slower]);
  });

  test('delta takes the first for ahead and the furthest from it for behind', () => {
    const colours = coloursInUse(classic, 'delta', stops);
    expect([colours.faster, colours.slower]).toEqual(['#ff00ff', '#ff8c00']);
    expect(colours.accent).toBeNull();
    expect(colours.palette).toEqual([]);
  });

  test('one colour cannot tell ahead from behind, so the delta keeps the scheme', () => {
    const colours = coloursInUse(classic, 'both', ['#ff0000']);
    expect([colours.faster, colours.slower]).toEqual([classic.faster, classic.slower]);
    expect(colours.accent).toBe('#ff0000');
  });

  test('no theme, or off, changes nothing', () => {
    for (const colours of [coloursInUse(classic, 'both', []), coloursInUse(classic, 'off', stops)]) {
      expect(colours).toMatchObject({ faster: classic.faster, slower: classic.slower, accent: null, palette: [] });
    }
  });
});

describe('Runtime', () => {
  test('sends the theme when it changes and to a screen saying hello', async () => {
    let file: string | null = null;
    const sent: Outbound[] = [];
    const runtime = new Runtime(
      {
        log() {},
        emit: message => void sent.push(message),
        watched: () => true,
        loadBest: () => null,
        saveBest() {},
        saveRefMode() {},
        readTheme: () => file,
      },
      [],
    );
    const themes = () => sent.filter(message => message.t === 'theme');

    file = '{"stops":["#16d5e5","#1e6bff"],"wheel":false}';
    runtime.start();
    await Bun.sleep(50);
    expect(themes()).toEqual([{ t: 'theme', stops: ['#16d5e5', '#1e6bff'], wheel: false }]);

    // a change in the file reaches the screen within about half a second
    file = '{"stops":["#ff0000","#ffc906"],"wheel":true}';
    await Bun.sleep(650);
    expect(themes().at(-1)).toEqual({ t: 'theme', stops: ['#ff0000', '#ffc906'], wheel: true });

    const replies: Outbound[] = [];
    runtime.command({ t: 'hello' }, message => void replies.push(message));
    runtime.stop();
    expect(replies.filter(message => message.t === 'theme')).toEqual([themes().at(-1)]);
  });
});

describe('Runtime LED turns', () => {
  test('sends each turn once as it happens, and never one heard late', async () => {
    const colours = '"stops":["#ff00d4","#00e5ff"],"zones":true,"wheel":true';
    const file = (asleep: boolean, at: Date) =>
      `{${colours},"asleep":${asleep},"sleptAt":"${at.toISOString()}","wokeAt":"${at.toISOString()}"}`;
    // asleep since a minute ago, as when the extension starts or the screen comes back to the app
    let text: string | null = file(true, new Date(Date.now() - 60_000));
    const sent: Outbound[] = [];
    const runtime = new Runtime(
      {
        log() {},
        emit: message => void sent.push(message),
        watched: () => true,
        loadBest: () => null,
        saveBest() {},
        saveRefMode() {},
        readTheme: () => text,
      },
      [],
    );
    const turns = () => sent.filter(message => message.t === 'leds');

    runtime.start();
    await Bun.sleep(50);
    expect(turns()).toEqual([]);

    text = file(false, new Date());
    await Bun.sleep(650);
    expect(turns()).toEqual([{ t: 'leds', asleep: false }]);

    text = file(true, new Date());
    await Bun.sleep(1200);
    // once, though the file is read again and again
    expect(turns()).toEqual([
      { t: 'leds', asleep: false },
      { t: 'leds', asleep: true },
    ]);
    // a turn changes nothing about the colours, so the screen is not sent them again
    expect(sent.filter(message => message.t === 'theme')).toHaveLength(1);

    // a screen saying hello is not told of the leds: a turn it missed is not one to follow
    const replies: Outbound[] = [];
    runtime.command({ t: 'hello' }, message => void replies.push(message));
    runtime.stop();
    expect(replies.filter(message => message.t === 'leds')).toEqual([]);
  });
});

describe('smoothStops', () => {
  test('a wheel alternating led by led becomes a mirrored gradient, near shades merged', () => {
    const wheel =
      '121f9e 142396 17278f 1a2c87 ffc906 cc1e4a ffc906 cc1e4a ffc906 cc1e4a ffc906 1a2c87 17278f 142396 121f9e'
        .split(' ')
        .map(stop => `#${stop}`);
    expect(smoothStops(wheel)).toEqual(['#121f9e', '#ffc906', '#cc1e4a', '#ffc906', '#121f9e']);
  });

  test('a theme that does not mirror keeps its order', () => {
    expect(smoothStops(['#800080', '#ff0000', '#ff8c00'])).toEqual(['#800080', '#ff0000', '#ff8c00']);
  });

  test('the backgrounds get each colour once, in the order it first appears', () => {
    const wheel = [
      '#ffffff',
      '#16588e',
      '#ffffff',
      '#16588e',
      '#e7222e',
      '#16588e',
      '#e7222e',
      '#16588e',
      '#ffffff',
      '#16588e',
      '#ffffff',
    ];
    expect(themePalette(wheel)).toEqual(['#ffffff', '#16588e', '#e7222e']);
  });

  test('one colour stays one colour', () => {
    expect(smoothStops(['#ff0000', '#ff0000', '#ff0000'])).toEqual(['#ff0000']);
  });
});
