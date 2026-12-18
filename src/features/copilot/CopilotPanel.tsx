import { REGISTERS, type Observation, type Register } from '../../core/copilot/types';
import { t } from '../../i18n';
import { formatObservation } from './formatObservation';
import { formatReview } from './formatReview';
import type { CopilotHandle } from './useCopilot';
import { CompanionFace } from './CompanionFace';
import { useCompanion } from './useCompanion';
import styles from './Copilot.module.css';
import companionStyles from './Companion.module.css';

interface Props {
  copilot: CopilotHandle;
  register: Register;
  onRegisterChange: (register: Register) => void;
  onGoTo: (observation: Observation) => void;
  /** Tamagotchi mode: Tantō shows as a small companion that reacts to the work. */
  companion: boolean;
}

/** Right panel: Tantō observations. Never shown over the canvas. */
export function CopilotPanel({ copilot, register, onRegisterChange, onGoTo, companion }: Props) {
  const C = t.copilot.companion;
  const buddy = useCompanion({
    enabled: companion,
    register,
    silenced: copilot.silenced,
    observations: copilot.observations,
  });
  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        {companion ? (
          <div className={companionStyles.row} role="img" aria-label={`${C.label}: ${C.moods[buddy.mood]}`}>
            <CompanionFace mood={buddy.mood} />
            <div>
              <span className={styles.name}>{t.copilot.name}</span>
              <p className={companionStyles.mood}>{C.moods[buddy.mood]}</p>
            </div>
          </div>
        ) : (
          <span className={styles.name}>{t.copilot.name}</span>
        )}
        <label className={styles.register}>
          <span>{t.copilot.registerLabel}</span>
          <select value={register} onChange={(e) => onRegisterChange(e.target.value as Register)}>
            {REGISTERS.map((r) => (
              <option key={r} value={r}>
                {t.copilot.registers[r]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {companion && buddy.tease && (
        <button
          type="button"
          className={companionStyles.bubble}
          onClick={buddy.hideTease}
          aria-label={`${buddy.tease} (${C.closeTease})`}
          aria-live="polite"
        >
          {buddy.tease}
        </button>
      )}

      <p className={styles.scope}>{t.copilot.scope}</p>

      {copilot.hasWork && !copilot.silenced && (
        <p className={styles.review}>
          {copilot.reviewing ? t.copilot.reviewing : formatReview(copilot.scope)}
        </p>
      )}

      {copilot.silenced ? (
        <div className={styles.silenced}>
          <p>{t.copilot.silenced}</p>
          <button type="button" className={styles.button} onClick={copilot.summon}>
            {t.copilot.summon}
          </button>
        </div>
      ) : !copilot.hasWork ? (
        <p className={styles.muted}>{t.copilot.waiting}</p>
      ) : copilot.observations.length === 0 ? (
        <p className={styles.muted}>{t.copilot.none}</p>
      ) : (
        <ul className={styles.list}>
          {copilot.observations.map((obs) => (
            <li key={obs.id} className={styles.item}>
              <p>{formatObservation(obs, register)}</p>
              <div className={styles.actions}>
                {obs.targetIds.length > 0 && (
                  <button type="button" className={styles.button} onClick={() => onGoTo(obs)}>
                    {obs.rule === 'dialogueOverflow' ? t.copilot.goToShot : t.copilot.goTo}
                  </button>
                )}
                <button type="button" className={styles.subtle} onClick={() => copilot.dismiss(obs.id)}>
                  {t.copilot.dismiss}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
