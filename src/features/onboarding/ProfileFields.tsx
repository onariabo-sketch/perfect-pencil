import { buildProfile, OPTIONS, QUESTIONS, type Answers, type QuestionId } from '../../core/onboarding/profile';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { optionKey, optionText } from './options';
import styles from './Onboarding.module.css';

interface Props {
  answers: Answers;
  onChange: (next: Answers) => void;
}

const ROW_LABEL: Record<QuestionId, string> = {
  discipline: t.onboarding.profileRows.discipline,
  hardware: t.onboarding.profileRows.hardware,
  experience: t.onboarding.profileRows.experience,
  register: t.onboarding.profileRows.register,
  dialect: t.onboarding.profileRows.dialect,
  companion: t.onboarding.profileRows.companion,
};

/** Every profile value as an editable field, with what it implies. */
export function ProfileFields({ answers, onChange }: Props) {
  const profile = buildProfile(answers);

  const field = <Q extends QuestionId>(q: Q) => {
    const options = OPTIONS[q] as readonly Answers[Q][];
    return (
      <div className={styles.row} key={q}>
        <label className={styles.rowLabel} htmlFor={`profile-${q}`}>
          {ROW_LABEL[q]}
        </label>
        <select
          id={`profile-${q}`}
          className={styles.select}
          value={optionKey(answers[q])}
          disabled={options.length < 2}
          onChange={(e) => {
            const value = options.find((v) => optionKey(v) === e.target.value);
            if (value !== undefined) onChange({ ...answers, [q]: value });
          }}
        >
          {options.map((v) => (
            <option key={optionKey(v)} value={optionKey(v)}>
              {optionText(q, v).label}
            </option>
          ))}
        </select>
        {q === 'discipline' && <p className={styles.derived}>{t.onboarding.engineValue[profile.engine]}</p>}
        {q === 'hardware' && (
          <p className={styles.derived}>
            {fill(t.onboarding.canvasValue, { n: String(profile.canvasPercent) })}
          </p>
        )}
      </div>
    );
  };

  return <div className={styles.fields}>{QUESTIONS.map((q) => field(q))}</div>;
}
