import type { CopilotState } from '../copilot/stealth';
import { TEMPLATE_IDS } from '../narrative/templates';
import type { Narrative, NarrativeScene } from '../narrative/types';
import { isLocale } from '../../i18n';
import { isDiscipline, MAX_PROJECT_NAME_LENGTH, type Project } from '../project';
import type { DialogueLine } from '../screenplay/types';
import type { Drawing } from '../studio/types';
import { normalizeDrawing } from '../studio/layers';
import { isSceneSheets, normalizeSheets, type SceneSheets } from '../studio/sheets';
import { isAnyDrawing } from '../studio/validate';
import { CAMERA_MOVES, SHOT_TYPES, type Shot, type Storyboard, type StoryboardScene } from '../storyboard/types';

/**
 * Backup file format. Bump FORMAT_VERSION on any incompatible change and keep a
 * reader for older versions; unknown versions are rejected, never guessed.
 *
 * v1: text, shots, scenes and Tantō state. v2 adds the Scene Studio drawing
 * (optional, so every v1 file is also a valid v2 file). v3 stores the drawing
 * as layers; v1–v2 drawings are read as one layer. A project may carry an
 * optional `locale` (any version); one this app doesn't know is dropped so the
 * project follows the general preference. Since task 1.2 a project may also
 * carry optional `sheets` (one drawing per scene or shot); older v3 readers
 * simply ignore them.
 */
export const FORMAT_VERSION = 3;
export const SUPPORTED_VERSIONS: readonly number[] = [1, 2, 3];
export const FORMAT_ID = 'perfect-pencil-backup';

/** Everything that belongs to one project. */
export interface ProjectBundle {
  project: Project;
  sourceText: string;
  storyboard?: Storyboard;
  narrative?: Narrative;
  drawing?: Drawing;
  /** Scene and shot sheets ("Dibujar esta escena"). */
  sheets?: SceneSheets;
  copilot: CopilotState;
}

export interface BackupFile {
  format: typeof FORMAT_ID;
  formatVersion: number;
  /** ISO 8601. */
  exportedAt: string;
  projects: ProjectBundle[];
}

export function createBackup(projects: ProjectBundle[], now: Date): BackupFile {
  return { format: FORMAT_ID, formatVersion: FORMAT_VERSION, exportedAt: now.toISOString(), projects };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

export type BackupError = 'notJson' | 'notBackup' | 'unknownVersion' | 'invalid' | 'empty';

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; error: BackupError };

/**
 * Parses and fully validates a backup file before anything is written. Drawings
 * from older versions come back with their strokes in one layer named
 * `firstLayerName`.
 */
export function parseBackup(text: string, firstLayerName: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'notJson' };
  }
  if (!isObject(data) || data.format !== FORMAT_ID) return { ok: false, error: 'notBackup' };
  if (typeof data.formatVersion !== 'number' || !SUPPORTED_VERSIONS.includes(data.formatVersion)) {
    return { ok: false, error: 'unknownVersion' };
  }
  if (typeof data.exportedAt !== 'string' || !Array.isArray(data.projects)) return { ok: false, error: 'invalid' };
  if (data.projects.length === 0) return { ok: false, error: 'empty' };
  if (!data.projects.every(isBundle)) return { ok: false, error: 'invalid' };
  const ids = data.projects.map((b) => (b as ProjectBundle).project.id);
  if (new Set(ids).size !== ids.length) return { ok: false, error: 'invalid' };
  const backup = data as unknown as BackupFile;
  const projects = backup.projects.map((b) => {
    const bundle = { ...b, project: withKnownLocale(b.project) };
    const withDrawing = bundle.drawing ? { ...bundle, drawing: normalizeDrawing(bundle.drawing, firstLayerName) } : bundle;
    return withDrawing.sheets ? { ...withDrawing, sheets: normalizeSheets(withDrawing.sheets, firstLayerName) } : withDrawing;
  });
  return { ok: true, backup: { ...backup, projects } };
}

/** ASCII file name: perfect-pencil-<name>-YYYY-MM-DD.json */
export function backupFileName(label: string, now: Date): string {
  const slug =
    label
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50)
      .replace(/-+$/, '') || 'proyecto';
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `perfect-pencil-${slug}-${date}.json`;
}

// --- validation -------------------------------------------------------------

type Obj = Record<string, unknown>;

const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isOptional = <T>(v: unknown, check: (x: unknown) => x is T) => v === undefined || check(v);
const isArrayOf = <T>(v: unknown, check: (x: unknown) => x is T): v is T[] => Array.isArray(v) && v.every(check);
const oneOf = (list: readonly string[]) => (v: unknown) => isString(v) && list.includes(v);

function withKnownLocale(project: Project): Project {
  if (project.locale === undefined || isLocale(project.locale)) return project;
  const { locale: _unknown, ...rest } = project;
  return rest;
}

function isProject(v: unknown): v is Project {
  return (
    isObject(v) &&
    isString(v.id) &&
    v.id.length > 0 &&
    isString(v.name) &&
    v.name.trim().length > 0 &&
    v.name.length <= MAX_PROJECT_NAME_LENGTH &&
    isDiscipline(v.discipline) &&
    isOptional(v.locale, isString) &&
    isNumber(v.createdAt) &&
    isNumber(v.updatedAt)
  );
}

function isDialogueLine(v: unknown): v is DialogueLine {
  return (
    isObject(v) &&
    isString(v.character) &&
    isString(v.text) &&
    isOptional(v.extension, isString) &&
    isOptional(v.parenthetical, isString)
  );
}

function isShot(v: unknown): v is Shot {
  return (
    isObject(v) &&
    isString(v.id) &&
    oneOf(['action', 'dialogue', 'silent', 'insert'])(v.kind) &&
    oneOf(SHOT_TYPES)(v.shotType) &&
    oneOf(CAMERA_MOVES)(v.camera) &&
    isNumber(v.duration) &&
    v.duration > 0 &&
    isString(v.text) &&
    isArrayOf(v.lines, isDialogueLine)
  );
}

function isStoryboardScene(v: unknown): v is StoryboardScene {
  return isObject(v) && isString(v.id) && (v.heading === null || isString(v.heading)) && isArrayOf(v.shots, isShot);
}

function isStoryboard(v: unknown): v is Storyboard {
  return isObject(v) && isArrayOf(v.scenes, isStoryboardScene);
}

function isScene(v: unknown): v is NarrativeScene {
  return (
    isObject(v) &&
    isString(v.id) &&
    isString(v.title) &&
    isString(v.summary) &&
    isNumber(v.tension) &&
    v.tension >= 0 &&
    v.tension <= 10 &&
    isOptional(v.beatId, isString)
  );
}

function isNarrative(v: unknown): v is Narrative {
  return isObject(v) && oneOf(TEMPLATE_IDS)(v.templateId) && isArrayOf(v.scenes, isScene);
}

const isRuleUsage = (v: unknown): boolean => isObject(v) && isNumber(v.used) && isNumber(v.dismissed);

function isCopilotState(v: unknown): v is CopilotState {
  return (
    isObject(v) &&
    isArrayOf(v.dismissed, isString) &&
    isNumber(v.consecutiveDismissals) &&
    typeof v.silenced === 'boolean' &&
    isOptional(v.muted, (m): m is string[] => isArrayOf(m, isString)) &&
    (v.usage === undefined || (isObject(v.usage) && Object.values(v.usage).every(isRuleUsage)))
  );
}

function isBundle(v: unknown): v is ProjectBundle {
  return (
    isObject(v) &&
    isProject(v.project) &&
    isString(v.sourceText) &&
    isOptional(v.storyboard, isStoryboard) &&
    isOptional(v.narrative, isNarrative) &&
    isOptional(v.drawing, isAnyDrawing) &&
    isOptional(v.sheets, isSceneSheets) &&
    isCopilotState(v.copilot)
  );
}
