import { REGISTERS, type Observation, type Register } from '../../core/copilot/types';
import { t } from '../../i18n';
import { formatObservation } from './formatObservation';
import type { CopilotHandle } from './useCopilot';
import styles from './Copilot.module.css';

interface Props {
  copilot: CopilotHandle;
  register: Register;
  onRegisterChange: (register: Register) => void;
  onGoTo: (observation: Observation) => void;
}

/** Right panel: Tantō observations. Never shown over the canvas. */
export function CopilotPanel({ copilot, register, onRegisterChange, onGoTo }: Props) {
  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <span className={styles.name}>{t.copilot.name}</span>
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
