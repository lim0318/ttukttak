import { useEffect, useState } from 'react';
import { callAdmin } from './call';

export type QueueItem = { videoId: string; title: string; channel: string; verified: boolean; reports: number; ratingAvg: number; ratingCount: number; saves: number };
export type Detail = QueueItem & { recipe?: { dishName?: string; cuisine?: string; category?: string; ingredients: { name: string; amount?: string }[]; durationSec?: number; steps: { text: string; startSec: number; endSec: number }[] }; reports: string[]; reportCount: number };
export type AdminStats = { dayKrw: number; monthKrw: number; videos: number; saves: number; unknownIngredients: string[] };

const run = async <T>(action: string, params: Record<string, unknown> = {}): Promise<T | undefined> => {
  try {
    const r = await callAdmin(action, params);
    return r.ok ? (r.result as T) : undefined;
  } catch {
    return undefined;
  }
};

/** 이 계정이 운영자인지. 아니면 계정 번호를 함께 돌려준다(운영자로 등록할 때 쓴다). */
export async function whoami(): Promise<{ admin: boolean; uid: string } | null> {
  try {
    const r = await callAdmin('whoami');
    return r.ok ? { admin: !!r.admin, uid: r.uid ?? '' } : null;
  } catch {
    return null;
  }
}

let adminCache: boolean | undefined;
/** 로그아웃하면 다음 계정에서 다시 확인하도록 기억을 지운다. */
export const resetAdmin = () => {
  adminCache = undefined;
};
/** 이 계정이 운영자인지. 앱을 켠 뒤 한 번만 서버에 묻고 기억한다. 확인되기 전에는 false. */
export function useIsAdmin(): boolean {
  const [admin, setAdmin] = useState(adminCache ?? false);
  useEffect(() => {
    if (adminCache !== undefined) return;
    whoami().then(me => {
      if (!me) return;
      adminCache = me.admin;
      setAdmin(me.admin);
    });
  }, []);
  return admin;
}

export const adminQueue = () => run<QueueItem[]>('queue');
export const adminDetail = (videoId: string) => run<Detail | null>('detail', { videoId });
export const adminStats = () => run<AdminStats>('stats');
export const adminVerify = (videoId: string, verified: boolean) => run<boolean>('verify', { videoId, verified });
export const adminRemove = (videoId: string) => run<boolean>('remove', { videoId });
export type ImportResult = { videoId: string; result: 'ok' | 'exists' | 'invalid' | 'not_cooking' | 'not_public' | 'error'; reason?: string };
export const adminPrompt = () => run<string>('prompt');
export const adminImport = (text: string, videoId = '') => run<ImportResult[]>('import', { text, videoId });
export const adminCorrections = () => run<unknown[]>('corrections');
export const adminEdit = (videoId: string, patch: Record<string, unknown>) => run<string>('edit', { videoId, patch });
