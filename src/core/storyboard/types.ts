import type { DialogueLine } from '../screenplay/types';

export type ShotType = 'wide' | 'medium' | 'closeUp' | 'extremeCloseUp' | 'overTheShoulder';
export const SHOT_TYPES: readonly ShotType[] = ['wide', 'medium', 'closeUp', 'extremeCloseUp', 'overTheShoulder'];

export type CameraMove = 'static' | 'pan' | 'tilt' | 'dolly' | 'zoom';
export const CAMERA_MOVES: readonly CameraMove[] = ['static', 'pan', 'tilt', 'dolly', 'zoom'];

/** action / dialogue come from the script; silent / insert are native nodes. */
export type ShotKind = 'action' | 'dialogue' | 'silent' | 'insert';

export interface Shot {
  id: string;
  kind: ShotKind;
  shotType: ShotType;
  camera: CameraMove;
  /** Estimated duration in seconds (0.5 s steps). */
  duration: number;
  /** Description for action, silent and insert shots. */
  text: string;
  /** Speech for dialogue shots (several lines when merged). */
  lines: DialogueLine[];
}

export interface StoryboardScene {
  id: string;
  heading: string | null;
  shots: Shot[];
}

export interface Storyboard {
  scenes: StoryboardScene[];
  /** Fingerprint of the source text it was generated from (to notice later edits). */
  sourceFingerprint?: string;
}
