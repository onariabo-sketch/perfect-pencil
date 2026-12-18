import { clock, TIMELAPSE_LENGTHS, type RecordMode } from '../../core/studio/recording';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import type { CanvasRecorder } from './useCanvasRecorder';
import styles from './Studio.module.css';
import own from './Recorder.module.css';

const R = t.studio.recorder;
const MODES: readonly RecordMode[] = ['timelapse', 'realtime'];

type ShareNavigator = Navigator & { canShare?: (data: { files: File[] }) => boolean };

/** Shares the video (on the iPad: Save to Photos or Files). False when sharing files isn't possible. */
function canShareFile(file: File): boolean {
  const nav = navigator as ShareNavigator;
  return typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] });
}

function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** The recorder panel: mode, length, start and stop, and the finished video. */
export function RecorderControls({ recorder, onClose, floating }: { recorder: CanvasRecorder; onClose: () => void; floating?: boolean }) {
  const r = recorder;
  return (
    <div
      className={`${floating ? styles.layer0Card : styles.layer0Bar} ${floating ? styles.figureCard : ''}`}
      role="toolbar"
      aria-label={R.label}
      data-canvas-ui
    >
      {r.phase === 'idle' && (
        <>
          <div className={styles.group} role="group" aria-label={R.mode}>
            <span>{R.mode}</span>
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                className={`${styles.tool} ${r.mode === m ? styles.active : ''}`}
                aria-pressed={r.mode === m}
                title={R.modeHints[m]}
                onClick={() => r.setMode(m)}
              >
                {R.modes[m]}
              </button>
            ))}
          </div>
          {r.mode === 'timelapse' && (
            <div className={styles.group} role="group" aria-label={R.length}>
              <span>{R.length}</span>
              {TIMELAPSE_LENGTHS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`${styles.tool} ${r.length === s ? styles.active : ''}`}
                  aria-pressed={r.length === s}
                  onClick={() => r.setLength(s)}
                >
                  {R.lengths[s]}
                </button>
              ))}
            </div>
          )}
          <span className={styles.layer0Direction}>{R.modeHints[r.mode]}</span>
          <button type="button" className={`${styles.tool} ${styles.active}`} onClick={r.start} disabled={!r.supported}>
            <span className={own.dot} aria-hidden="true" />
            {R.start}
          </button>
        </>
      )}
      {r.phase === 'recording' && (
        <>
          <span role="status">
            <span className={own.dot} aria-hidden="true" />
            {fill(R.recording, { time: clock(r.elapsed) })}
            {r.mode === 'timelapse' && ` · ${fill(R.changes, { n: String(r.changes) })}`}
          </span>
          <span className={styles.layer0Direction}>{R.keepDrawing}</span>
          <button type="button" className={`${styles.tool} ${styles.active}`} onClick={r.stop}>
            {R.stop}
          </button>
        </>
      )}
      {r.phase === 'making' && (
        <>
          <span role="status">{fill(R.making, { pct: String(Math.round(r.progress * 100)) })}</span>
          <button type="button" className={styles.tool} onClick={r.discard}>
            {R.cancel}
          </button>
        </>
      )}
      {r.phase === 'done' && r.video && (
        <>
          <span>{R.ready}</span>
          <video className={own.preview} src={r.video.url} controls playsInline muted />
          <div className={styles.group}>
            {canShareFile(r.video.file) && (
              <button
                type="button"
                className={`${styles.tool} ${styles.active}`}
                title={R.shareHint}
                onClick={() => {
                  const file = r.video!.file;
                  void navigator.share({ files: [file], title: file.name }).catch(() => undefined);
                }}
              >
                {R.share}
              </button>
            )}
            <button type="button" className={styles.tool} onClick={() => download(r.video!.url, r.video!.file.name)}>
              {R.download}
            </button>
            <button type="button" className={`${styles.tool} ${styles.danger}`} onClick={r.discard}>
              {R.discard}
            </button>
          </div>
        </>
      )}
      {!r.supported && <span className={styles.layer0Direction}>{R.unsupported}</span>}
      {r.problem && r.problem !== 'unsupported' && <span className={styles.layer0Direction} role="alert">{R[r.problem]}</span>}
      {r.phase !== 'making' && (
        <button type="button" className={styles.tool} onClick={onClose}>
          {R.close}
        </button>
      )}
    </div>
  );
}

/** Small «● Grabando 1:23» over the canvas while the panel is closed. */
export function RecordingBadge({ recorder, onOpen }: { recorder: CanvasRecorder; onOpen: () => void }) {
  if (recorder.phase !== 'recording' && recorder.phase !== 'making') return null;
  const text =
    recorder.phase === 'recording'
      ? fill(R.recording, { time: clock(recorder.elapsed) })
      : fill(R.making, { pct: String(Math.round(recorder.progress * 100)) });
  return (
    <button type="button" className={own.badge} onClick={onOpen} aria-label={fill(R.badge, { time: clock(recorder.elapsed) })} data-canvas-ui>
      <span className={own.dot} aria-hidden="true" />
      {text}
    </button>
  );
}
