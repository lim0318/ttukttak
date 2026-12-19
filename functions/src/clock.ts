/** "1:12", "01:05:30", "72" 같은 시각을 초로 바꾼다. 알아볼 수 없으면 NaN. */
export function clockToSec(v: unknown): number {
  if (typeof v === 'number') return v;
  const m = /^(?:(\d+):)?(\d{1,3}):(\d{1,2})$/.exec(String(v ?? '').trim());
  if (m) return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return /^\d+$/.test(String(v ?? '').trim()) ? Number(String(v).trim()) : NaN;
}

/**
 * Gemini 가 "분:초"로 적은 분석(duration, 단계의 start/end)을 앱이 쓰는 초 단위(durationSec, startSec, endSec)로 바꾼다.
 * 이미 초 단위로 적힌 것(Gemini 웹에서 붙여 넣은 옛 모양)도 그대로 받는다.
 */
export function withSeconds(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return raw;
  const { duration, ...rest } = raw as Record<string, unknown>;
  const out: Record<string, unknown> = { ...rest };
  if (duration !== undefined) out.durationSec = clockToSec(duration);
  if (Array.isArray(out.steps)) {
    out.steps = out.steps.map(s => {
      if (typeof s !== 'object' || s === null) return s;
      const { start, end, ...step } = s as Record<string, unknown>;
      return { ...step, ...(start !== undefined && { startSec: clockToSec(start) }), ...(end !== undefined && { endSec: clockToSec(end) }) };
    });
  }
  return out;
}
