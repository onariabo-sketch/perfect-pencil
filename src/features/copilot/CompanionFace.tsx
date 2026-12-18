import { useId } from 'react';
import type { Mood } from '../../core/copilot/companion';
import styles from './Companion.module.css';

interface Props {
  mood: Mood;
  size?: number;
}

/**
 * Tantō in Tamagotchi mode: a small silver G-pen nib with a gold collar, the
 * same nib as the app icon. Only the brows, the eyes and the ink drops change;
 * no blush, no hearts and no needs, so it never fakes affection.
 */
export function CompanionFace({ mood, size = 52 }: Props) {
  const id = useId().replace(/:/g, '');
  const silver = `pp-cs-${id}`;
  const prism = `pp-cp-${id}`;
  return (
    <svg
      className={`${styles.face} ${styles[mood]}`}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={silver} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#9c9a94" />
          <stop offset="0.28" stopColor="#f7f7f4" />
          <stop offset="0.55" stopColor="#d9d7d0" />
          <stop offset="0.8" stopColor="#f1f0ec" />
          <stop offset="1" stopColor="#8f8d87" />
        </linearGradient>
        <linearGradient id={prism} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ff8fab" stopOpacity="0" />
          <stop offset="0.3" stopColor="#ffcf7a" stopOpacity="0.75" />
          <stop offset="0.5" stopColor="#9cf2c6" stopOpacity="0.85" />
          <stop offset="0.7" stopColor="#7cc8ff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#b79bff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${silver}-clip`}>
          <path d="M14 14 C14 10 18 8 32 8 C46 8 50 10 50 14 L50 30 C50 40 40 48 32 60 C24 48 14 40 14 30 Z" />
        </clipPath>
      </defs>

      <g className={styles.body}>
        {/* Nib blade */}
        <path
          d="M14 14 C14 10 18 8 32 8 C46 8 50 10 50 14 L50 30 C50 40 40 48 32 60 C24 48 14 40 14 30 Z"
          fill={`url(#${silver})`}
          stroke="#6f6d68"
          strokeWidth="1.2"
        />
        {/* Gold collar, like the icon's frame */}
        <path d="M14 14 C14 10 18 8 32 8 C46 8 50 10 50 14 L50 17 L14 17 Z" fill="#e39a3b" />
        <path d="M15 11.5 C20 9.6 44 9.6 49 11.5" stroke="#fff0c9" strokeWidth="1" fill="none" opacity="0.8" />
        {/* Slit and breather hole */}
        <path d="M32 45 L32 59" stroke="#3b3a37" strokeWidth="1.1" />
        <circle cx="32" cy="43" r="2.2" fill="#3b3a37" />
        {/* Prism glint: only shows when something got solved */}
        <g clipPath={`url(#${silver}-clip)`}>
          <rect className={styles.glint} x="-30" y="0" width="22" height="70" fill={`url(#${prism})`} transform="rotate(18)" />
        </g>
      </g>

      {/* Face */}
      <g className={styles.faceParts} stroke="#1c1e1f" strokeLinecap="round" fill="#1c1e1f">
        {mood === 'quiet' ? (
          <>
            <path d="M21 28 Q24.5 30 28 28" strokeWidth="1.8" fill="none" />
            <path d="M36 28 Q39.5 30 43 28" strokeWidth="1.8" fill="none" />
            <path d="M21 22.5 L28 23" strokeWidth="1.4" />
            <path d="M36 23 L43 22.5" strokeWidth="1.4" />
          </>
        ) : mood === 'pleased' ? (
          <>
            <path d="M21 29 Q24.5 25 28 29" strokeWidth="2" fill="none" />
            <path d="M36 29 Q39.5 25 43 29" strokeWidth="2" fill="none" />
            <path d="M21 21.5 L28 21" strokeWidth="1.4" />
            <path d="M36 21 L43 21.5" strokeWidth="1.4" />
          </>
        ) : mood === 'thinking' ? (
          <>
            <ellipse cx="26" cy="26" rx="2.2" ry="2.8" stroke="none" />
            <ellipse cx="41" cy="26" rx="2.2" ry="2.8" stroke="none" />
            <circle cx="26.8" cy="25" r="0.7" fill="#ffffff" stroke="none" />
            <circle cx="41.8" cy="25" r="0.7" fill="#ffffff" stroke="none" />
            <path d="M21 22.5 L28 22.5" strokeWidth="1.4" />
            <path d="M36 21 L43 19" strokeWidth="1.4" />
          </>
        ) : mood === 'teasing' ? (
          <>
            <path d="M21 28 Q24.5 26.5 28 28" strokeWidth="2" fill="none" />
            <ellipse className={styles.eye} cx="39.5" cy="27.5" rx="2.4" ry="3" stroke="none" />
            <path d="M21 23.5 L28 23" strokeWidth="1.4" />
            <path d="M35.5 21 L43 18.5" strokeWidth="1.4" />
          </>
        ) : (
          <>
            <ellipse className={styles.eye} cx="24.5" cy="27.5" rx="2.4" ry={mood === 'attentive' ? 3.4 : 3} stroke="none" />
            <ellipse className={styles.eye} cx="39.5" cy="27.5" rx="2.4" ry={mood === 'attentive' ? 3.4 : 3} stroke="none" />
            <circle cx="25.4" cy="26.4" r="0.8" fill="#ffffff" stroke="none" />
            <circle cx="40.4" cy="26.4" r="0.8" fill="#ffffff" stroke="none" />
            {mood === 'attentive' ? (
              <>
                <path d="M21 21 L28 20" strokeWidth="1.4" />
                <path d="M36 20 L43 21" strokeWidth="1.4" />
              </>
            ) : (
              <>
                <path d="M21 22.5 L28 22.5" strokeWidth="1.4" />
                <path d="M36 22.5 L43 22.5" strokeWidth="1.4" />
              </>
            )}
          </>
        )}
      </g>

      {/* Three ink dots beside the point while Tantō reviews */}
      {mood === 'thinking' && (
        <g fill="#1c1e1f">
          <circle className={styles.dot} cx="44" cy="54" r="1.7" />
          <circle className={styles.dot} cx="50" cy="51" r="1.7" />
          <circle className={styles.dot} cx="56" cy="48" r="1.7" />
        </g>
      )}

      {/* Ink at the point: ready to write when there is something to fix */}
      {mood === 'attentive' && <path className={styles.drop} d="M32 59 C30 62 30 63.5 32 63.5 C34 63.5 34 62 32 59 Z" fill="#1c1e1f" />}
    </svg>
  );
}
