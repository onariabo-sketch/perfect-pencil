import type { Project } from '../core/project';
import { buildSamples } from '../core/samples';
import { t } from '../i18n';
import { projectRepo as defaultRepo, type ProjectRepo } from './projects';

/** Creates the example projects (source text plus generated work). */
export async function addSampleProjects(repo: ProjectRepo = defaultRepo): Promise<Project[]> {
  const created: Project[] = [];
  for (const sample of buildSamples(t.library.samples)) {
    const project = await repo.create({ name: sample.name, discipline: sample.discipline });
    await repo.saveSourceText(project.id, sample.source);
    if (sample.storyboard) await repo.saveStoryboard(project.id, sample.storyboard);
    if (sample.narrative) await repo.saveNarrative(project.id, sample.narrative);
    created.push(project);
  }
  return created;
}

/** Seeds the examples only into an empty library (first launch). */
export async function seedSamplesIfEmpty(repo: ProjectRepo = defaultRepo): Promise<void> {
  if ((await repo.list()).length === 0) await addSampleProjects(repo);
}
