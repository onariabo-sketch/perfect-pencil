import { useEffect, useRef } from 'react';
import { layoutPanels, type ReadingDirection } from '../../core/studio/panels';
import { sheetStatus, type SceneSheet } from '../../core/studio/sheets';
import { isTall, type PageSize } from '../../core/studio/templates';
import type { Drawing } from '../../core/studio/types';
import { t } from '../../i18n';
import { LayerStack } from './render';
import styles from './Thumbnail.module.css';

const MIN_THUMB_STROKE_PX = 1.2;
/** A webtoon strip is too long for a card: only its top, this many widths long, is shown. */
const STRIP_THUMB_RATIO = 1.5;

/** Thumbnail height in CSS px for a page of this shape. */
const thumbHeight = (page: PageSize, width: number) =>
  Math.round(width * (isTall(page) ? STRIP_THUMB_RATIO : page.height / page.width));

/**
 * A small picture of a drawing, painted from its vector strokes (nothing is
 * stored as an image). `width` is in CSS pixels; the height follows the page
 * (a webtoon strip shows only its top).
 */
export function Thumbnail({
  drawing,
  width,
  direction = 'ltr',
}: {
  drawing: Drawing;
  width: number;
  direction?: ReadingDirection;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const height = thumbHeight(drawing, width);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const view = { scale: width / drawing.width, x: 0, y: 0 };
    // At this size a fine line would vanish: every stroke gets at least ~1 CSS px.
    const minSize = MIN_THUMB_STROKE_PX / view.scale;
    const thick: Drawing = {
      ...drawing,
      layers: drawing.layers.map((l) => ({
        ...l,
        strokes: l.strokes.map((s) => (s.size >= minSize ? s : { ...s, size: minSize })),
      })),
    };
    const stack = new LayerStack();
    stack.resize(canvas.width, canvas.height);
    const overlay = drawing.layer0
      ? {
          panels: layoutPanels(drawing.layer0, drawing, direction),
          editing: false,
          selected: null,
          cuts: [],
          labels: new Map<string, string>(),
          direction,
          margin: drawing.layer0.margin,
        }
      : undefined;
    stack.rebuild(thick, view, dpr, overlay);
    stack.compose(ctx);
  }, [drawing, width, height, direction]);

  return (
    <canvas
      ref={ref}
      className={styles.thumb}
      style={{ width, height }}
      role="img"
      aria-label={t.studio.sheet.thumbnail}
    />
  );
}

/**
 * Thumbnail, status and the "Dibujar esta escena / este plano" button shown on
 * a scene or shot card in the Vault.
 */
export function SheetPreview({
  sheet,
  label,
  width,
  page,
  direction,
  onDraw,
}: {
  sheet: SceneSheet | undefined;
  /** Button text. */
  label: string;
  width: number;
  /** Format of a sheet not drawn yet (shape of the empty placeholder). */
  page: PageSize;
  direction?: ReadingDirection;
  onDraw: () => void;
}) {
  const status = sheetStatus(sheet);
  return (
    <div className={styles.preview}>
      {status === 'notStarted' || !sheet ? (
        <span className={styles.blank} style={{ width, height: thumbHeight(page, width) }} aria-hidden="true" />
      ) : (
        <Thumbnail drawing={sheet.drawing} width={width} direction={direction} />
      )}
      <div className={styles.side}>
        <StatusBadge status={status} />
        <button type="button" className={styles.draw} onClick={onDraw}>
          {label}
        </button>
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: ReturnType<typeof sheetStatus> }) {
  return (
    <span className={`${styles.badge} ${styles[status]}`} title={t.studio.sheet.statusLabel}>
      {t.studio.sheet.status[status]}
    </span>
  );
}
