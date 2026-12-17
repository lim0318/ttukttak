import { ApiError } from '../api/analyze';
import type { Db } from '../db/recipes';
import { addRecipe } from './addRecipe';

// 분석은 화면과 따로 돈다. 화면을 나가도 계속되고, 취소할 때만 멈춘다.
export type Job = { videoId: string; status: 'running' | 'done' | 'error'; error?: string };

let jobs: Job[] = [];
const controllers = new Map<string, AbortController>();
const listeners = new Set<() => void>();

function set(next: Job[]) {
  jobs = next;
  listeners.forEach(listener => listener());
}

const update = (videoId: string, patch: Partial<Job>) =>
  set(jobs.map(j => (j.videoId === videoId ? { ...j, ...patch } : j)));

export const getJobs = () => jobs;

export function subscribeJobs(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function startJob(db: Db, videoId: string, run: typeof addRecipe = addRecipe): void {
  if (jobs.some(j => j.videoId === videoId && j.status === 'running')) return;
  const controller = new AbortController();
  controllers.set(videoId, controller);
  set([...jobs.filter(j => j.videoId !== videoId), { videoId, status: 'running' }]);
  run(db, videoId, controller.signal).then(
    result => {
      if (result !== 'cancelled' && !controller.signal.aborted) update(videoId, { status: 'done' });
    },
    e => {
      if (!controller.signal.aborted)
        update(videoId, { status: 'error', error: e instanceof ApiError ? e.code : 'analysis_failed' });
    },
  );
}

export function cancelJob(videoId: string): void {
  controllers.get(videoId)?.abort();
  controllers.delete(videoId);
  set(jobs.filter(j => j.videoId !== videoId));
}

export function resetJobs(): void {
  [...controllers.keys()].forEach(cancelJob);
  set([]);
}
