import { useState, type ReactNode } from 'react';
import {
  initialDraft,
  isComplete,
  OPTIONS,
  QUESTIONS,
  type Answers,
  type Draft,
  type QuestionId,
} from '../../core/onboarding/profile';
import { useTheme } from '../../app/theme';
import { THEME_ICON } from '../../core/ui/theme';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';
import { optionKey, optionText } from './options';
import { ProfileFields } from './ProfileFields';
import styles from './Onboarding.module.css';

interface Props {
  /** Previous answers when the questionnaire is re-run from Settings. */
  initial?: Answers;
  onAccept: (answers: Answers) => void;
  /** Only for re-runs: the first-launch tutorial cannot be left. */
  onCancel?: () => void;
}

/** 'welcome', a question index, or the profile review. */
type Step = 'welcome' | number | 'review';

/**
 * Mandatory first-launch tutorial: welcome, six questions and a reviewable
 * profile. There is no skip or close; accepting the profile is the only exit.
 */
export function Onboarding({ initial, onAccept, onCancel }: Props) {
  const [step, setStep] = useState<Step>('welcome');
  const [draft, setDraft] = useState<Draft>(() => initial ?? initialDraft());
  const logo = THEME_ICON[useTheme()].animated;

  if (step === 'welcome') {
    return (
      <Frame onCancel={onCancel}>
        <img className={styles.logo} src={logo} alt="" />
        <h1 className={styles.title}>{t.onboarding.welcomeTitle}</h1>
        {t.onboarding.welcomeBody.map((p) => (
          <p key={p} className={styles.body}>
            {p}
          </p>
        ))}
        <div className={styles.actions}>
          <span />
          <button type="button" className={`${styles.button} ${styles.primary}`} autoFocus onClick={() => setStep(0)}>
            {t.onboarding.start}
          </button>
        </div>
      </Frame>
    );
  }

  if (step === 'review' && isComplete(draft)) {
    return (
      <Frame onCancel={onCancel}>
        <h1 className={styles.title}>{t.onboarding.profileTitle}</h1>
        <p className={styles.body}>{t.onboarding.profileBody}</p>
        <ProfileFields answers={draft} onChange={setDraft} />
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={() => setStep(QUESTIONS.length - 1)}>
            {t.onboarding.back}
          </button>
          <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => onAccept(draft)}>
            {initial ? t.onboarding.acceptRerun : t.onboarding.accept}
          </button>
        </div>
      </Frame>
    );
  }

  const index = typeof step === 'number' ? step : 0;
  const question = QUESTIONS[index] as QuestionId;
  const answered = draft[question] !== undefined;
  const isLast = index === QUESTIONS.length - 1;

  return (
    <Frame onCancel={onCancel}>
      <p className={styles.progress}>{fill(t.onboarding.progress, { n: String(index + 1), total: String(QUESTIONS.length) })}</p>
      <Question question={question} draft={draft} onPick={(value) => setDraft((d) => ({ ...d, [question]: value }))} />
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={() => setStep(index === 0 ? 'welcome' : index - 1)}>
          {t.onboarding.back}
        </button>
        <button
          type="button"
          className={`${styles.button} ${styles.primary}`}
          disabled={!answered}
          onClick={() => setStep(isLast ? 'review' : index + 1)}
        >
          {t.onboarding.next}
        </button>
      </div>
    </Frame>
  );
}

function Frame({ children, onCancel }: { children: ReactNode; onCancel?: () => void }) {
  return (
    <main className={styles.screen}>
      <div className={styles.card}>
        {onCancel && (
          <button type="button" className={styles.cancel} onClick={onCancel}>
            {t.onboarding.cancel}
          </button>
        )}
        {children}
      </div>
    </main>
  );
}

interface QuestionProps {
  question: QuestionId;
  draft: Draft;
  onPick: (value: Answers[QuestionId]) => void;
}

function Question({ question, draft, onPick }: QuestionProps) {
  const options = OPTIONS[question] as readonly Answers[QuestionId][];
  const titleId = `q-${question}`;
  return (
    <fieldset className={styles.question} aria-labelledby={titleId}>
      <legend className={styles.title} id={titleId}>
        {t.onboarding.questions[question]}
      </legend>
      <p className={styles.hint}>{t.onboarding.hints[question]}</p>
      <div className={styles.options}>
        {options.map((value) => {
          const { label, hint } = optionText(question, value);
          const checked = draft[question] === value;
          return (
            <label key={optionKey(value)} className={`${styles.option} ${checked ? styles.checked : ''}`}>
              <input
                type="radio"
                name={question}
                className={styles.radio}
                checked={checked}
                onChange={() => onPick(value)}
              />
              <span className={styles.optionLabel}>{label}</span>
              {hint && <span className={styles.optionHint}>{hint}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
