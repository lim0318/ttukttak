import { ApiError } from '../src/api/analyze';
import { cancelJob, getJobs, resetJobs, startJob } from '../src/flow/jobs';

jest.mock('../src/api/call', () => ({ callAnalyze: jest.fn() }));
const db = {} as any;
const tick = () => new Promise(r => setTimeout(r, 0));
const later = () => {
  let finish!: (v: 'saved' | 'cancelled') => void;
  const run = jest.fn((_db: unknown, _id: string, _signal: AbortSignal) => new Promise<'saved' | 'cancelled'>(r => (finish = r)));
  return { run, finish: (v: 'saved' | 'cancelled' = 'saved') => finish(v) };
};
beforeEach(resetJobs);

test('a job keeps running with no screen attached and ends as done', async () => {
  const l = later();
  startJob(db, 'a', l.run);
  expect(getJobs()).toMatchObject([{ videoId: 'a', status: 'running' }]);
  l.finish();
  await tick();
  expect(getJobs()).toMatchObject([{ videoId: 'a', status: 'done' }]);
});
test('sharing the same video again does not start a second analysis', () => {
  const l = later();
  startJob(db, 'a', l.run);
  startJob(db, 'a', l.run);
  expect(l.run).toHaveBeenCalledTimes(1);
});
test('cancel aborts and removes the job, and a late result stays gone', async () => {
  const l = later();
  startJob(db, 'a', l.run);
  const signal = l.run.mock.calls[0][2];
  cancelJob('a');
  expect(signal.aborted).toBe(true);
  l.finish('cancelled');
  await tick();
  expect(getJobs()).toEqual([]);
});
test('a failed job keeps its error and can be started again', async () => {
  startJob(db, 'a', async () => { throw new ApiError('busy'); });
  await tick();
  expect(getJobs()).toMatchObject([{ status: 'error', error: 'busy' }]);
  const l = later();
  startJob(db, 'a', l.run);
  expect(getJobs()).toMatchObject([{ status: 'running' }]);
});
