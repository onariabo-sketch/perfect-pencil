import { useEffect, useRef, useState } from 'react';
import { LONG_PRESS_MS, LONG_PRESS_SLOP_PX, onPass, placeTip, type TipPlacement } from '../core/ui/tooltip';
import styles from './Tooltips.module.css';

/**
 * One label layer for the whole app. Any element with `data-tip` (or a plain
 * `title`, which is moved to `data-tip` so the browser's own slow tooltip does
 * not show twice) gets a label:
 *   - mouse or pen: after a short pause; at once, with a small pulse of the
 *     icon, when the person keeps passing over the same icon;
 *   - touch: a long press shows it, and that press does not count as a tap;
 *   - keyboard: when the icon gets focus.
 * Timing and placement live in core/ui/tooltip.ts.
 */
export function Tooltips() {
  const [tip, setTip] = useState<{ text: string; anchor: Element } | null>(null);
  const [place, setPlace] = useState<TipPlacement | null>(null);
  const bubble = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const passes = new WeakMap<Element, number[]>();
    let timer = 0;
    let hideTimer = 0;
    let current: Element | null = null;
    let press: { x: number; y: number; target: Element } | null = null;
    let swallowClick = false;

    const target = (node: EventTarget | null): Element | null => {
      if (!(node instanceof Element)) return null;
      const el = node.closest('[data-tip], [title]');
      if (!el || el === document.documentElement) return null;
      const title = el.getAttribute('title');
      if (title) {
        el.setAttribute('data-tip', title);
        el.removeAttribute('title');
      }
      return el.getAttribute('data-tip') ? el : null;
    };
    const show = (el: Element) => {
      const text = el.getAttribute('data-tip');
      if (text && el.isConnected) setTip({ text, anchor: el });
    };
    const hide = () => {
      window.clearTimeout(timer);
      window.clearTimeout(hideTimer);
      current = null;
      setTip(null);
    };
    const react = (el: Element) => {
      el.classList.remove('pp-tip-react');
      // Restart the pulse even if it just ran.
      void (el as HTMLElement).offsetWidth;
      el.classList.add('pp-tip-react');
      window.setTimeout(() => el.classList.remove('pp-tip-react'), 500);
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = target(e.target);
      if (el === current) return;
      hide();
      if (!el) return;
      current = el;
      const decision = onPass(passes.get(el) ?? [], performance.now());
      passes.set(el, decision.passes);
      if (decision.react) react(el);
      timer = window.setTimeout(() => show(el), decision.delay);
    };
    const onOut = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !current) return;
      const to = e.relatedTarget instanceof Element ? e.relatedTarget : null;
      if (to && current.contains(to)) return;
      hide();
    };
    const onDown = (e: PointerEvent) => {
      swallowClick = false;
      if (e.pointerType !== 'touch') {
        hide();
        return;
      }
      const el = target(e.target);
      hide();
      if (!el) return;
      press = { x: e.clientX, y: e.clientY, target: el };
      timer = window.setTimeout(() => {
        if (!press) return;
        swallowClick = true;
        react(el);
        show(el);
      }, LONG_PRESS_MS);
    };
    const onMove = (e: PointerEvent) => {
      if (!press || e.pointerType !== 'touch') return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > LONG_PRESS_SLOP_PX) {
        press = null;
        window.clearTimeout(timer);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      press = null;
      window.clearTimeout(timer);
      // Leave the label up long enough to read it.
      hideTimer = window.setTimeout(() => setTip(null), 1600);
    };
    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onFocus = (e: FocusEvent) => {
      const el = target(e.target);
      if (el && el instanceof HTMLElement && el.matches(':focus-visible')) {
        current = el;
        show(el);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };

    const opts = { capture: true } as const;
    document.addEventListener('pointerover', onOver, opts);
    document.addEventListener('pointerout', onOut, opts);
    document.addEventListener('pointerdown', onDown, opts);
    document.addEventListener('pointermove', onMove, opts);
    document.addEventListener('pointerup', onUp, opts);
    document.addEventListener('pointercancel', onUp, opts);
    document.addEventListener('click', onClick, opts);
    document.addEventListener('focusin', onFocus, opts);
    document.addEventListener('focusout', hide, opts);
    document.addEventListener('keydown', onKey, opts);
    window.addEventListener('scroll', hide, opts);
    window.addEventListener('blur', hide);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(hideTimer);
      document.removeEventListener('pointerover', onOver, opts);
      document.removeEventListener('pointerout', onOut, opts);
      document.removeEventListener('pointerdown', onDown, opts);
      document.removeEventListener('pointermove', onMove, opts);
      document.removeEventListener('pointerup', onUp, opts);
      document.removeEventListener('pointercancel', onUp, opts);
      document.removeEventListener('click', onClick, opts);
      document.removeEventListener('focusin', onFocus, opts);
      document.removeEventListener('focusout', hide, opts);
      document.removeEventListener('keydown', onKey, opts);
      window.removeEventListener('scroll', hide, opts);
      window.removeEventListener('blur', hide);
    };
  }, []);

  // Measure the bubble, then place it next to its icon.
  useEffect(() => {
    if (!tip || !bubble.current) {
      setPlace(null);
      return;
    }
    const r = tip.anchor.getBoundingClientRect();
    const b = bubble.current.getBoundingClientRect();
    setPlace(
      placeTip(
        { left: r.left, top: r.top, width: r.width, height: r.height },
        { width: b.width, height: b.height },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [tip]);

  if (!tip) return null;
  const [name, ...rest] = tip.text.split(': ');
  const hint = rest.join(': ');
  return (
    <div
      ref={bubble}
      className={`${styles.tip} ${place?.side === 'below' ? styles.below : ''}`}
      role="tooltip"
      style={place ? { left: place.left, top: place.top } : { left: -9999, top: -9999 }}
    >
      <span className={styles.name}>{name}</span>
      {hint && <span className={styles.hint}>{hint}</span>}
    </div>
  );
}
