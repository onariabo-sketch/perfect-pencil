import { describe, expect, it } from 'vitest';
import { buildSamples } from '../samples';
import { backupFileName, createBackup, FORMAT_VERSION, parseBackup, serializeBackup, type ProjectBundle } from './format';

const [, manga, storyboard] = buildSamples({ storyboard: 'La última salida', manga: 'La isla', testScene: 'Escena de prueba' });
const bundle = (id: string, extra: Partial<ProjectBundle> = {}): ProjectBundle => ({
  project: { id, name: 'Ñandú: ¿qué?', discipline: 'storyboard', createdAt: 1, updatedAt: 2 },
  sourceText: storyboard!.source,
  storyboard: storyboard!.storyboard,
  copilot: { dismissed: ['abc'], consecutiveDismissals: 1, silenced: false },
  ...extra,
});
const now = new Date(2026, 11, 6, 15, 30);
const FIRST = 'Capa 1';

describe('backup format', () => {
  it('round-trips through JSON unchanged', () => {
    const backup = createBackup([bundle('a'), bundle('b', { narrative: manga!.narrative, storyboard: undefined })], now);
    const parsed = parseBackup(serializeBackup(backup), FIRST);
    expect(parsed).toEqual({ ok: true, backup: JSON.parse(JSON.stringify(backup)) });
    expect(backup.formatVersion).toBe(FORMAT_VERSION);
    expect(backup.exportedAt).toBe(now.toISOString());
  });

  it("keeps a project's language and drops one this app doesn't know", () => {
    const known = bundle('a');
    known.project = { ...known.project, locale: 'es-CL' };
    const unknown = JSON.parse(JSON.stringify(bundle('b')));
    unknown.project.locale = 'xx-YY';
    const text = serializeBackup({ ...createBackup([known], now), projects: [known, unknown] });
    const parsed = parseBackup(text, FIRST);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.backup.projects[0]!.project.locale).toBe('es-CL');
    expect('locale' in parsed.backup.projects[1]!.project).toBe(false);
    expect(parsed.backup.projects[1]!.project.name).toBe('Ñandú: ¿qué?');
  });

  it('rejects a project language that is not text', () => {
    const b = JSON.parse(JSON.stringify(bundle('a')));
    b.project.locale = 7;
    expect(parseBackup(serializeBackup({ ...createBackup([], now), projects: [b] }), FIRST)).toEqual({
      ok: false,
      error: 'invalid',
    });
  });

  it('rejects text that is not JSON or not a backup', () => {
    expect(parseBackup('{ roto', FIRST)).toEqual({ ok: false, error: 'notJson' });
    expect(parseBackup('[1,2]', FIRST)).toEqual({ ok: false, error: 'notBackup' });
    expect(parseBackup('{"format":"otra-app","formatVersion":1}', FIRST)).toEqual({ ok: false, error: 'notBackup' });
  });

  it('still reads version 1 files (no drawing)', () => {
    const file = { ...createBackup([bundle('a')], now), formatVersion: 1 };
    const parsed = parseBackup(JSON.stringify(file), FIRST);
    expect(parsed.ok).toBe(true);
  });

  it('carries the Scene Studio drawing and rejects a broken one', () => {
    const drawing = {
      width: 2100,
      height: 2970,
      strokes: [
        { id: 's1', tool: 'brush', color: '#c0392b', size: 6, pressure: true, points: [{ x: 1, y: 2, p: 0.5, t: 0 }] },
      ],
    };
    const ok = parseBackup(serializeBackup(createBackup([bundle('a', { drawing } as never)], now)), FIRST);
    // A version 2 drawing (no layers) comes back as one layer named "Capa 1".
    expect(ok.ok && ok.backup.projects[0]?.drawing).toEqual({
      width: 2100,
      height: 2970,
      layers: [{ id: 'layer-1', name: FIRST, visible: true, locked: false, opacity: 1, strokes: drawing.strokes }],
      activeLayerId: 'layer-1',
    });
    const broken = { ...drawing, strokes: [{ ...drawing.strokes[0], tool: 'lasso' }] };
    const bad = parseBackup(serializeBackup(createBackup([bundle('a', { drawing: broken } as never)], now)), FIRST);
    expect(bad).toEqual({ ok: false, error: 'invalid' });
  });

  it('carries scene and shot sheets (still version 3) and rejects broken ones', () => {
    const blank = {
      width: 2100,
      height: 2970,
      layers: [{ id: 'l1', name: FIRST, visible: true, locked: false, opacity: 1, strokes: [] }],
      activeLayerId: 'l1',
    };
    const sheets = { 'scene:a': { drawing: blank, inked: true, updatedAt: 3 }, 'shot:b': { drawing: blank, inked: false, updatedAt: 4 } };
    const ok = parseBackup(serializeBackup(createBackup([bundle('a', { sheets })], now)), FIRST);
    expect(ok.ok && ok.backup.formatVersion).toBe(3);
    expect(ok.ok && ok.backup.projects[0]?.sheets).toEqual(sheets);
    // A file without sheets (every older v3 file) is still valid.
    const none = parseBackup(serializeBackup(createBackup([bundle('a')], now)), FIRST);
    expect(none.ok && 'sheets' in none.backup.projects[0]!).toBe(false);
    const bad = parseBackup(
      serializeBackup(createBackup([bundle('a', { sheets: { 'page:a': sheets['scene:a'] } } as never)], now)),
      FIRST,
    );
    expect(bad).toEqual({ ok: false, error: 'invalid' });
  });

  it("keeps Tantō's muted kinds and usage, and reads states without them", () => {
    const withPrefs = bundle('a', {
      copilot: {
        dismissed: [],
        consecutiveDismissals: 0,
        silenced: false,
        muted: ['flatTension'],
        usage: { missingBeats: { used: 2, dismissed: 1 } },
      },
    });
    const parsed = parseBackup(serializeBackup(createBackup([withPrefs, bundle('b')], now)), FIRST);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(parsed.backup.projects[0]!.copilot.muted).toEqual(['flatTension']);
    expect(parsed.backup.projects[0]!.copilot.usage).toEqual({ missingBeats: { used: 2, dismissed: 1 } });
    expect(parsed.backup.projects[1]!.copilot.muted).toBeUndefined();
    const bad = JSON.parse(JSON.stringify(withPrefs));
    bad.copilot.usage = { missingBeats: { used: 'x', dismissed: 1 } };
    expect(parseBackup(JSON.stringify({ ...createBackup([withPrefs], now), projects: [bad] }), FIRST)).toEqual({
      ok: false,
      error: 'invalid',
    });
  });

  it('rejects unknown versions', () => {
    const file = { ...createBackup([bundle('a')], now), formatVersion: 4 };
    expect(parseBackup(JSON.stringify(file), FIRST)).toEqual({ ok: false, error: 'unknownVersion' });
  });

  it('rejects broken structures and empty files', () => {
    const base = createBackup([bundle('a')], now);
    const broken = (mutate: (b: ProjectBundle) => unknown) =>
      parseBackup(JSON.stringify({ ...base, projects: [mutate(structuredClone(bundle('a')))] }), FIRST);
    expect(broken((b) => ({ ...b, project: { ...b.project, discipline: 'novela' } }))).toEqual({ ok: false, error: 'invalid' });
    expect(broken((b) => ({ ...b, sourceText: 42 }))).toEqual({ ok: false, error: 'invalid' });
    expect(broken((b) => { b.storyboard!.scenes[0]!.shots[0]!.duration = -1; return b; })).toEqual({ ok: false, error: 'invalid' });
    expect(broken((b) => ({ ...b, narrative: { templateId: 'x', scenes: [] } }))).toEqual({ ok: false, error: 'invalid' });
    expect(broken((b) => ({ ...b, copilot: undefined }))).toEqual({ ok: false, error: 'invalid' });
    expect(parseBackup(JSON.stringify({ ...base, projects: [bundle('a'), bundle('a')] }), FIRST)).toEqual({ ok: false, error: 'invalid' });
    expect(parseBackup(JSON.stringify({ ...base, projects: [] }), FIRST)).toEqual({ ok: false, error: 'empty' });
  });

  it('builds plain ASCII file names', () => {
    expect(backupFileName('Ñandú: ¿qué? / Cap. 1', now)).toBe('perfect-pencil-nandu-que-cap-1-2026-12-06.json');
    expect(backupFileName('???', now)).toBe('perfect-pencil-proyecto-2026-12-06.json');
  });
});
