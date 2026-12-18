import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReadingDirection } from '../../core/studio/panels';
import { addSnapshot, videoName, type RecordMode, type Snapshot, type TimelapseLength } from '../../core/studio/recording';
import type { Drawing, Stroke } from '../../core/studio/types';
import { PageRecorder, recordableType } from './pageRecorder';

export type RecorderPhase = 'idle' | 'recording' | 'making' | 'done';
export type RecorderProblem = 'unsupported' | 'nothing' | 'failed' | null;

export interface RecordedVideo {
  url: string;
  file: File;
  mode: RecordMode;
}

export interface CanvasRecorder {
  /** False when this browser can't film a canvas. */
  supported: boolean;
  mode: RecordMode;
  setMode: (m: RecordMode) => void;
  length: TimelapseLength;
  setLength: (s: TimelapseLength) => void;
  phase: RecorderPhase;
  /** Seconds since recording began. */
  elapsed: number;
  /** Changes kept for the timelapse so far. */
  changes: number;
  /** 0–1 while a timelapse is being made. */
  progress: number;
  video: RecordedVideo | null;
  problem: RecorderProblem;
  start: () => void;
  stop: () => void;
  /** Stops making a timelapse, or drops a finished video. */
  discard: () => void;
  /** Feed for DrawingCanvas: strokes being drawn now. */
  onLive: (strokes: readonly Stroke[]) => void;
}

/**
 * Records the page while the artist draws: in real time (filmed as it
 * happens, live strokes included) or as a timelapse (every change kept, the
 * video made at the end). Nothing is saved with the project; the video is
 * downloaded or shared from the panel.
 */
export function useCanvasRecorder(drawing: Drawing, direction: ReadingDirection): CanvasRecorder {
  const type = useMemo(recordableType, []);
  const [mode, setMode] = useState<RecordMode>('timelapse');
  const [length, setLength] = useState<TimelapseLength>(30);
  const [phase, setPhase] = useState<RecorderPhase>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [changes, setChanges] = useState(0);
  const [progress, setProgress] = useState(0);
  const [video, setVideo] = useState<RecordedVideo | null>(null);
  const [problem, setProblem] = useState<RecorderProblem>(null);

  const rec = useRef<PageRecorder | null>(null);
  const snaps = useRef<Snapshot[]>([]);
  const began = useRef(0);
  const live = useRef<{ phase: RecorderPhase; mode: RecordMode; pending: readonly Stroke[] | null; frame: number }>({
    phase: 'idle',
    mode: 'timelapse',
    pending: null,
    frame: 0,
  });
  live.current.phase = phase;
  live.current.mode = mode;

  // Every change of the drawing: filmed now, or kept for the timelapse.
  useEffect(() => {
    if (phase !== 'recording') return;
    if (mode === 'realtime') rec.current?.paint(drawing);
    else {
      snaps.current = addSnapshot(snaps.current, drawing, performance.now() - began.current);
      setChanges(snaps.current.length - 1);
    }
  }, [drawing, phase, mode]);

  useEffect(() => {
    if (phase !== 'recording') return;
    const id = window.setInterval(() => setElapsed((performance.now() - began.current) / 1000), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Leaving the studio drops a recording in progress and frees the video.
  useEffect(
    () => () => {
      rec.current?.dispose();
      rec.current = null;
    },
    [],
  );
  useEffect(() => () => {
    if (video) URL.revokeObjectURL(video.url);
  }, [video]);

  const onLive = useCallback((strokes: readonly Stroke[]) => {
    const l = live.current;
    if (l.phase !== 'recording' || l.mode !== 'realtime') return;
    l.pending = strokes;
    // At most one repaint per screen frame, however fast the pen reports.
    if (l.frame) return;
    l.frame = requestAnimationFrame(() => {
      l.frame = 0;
      if (l.pending) rec.current?.paintLive(l.pending);
      l.pending = null;
    });
  }, []);

  const finish = (blob: Blob, m: RecordMode) => {
    const name = videoName(m, new Date(), blob.type || type || 'video/mp4');
    const file = new File([blob], name, { type: blob.type || 'video/mp4' });
    setVideo({ url: URL.createObjectURL(file), file, mode: m });
    setPhase('done');
  };

  const start = () => {
    setProblem(null);
    if (!type) {
      setProblem('unsupported');
      return;
    }
    if (video) setVideo(null);
    began.current = performance.now();
    setElapsed(0);
    setChanges(0);
    try {
      if (mode === 'realtime') {
        rec.current = new PageRecorder(type, direction);
        rec.current.paint(drawing);
        rec.current.start();
      } else {
        snaps.current = [{ t: 0, drawing }];
      }
      setPhase('recording');
    } catch {
      rec.current?.dispose();
      rec.current = null;
      setProblem('failed');
    }
  };

  const stop = async () => {
    if (phase !== 'recording' || !type) return;
    const m = mode;
    try {
      if (m === 'realtime') {
        const r = rec.current;
        if (!r) return;
        const blob = await r.stop();
        r.dispose();
        rec.current = null;
        finish(blob, m);
        return;
      }
      const list = snaps.current;
      snaps.current = [];
      if (list.length < 2) {
        setProblem('nothing');
        setPhase('idle');
        return;
      }
      setProgress(0);
      setPhase('making');
      const r = new PageRecorder(type, direction);
      rec.current = r;
      const blob = await r.timelapse(list, length, setProgress);
      const cancelled = rec.current !== r;
      r.dispose();
      if (cancelled) return;
      rec.current = null;
      finish(blob, m);
    } catch {
      rec.current?.dispose();
      rec.current = null;
      setProblem('failed');
      setPhase('idle');
    }
  };

  const discard = () => {
    if (phase === 'making') {
      const r = rec.current;
      rec.current = null;
      r?.cancel();
    }
    setVideo(null);
    setProblem(null);
    setPhase('idle');
  };

  return {
    supported: !!type,
    mode,
    setMode,
    length,
    setLength,
    phase,
    elapsed,
    changes,
    progress,
    video,
    problem,
    start,
    stop: () => void stop(),
    discard,
    onLive,
  };
}
