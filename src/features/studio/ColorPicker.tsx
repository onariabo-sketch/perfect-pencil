import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  NUMBERED_PALETTE,
  hexToHsv,
  hsToWheel,
  hsvToHex,
  hsvToSpectrum,
  parseHex,
  spectrumToHsv,
  wheelToHs,
  type Hsv,
} from '../../core/studio/color';
import { MIN_OPACITY } from '../../core/studio/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { PICKER_VIEWS, loadPickerView, savePickerView, type PickerView } from '../../storage/preferences';
import styles from './ColorPicker.module.css';

interface Props {
  color: string;
  opacity: number;
  /** Colours used last, newest first. */
  recent: readonly string[];
  /** The button that opened the picker: the panel sits next to it, and a press on it is not «outside». */
  anchor: HTMLElement | null;
  onChange: (color: string, opacity: number) => void;
  onClose: () => void;
}

const P = t.studio.picker;
const pct = (n: number) => fill(P.percent, { n: String(Math.round(n * 100)) });

/**
 * Colour picker panel: numbered swatches, a colour wheel or the open spectrum
 * (the person picks the model), plus brightness, opacity and a typed code.
 * Changes apply at once, so the brush shows the colour while dragging.
 */
export function ColorPicker({ color, opacity, recent, anchor, onChange, onClose }: Props) {
  const [view, setView] = useState<PickerView>(loadPickerView);
  // Kept as HSV so hue and saturation survive at zero brightness or grey.
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(color));
  const [hexText, setHexText] = useState(color);
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // A colour set from outside (the page picker, a quick swatch) moves the controls.
  useEffect(() => {
    setHsv((cur) => (hsvToHex(cur) === color ? cur : hexToHsv(color)));
    setHexText(color);
  }, [color]);

  // Place the panel beside the button, inside the window.
  useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    const place = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const r = anchor?.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = r ? r.left : (vw - w) / 2;
      let top = r ? r.bottom + 8 : (vh - h) / 2;
      if (r && top + h > vh - 8) top = r.top - h - 8;
      left = Math.min(Math.max(8, left), Math.max(8, vw - w - 8));
      top = Math.min(Math.max(8, top), Math.max(8, vh - h - 8));
      setPos({ left, top });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor, view]);

  // Escape or a press outside closes the panel.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panel.current?.contains(target) || anchor?.contains(target)) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [anchor, onClose]);

  const choose = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next);
    setHexText(hex);
    onChange(hex, opacity);
  };
  const chooseHex = (hex: string) => {
    setHsv(hexToHsv(hex));
    setHexText(hex);
    onChange(hex, opacity);
  };

  const pickView = (v: PickerView) => {
    setView(v);
    savePickerView(v);
  };

  const hex = hsvToHex(hsv);
  const hexValid = parseHex(hexText) !== null;

  return (
    <div
      ref={panel}
      className={styles.panel}
      role="dialog"
      aria-label={P.title}
      style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}
    >
      <div className={styles.header}>
        <div className={styles.tabs} role="tablist" aria-label={P.views}>
          {PICKER_VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              className={`${styles.tab} ${view === v ? styles.tabOn : ''}`}
              onClick={() => pickView(v)}
            >
              {P[v]}
            </button>
          ))}
        </div>
        <button type="button" className={styles.close} aria-label={P.close} title={P.close} onClick={onClose}>
          ×
        </button>
      </div>

      {view === 'swatches' && <Swatches current={hex} onPick={chooseHex} />}
      {view === 'wheel' && <Wheel hsv={hsv} onChange={choose} />}
      {view === 'spectrum' && <Spectrum hsv={hsv} onChange={choose} />}

      <label className={styles.row}>
        <span className={styles.label}>{P.brightness}</span>
        <input
          type="range"
          className={styles.slider}
          min={0}
          max={100}
          value={Math.round(hsv.v * 100)}
          style={{ background: `linear-gradient(to right, #000, ${hsvToHex({ ...hsv, v: 1 })})` }}
          onChange={(e) => choose({ ...hsv, v: Number(e.target.value) / 100 })}
        />
        <span className={styles.value}>{pct(hsv.v)}</span>
      </label>
      <label className={styles.row} title={P.opacityHint}>
        <span className={styles.label}>{P.opacity}</span>
        <input
          type="range"
          className={`${styles.slider} ${styles.checker}`}
          min={Math.round(MIN_OPACITY * 100)}
          max={100}
          value={Math.round(opacity * 100)}
          style={{ ['--fade' as string]: `linear-gradient(to right, transparent, ${hex})` }}
          onChange={(e) => onChange(hex, Number(e.target.value) / 100)}
        />
        <span className={styles.value}>{pct(opacity)}</span>
      </label>

      <div className={styles.row}>
        <span className={`${styles.preview} ${styles.checkerBox}`} aria-hidden="true">
          <span style={{ background: hex, opacity }} />
        </span>
        <label className={styles.hex}>
          <span className={styles.label}>{P.hex}</span>
          <input
            type="text"
            className={`${styles.hexInput} ${hexValid ? '' : styles.invalid}`}
            value={hexText}
            maxLength={7}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={!hexValid}
            title={hexValid ? undefined : P.hexInvalid}
            onChange={(e) => {
              setHexText(e.target.value);
              const parsed = parseHex(e.target.value);
              if (parsed) chooseHex(parsed);
            }}
            onBlur={() => setHexText(hex)}
          />
        </label>
      </div>

      {recent.length > 0 && (
        <div className={styles.recent} role="group" aria-label={P.recent}>
          <span className={styles.label}>{P.recent}</span>
          {recent.map((c) => (
            <button
              key={c}
              type="button"
              className={`${styles.chip} ${c === hex ? styles.chipOn : ''}`}
              style={{ background: c }}
              title={c}
              aria-label={c}
              aria-pressed={c === hex}
              onClick={() => chooseHex(c)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** The traditional palette: 24 swatches, each with its number. */
function Swatches({ current, onPick }: { current: string; onPick: (hex: string) => void }) {
  return (
    <div className={styles.swatches} role="group" aria-label={P.swatches}>
      {NUMBERED_PALETTE.map((c, i) => {
        const label = fill(P.swatch, { n: String(i + 1), hex: c });
        const light = hexToHsv(c).v > 0.75 && hexToHsv(c).s < 0.45;
        return (
          <button
            key={c}
            type="button"
            className={`${styles.swatch} ${c === current ? styles.swatchOn : ''}`}
            style={{ background: c, color: light ? '#16161a' : '#ffffff' }}
            aria-label={label}
            aria-pressed={c === current}
            title={label}
            onClick={() => onPick(c)}
          >
            {i + 1}
          </button>
        );
      })}
    </div>
  );
}

/** Pointer drag inside an area, in 0–1 coordinates of that area. */
function useDrag(onMove: (x: number, y: number) => void) {
  const at = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onMove((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      at(e);
    },
    onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) at(e);
    },
  };
}

const STEP_HUE = 5;
const STEP = 0.05;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Circular colour wheel: angle is the hue, distance from the centre the saturation. */
function Wheel({ hsv, onChange }: { hsv: Hsv; onChange: (hsv: Hsv) => void }) {
  const drag = useDrag((x, y) => onChange({ ...wheelToHs(x * 2 - 1, y * 2 - 1), v: hsv.v }));
  const { dx, dy } = hsToWheel(hsv.h, hsv.s);
  const onKey = (e: KeyboardEvent) => {
    const keys: Record<string, Hsv> = {
      ArrowLeft: { ...hsv, h: (hsv.h + 360 - STEP_HUE) % 360 },
      ArrowRight: { ...hsv, h: (hsv.h + STEP_HUE) % 360 },
      ArrowUp: { ...hsv, s: clamp01(hsv.s + STEP) },
      ArrowDown: { ...hsv, s: clamp01(hsv.s - STEP) },
    };
    const next = keys[e.key];
    if (next) {
      e.preventDefault();
      onChange(next);
    }
  };
  return (
    <div className={styles.wheelBox}>
      <div
        className={styles.wheel}
        role="slider"
        tabIndex={0}
        aria-label={P.wheelLabel}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        aria-valuetext={hsvToHex(hsv)}
        onKeyDown={onKey}
        {...drag}
      >
        <div className={styles.dim} style={{ opacity: 1 - hsv.v }} />
        <span
          className={styles.marker}
          style={{ left: `${50 + dx * 50}%`, top: `${50 + dy * 50}%`, background: hsvToHex(hsv) }}
        />
      </div>
    </div>
  );
}

/** Open spectrum: every hue across, from white through the colour to black down. */
function Spectrum({ hsv, onChange }: { hsv: Hsv; onChange: (hsv: Hsv) => void }) {
  const drag = useDrag((x, y) => onChange(spectrumToHsv(x, y)));
  const { x, y } = hsvToSpectrum(hsv);
  const onKey = (e: KeyboardEvent) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-STEP_HUE / 360, 0],
      ArrowRight: [STEP_HUE / 360, 0],
      ArrowUp: [0, -STEP / 2],
      ArrowDown: [0, STEP / 2],
    };
    const m = moves[e.key];
    if (m) {
      e.preventDefault();
      onChange(spectrumToHsv(clamp01(x + m[0]), clamp01(y + m[1])));
    }
  };
  return (
    <div
      className={styles.spectrum}
      role="slider"
      tabIndex={0}
      aria-label={P.spectrumLabel}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(hsv.h)}
      aria-valuetext={hsvToHex(hsv)}
      onKeyDown={onKey}
      {...drag}
    >
      <span className={styles.marker} style={{ left: `${x * 100}%`, top: `${y * 100}%`, background: hsvToHex(hsv) }} />
    </div>
  );
}
