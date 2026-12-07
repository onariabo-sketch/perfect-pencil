import { useCallback, useEffect, useState } from 'react';
import type { Project } from '../../core/project';
import { projectRepo, type NewProject } from '../../storage/projects';
import { addSampleProjects } from '../../storage/samples';

type Status = 'loading' | 'ready' | 'error';

/** Project list backed by IndexedDB. Every change is saved immediately. */
export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [status, setStatus] = useState<Status>('loading');

  const refresh = useCallback(async () => {
    try {
      setProjects(await projectRepo.list());
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (input: NewProject) => {
    const project = await projectRepo.create(input);
    await refresh();
    return project;
  };

  const rename = async (id: string, name: string) => {
    await projectRepo.rename(id, name);
    await refresh();
  };

  const remove = async (id: string) => {
    await projectRepo.remove(id);
    await refresh();
  };

  const addSamples = async () => {
    await addSampleProjects();
    await refresh();
  };

  return { projects, status, refresh, create, rename, remove, addSamples };
}
