import { describe, expect, it } from 'vitest';
import { extractScenes } from '../narrative/extract';
import { storyboardByParagraphs } from '../storyboard/build';
import { stripNotes, toggleNote } from './notes';
import { parseScreenplay, parseScreenplayDetailed } from './parser';

const SCRIPT = 'INT. CASA - DÍA\n\nAna entra.\n\nRevisar el ritmo aquí.\nOjo con la luz.\n\nANA: Hola.';

describe('toggleNote', () => {
  it('wraps the whole lines touched by the selection', () => {
    const start = SCRIPT.indexOf('ritmo');
    const end = SCRIPT.indexOf('luz');
    const edit = toggleNote(SCRIPT, start, end);
    expect(edit.text).toBe(
      'INT. CASA - DÍA\n\nAna entra.\n\n[NOTA]\nRevisar el ritmo aquí.\nOjo con la luz.\n[/NOTA]\n\nANA: Hola.',
    );
    expect(edit.text.slice(edit.selectionStart, edit.selectionEnd)).toBe(
      '[NOTA]\nRevisar el ritmo aquí.\nOjo con la luz.\n[/NOTA]',
    );
  });

  it('removes the markers when run again inside the note', () => {
    const once = toggleNote(SCRIPT, SCRIPT.indexOf('ritmo'), SCRIPT.indexOf('luz'));
    const twice = toggleNote(once.text, once.text.indexOf('Ojo'), once.text.indexOf('Ojo'));
    expect(twice.text).toBe(SCRIPT);
  });

  it('keeps text written next to a marker when removing it', () => {
    const text = 'A\n[NOTA] revisar ritmo [/NOTA]\nB';
    expect(toggleNote(text, 5, 5).text).toBe('A\nrevisar ritmo\nB');
  });

  it('marks the current line when nothing is selected', () => {
    const pos = SCRIPT.indexOf('entra');
    expect(toggleNote(SCRIPT, pos, pos).text).toContain('[NOTA]\nAna entra.\n[/NOTA]');
  });
});

describe('note blocks are never script', () => {
  const marked = SCRIPT.replace('Revisar el ritmo aquí.\nOjo con la luz.', '[NOTA]\nRevisar el ritmo aquí.\nOjo con la luz.\n[/NOTA]');

  it('are skipped by the parser', () => {
    expect(parseScreenplay(marked)[0]?.elements).toEqual([
      { kind: 'action', text: 'Ana entra.' },
      { kind: 'dialogue', line: { character: 'ANA', text: 'Hola.' } },
    ]);
  });

  it('do not count as notes after the end, and the script restarts after them', () => {
    const r = parseScreenplayDetailed('INT. A - DÍA\n\nAna sale.\n\nFADE OUT.\n\n[nota] comentario [/nota]');
    expect(r.ignoredAfterEnd).toBe(0);
  });

  it('accept a one-line note and the English marker', () => {
    expect(parseScreenplay('INT. A - DÍA\n\n[NOTE] check [/NOTE]\n\nAna sale.')[0]?.elements).toEqual([
      { kind: 'action', text: 'Ana sale.' },
    ]);
  });

  it('are left out when splitting by paragraphs, in both engines', () => {
    const text = 'Idea uno.\n\n[NOTA]\nNo es parte de la obra.\n[/NOTA]\n\nIdea dos.';
    expect(stripNotes(text)).toBe('Idea uno.\n\n\nIdea dos.');
    const shots = storyboardByParagraphs(text).scenes.flatMap((s) => s.shots.map((sh) => sh.kind === 'dialogue' ? '' : sh.text));
    expect(shots).toEqual(['Idea uno.', 'Idea dos.']);
    expect(extractScenes(text).map((s) => s.summary)).toEqual(['Idea uno.', 'Idea dos.']);
  });
});
