import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useRef, useState } from 'react';
import { activeLayer, canAddLayer, canRemoveLayer } from '../../core/studio/layers';
import { TEMPLATE_IDS, type PageTemplateId } from '../../core/studio/templates';
import {
  BLEND_MODES,
  MAX_LAYER_NAME_LENGTH,
  MAX_LAYERS,
  NEUTRAL_ADJUST,
  type BlendMode,
  type Drawing,
  type Layer,
  type LayerAdjust,
} from '../../core/studio/types';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import type { DrawingState } from './useDrawing';
import styles from './LayersPanel.module.css';

type Actions = Pick<
  DrawingState,
  'addLayer' | 'removeLayer' | 'renameLayer' | 'moveLayer' | 'setVisible' | 'setLocked' | 'setOpacity' | 'setBlend' | 'setAdjust' | 'setClipped' | 'selectLayer'
>;

interface Props {
  drawing: Drawing;
  actions: Actions;
  /** Show the note that Capa Cero sits above every layer. */
  paneling: boolean;
  /** Page format: its template (undefined for an unknown size) and whether the page is still blank enough to change it. */
  page: { template: PageTemplateId | undefined; canChange: boolean; onChange: (id: PageTemplateId) => void };
  /** Tablet mode: the panel is a drawer with a close button. */
  onClose?: () => void;
  /** Edge the drawer opens from (away from the floating bar). */
  side?: 'left' | 'right';
}

const L = t.studio.layers;

/** Whether this browser can tint a layer (Canvas `filter`; missing in older Safari). */
const canAdjust = () => typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype;

/** The three colour sliders: range and how each value reads. */
const ADJUST_SLIDERS: { key: keyof LayerAdjust; min: number; max: number; label: string; value: (n: number) => string }[] = [
  { key: 'hue', min: -180, max: 180, label: L.hue, value: (n) => fill(L.hueValue, { n: String(n) }) },
  { key: 'saturation', min: 0, max: 200, label: L.saturation, value: (n) => fill(L.opacityValue, { n: String(n) }) },
  { key: 'brightness', min: 0, max: 200, label: L.brightness, value: (n) => fill(L.opacityValue, { n: String(n) }) },
];

/** Layers panel: top layer first. Pick, show/hide, lock, reorder, rename, opacity, add and delete. */
export function LayersPanel({ drawing, actions, paneling, page, onClose, side = 'right' }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const current = activeLayer(drawing);
  const topFirst = [...drawing.layers].reverse();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const session = useRef(0);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    actions.moveLayer(String(active.id), drawing.layers.findIndex((l) => l.id === over.id));
  };

  const full = !canAddLayer(drawing);

  return (
    <section className={[styles.panel, onClose ? styles.drawer : '', onClose && side === 'left' ? styles.drawerLeft : ''].join(' ')} aria-label={L.title} data-canvas-ui>
      <header className={styles.header}>
        <h2 className={styles.title}>{L.title}</h2>
        <span className={styles.count}>
          {fill(L.count, { n: String(drawing.layers.length), max: String(MAX_LAYERS) })}
        </span>
        <span className={styles.spacer} />
        {onClose && (
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label={L.close} title={L.close}>
            ✕
          </button>
        )}
      </header>

      <PageFormat drawing={drawing} page={page} />

      <button
        type="button"
        className={styles.add}
        onClick={actions.addLayer}
        disabled={full}
        title={full ? fill(L.full, { max: String(MAX_LAYERS) }) : L.add}
      >
        + {L.add}
      </button>
      {full && <p className={styles.note}>{fill(L.full, { max: String(MAX_LAYERS) })}</p>}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={topFirst.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          <ul className={styles.list}>
            {topFirst.map((layer) => (
              <LayerRow
                key={layer.id}
                layer={layer}
                active={layer.id === current.id}
                onSelect={() => {
                  actions.selectLayer(layer.id);
                  setConfirmRemove(false);
                  setRenaming(false);
                }}
                onVisible={() => actions.setVisible(layer.id, !layer.visible)}
                onLocked={() => actions.setLocked(layer.id, !layer.locked)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      <div className={styles.details} aria-label={L.active}>
        {renaming ? (
          <RenameForm
            name={current.name}
            onSave={(name) => {
              actions.renameLayer(current.id, name);
              setRenaming(false);
            }}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <strong className={styles.activeName}>{current.name}</strong>
        )}
        <label className={styles.opacity}>
          <span>{L.opacity}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(current.opacity * 100)}
            onPointerDown={() => (session.current += 1)}
            onKeyDown={() => (session.current += 1)}
            onChange={(e) =>
              actions.setOpacity(current.id, Number(e.target.value) / 100, `opacity-${current.id}-${session.current}`)
            }
          />
          <span className={styles.value}>{fill(L.opacityValue, { n: String(Math.round(current.opacity * 100)) })}</span>
        </label>
        <label className={styles.opacity}>
          <span>{L.blend}</span>
          <select
            value={current.blend ?? 'normal'}
            onChange={(e) => actions.setBlend(current.id, e.target.value as BlendMode)}
          >
            {BLEND_MODES.map((m) => (
              <option key={m} value={m}>
                {L.blendModes[m]}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.opacity} title={L.clipHint}>
          <input
            type="checkbox"
            className={styles.check}
            checked={!!current.clipped}
            onChange={(e) => actions.setClipped(current.id, e.target.checked)}
          />
          <span>{L.clip}</span>
        </label>
        <fieldset className={styles.adjust}>
          <legend>{L.adjust}</legend>
          {ADJUST_SLIDERS.map(({ key, min, max, label, value }) => {
            const adjust = current.adjust ?? NEUTRAL_ADJUST;
            return (
              <label key={key} className={styles.opacity}>
                <span>{label}</span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={1}
                  value={adjust[key]}
                  onPointerDown={() => (session.current += 1)}
                  onKeyDown={() => (session.current += 1)}
                  onChange={(e) =>
                    actions.setAdjust(
                      current.id,
                      { ...adjust, [key]: Number(e.target.value) },
                      `adjust-${current.id}-${session.current}`,
                    )
                  }
                />
                <span className={styles.value}>{value(adjust[key])}</span>
              </label>
            );
          })}
          {current.adjust && (
            <button type="button" className={styles.button} onClick={() => actions.setAdjust(current.id, NEUTRAL_ADJUST)}>
              {L.adjustReset}
            </button>
          )}
          {!canAdjust() && <p className={styles.note}>{L.adjustUnsupported}</p>}
        </fieldset>
        {confirmRemove ? (
          <div className={styles.confirm} role="alertdialog" aria-label={L.remove}>
            <span>{fill(L.removePrompt, { name: current.name })}</span>
            <div className={styles.row}>
              <button type="button" className={styles.button} onClick={() => setConfirmRemove(false)}>
                {t.studio.cancel}
              </button>
              <button
                type="button"
                className={`${styles.button} ${styles.danger}`}
                onClick={() => {
                  actions.removeLayer(current.id);
                  setConfirmRemove(false);
                }}
              >
                {L.removeAction}
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.row}>
            <button type="button" className={styles.button} onClick={() => setRenaming(true)} disabled={renaming}>
              {L.rename}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => setConfirmRemove(true)}
              disabled={!canRemoveLayer(drawing)}
              title={canRemoveLayer(drawing) ? L.remove : L.lastLayer}
            >
              {L.remove}
            </button>
          </div>
        )}
      </div>

      {paneling && <p className={styles.note}>{L.layer0Note}</p>}
    </section>
  );
}

interface RowProps {
  layer: Layer;
  active: boolean;
  onSelect: () => void;
  onVisible: () => void;
  onLocked: () => void;
}

function LayerRow({ layer, active, onSelect, onVisible, onLocked }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: layer.id,
  });
  const name = { name: layer.name };
  const flags = [layer.clipped && L.clipped, !layer.visible && L.hidden, layer.locked && L.locked]
    .filter(Boolean)
    .join(' · ');

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={[styles.layer, active ? styles.active : '', isDragging ? styles.dragging : ''].join(' ')}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className={`${styles.iconButton} ${styles.handle}`}
        aria-label={fill(L.drag, name)}
        title={fill(L.drag, name)}
        {...attributes}
        {...listeners}
      >
        ⠿
      </button>
      <button
        type="button"
        className={styles.name}
        onClick={onSelect}
        aria-pressed={active}
        aria-label={fill(L.select, name)}
        title={fill(L.select, name)}
      >
        <span className={layer.visible ? '' : styles.dim}>{layer.name}</span>
        {flags && <small className={styles.flags}>{flags}</small>}
      </button>
      <button
        type="button"
        className={`${styles.iconButton} ${layer.visible ? '' : styles.off}`}
        onClick={onVisible}
        aria-pressed={!layer.visible}
        aria-label={fill(layer.visible ? L.hide : L.show, name)}
        title={fill(layer.visible ? L.hide : L.show, name)}
      >
        <EyeIcon open={layer.visible} />
      </button>
      <button
        type="button"
        className={`${styles.iconButton} ${layer.locked ? styles.on : ''}`}
        onClick={onLocked}
        aria-pressed={layer.locked}
        aria-label={fill(layer.locked ? L.unlock : L.lock, name)}
        title={fill(layer.locked ? L.unlock : L.lock, name)}
      >
        <LockIcon closed={layer.locked} />
      </button>
    </li>
  );
}

function RenameForm({ name, onSave, onCancel }: { name: string; onSave: (name: string) => void; onCancel: () => void }) {
  const [value, setValue] = useState(name);
  return (
    <form
      className={styles.row}
      onSubmit={(e) => {
        e.preventDefault();
        onSave(value);
      }}
    >
      <input
        className={styles.input}
        aria-label={L.renameLabel}
        value={value}
        maxLength={MAX_LAYER_NAME_LENGTH}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      />
      <button type="submit" className={styles.button}>
        {L.save}
      </button>
    </form>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {!open && <path d="M4 20 20 4" />}
    </svg>
  );
}

function LockIcon({ closed }: { closed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d={closed ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.5-2'} />
    </svg>
  );
}

/** "Formato de página": only a blank page (no strokes, no Capa Cero) can change shape. */
function PageFormat({ drawing, page }: { drawing: Drawing; page: Props['page'] }) {
  const P = t.studio.page;
  return (
    <div className={styles.format}>
      <label className={styles.formatRow}>
        <span>{P.label}</span>
        <select
          className={styles.select}
          value={page.template ?? 'custom'}
          disabled={!page.canChange}
          onChange={(e) => page.onChange(e.target.value as PageTemplateId)}
        >
          {TEMPLATE_IDS.map((id) => (
            <option key={id} value={id}>
              {P.templates[id]}
            </option>
          ))}
          {!page.template && (
            <option value="custom" disabled>
              {fill(P.custom, { width: String(drawing.width), height: String(drawing.height) })}
            </option>
          )}
        </select>
      </label>
      {!page.canChange && <p className={styles.note}>{P.locked}</p>}
    </div>
  );
}
