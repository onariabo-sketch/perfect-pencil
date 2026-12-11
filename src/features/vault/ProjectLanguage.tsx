import { useState } from 'react';
import type { Project } from '../../core/project';
import { isLocale, LOCALES, t, type Locale } from '../../i18n';
import { fill } from '../../i18n/format';
import styles from './ProjectLanguage.module.css';

interface Props {
  project: Project;
  /** General preference (onboarding / Settings), used when the project has none. */
  preferred: Locale;
  /** Saves the project's own language; `undefined` follows the general preference. */
  onChange: (locale: Locale | undefined) => Promise<void>;
}

const FOLLOW = 'default';

/** Per-project language and variant, editable at any time. */
export function ProjectLanguage({ project, preferred, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const name = (locale: Locale) => t.onboarding.dialects[locale];

  const change = async (value: string) => {
    setBusy(true);
    try {
      await onChange(isLocale(value) ? value : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <label className={styles.field} title={t.projectLanguage.hint}>
      <span>{t.projectLanguage.label}</span>
      <select
        className={styles.select}
        value={project.locale ?? FOLLOW}
        disabled={busy}
        onChange={(e) => void change(e.target.value)}
      >
        <option value={FOLLOW}>{fill(t.projectLanguage.followDefault, { name: name(preferred) })}</option>
        {LOCALES.map((locale) => (
          <option key={locale} value={locale}>
            {name(locale)}
          </option>
        ))}
      </select>
    </label>
  );
}
