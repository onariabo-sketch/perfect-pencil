import type { ReviewScope } from '../../core/copilot/review';
import { t } from '../../i18n';
import { fill } from '../../i18n/format';

/** "Revisé 8 escenas y 24 planos.": says what the Tantō looked at. Empty when there is nothing. */
export function formatReview({ scenes, shots }: ReviewScope): string {
  const C = t.copilot;
  const sceneText = scenes === 1 ? C.reviewedScenesOne : fill(C.reviewedScenes, { n: String(scenes) });
  const shotText = shots === 1 ? C.reviewedShotsOne : fill(C.reviewedShots, { n: String(shots) });
  const what =
    scenes > 0 && shots > 0 ? fill(C.reviewedBoth, { scenes: sceneText, shots: shotText }) : shots > 0 ? shotText : scenes > 0 ? sceneText : '';
  return what ? fill(C.reviewed, { what }) : '';
}
