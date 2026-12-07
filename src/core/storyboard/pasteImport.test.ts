import { describe, expect, it } from 'vitest';
import { FOUNDER_SCENE_2 } from '../screenplay/fixtures';
import { decodeText } from '../textFile';
import { buildStoryboard } from './build';
import { shotCount } from './edit';

/** What a shot list looks like, without the random ids. */
function outline(text: string) {
  const result = buildStoryboard(text);
  if (result.kind !== 'ok') return result.kind;
  return result.storyboard.scenes.map((s) => ({
    heading: s.heading,
    shots: s.shots.map((sh) => (sh.kind === 'dialogue' ? `dialogue:${sh.lines.map((l) => l.character).join('+')}` : sh.kind)),
  }));
}

function utf16le(text: string, bom = true): Uint8Array {
  const bytes = new Uint8Array((bom ? 2 : 0) + text.length * 2);
  let i = 0;
  if (bom) {
    bytes[i++] = 0xff;
    bytes[i++] = 0xfe;
  }
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    bytes[i++] = code & 0xff;
    bytes[i++] = code >> 8;
  }
  return bytes.slice(0, i);
}

function windows1252(text: string): Uint8Array {
  // The scene only uses Latin-1 characters plus “ ”, which Windows-1252 maps to 0x93/0x94.
  return Uint8Array.from([...text], (ch) => (ch === '“' ? 0x93 : ch === '”' ? 0x94 : ch.charCodeAt(0)));
}

describe('founder scene 2: pasting and importing give the same shots', () => {
  const pasted = outline(FOUNDER_SCENE_2);

  it('breaks the pasted scene into shots', () => {
    const result = buildStoryboard(FOUNDER_SCENE_2);
    expect(result.kind).toBe('ok');
    if (result.kind === 'ok') expect(shotCount(result.storyboard)).toBe(25);
  });

  it('gives the same shots from a UTF-8 .txt with Windows line endings', () => {
    const bytes = new TextEncoder().encode(`﻿${FOUNDER_SCENE_2.replace(/\n/g, '\r\n')}`);
    expect(outline(decodeText(bytes))).toEqual(pasted);
  });

  it('gives the same shots from a Windows-1252 .txt', () => {
    expect(outline(decodeText(windows1252(FOUNDER_SCENE_2)))).toEqual(pasted);
  });

  it('gives the same shots from a UTF-16 .txt (Word "Unicode text")', () => {
    expect(outline(decodeText(utf16le(FOUNDER_SCENE_2.replace(/\n/g, '\r\n'))))).toEqual(pasted);
  });
});
