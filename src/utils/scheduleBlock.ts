import type { ScheduleBlockRule } from '../types';

/**
 * B2B 「날짜 마감」(scheduleBlocks) — 서버 functions/src/scheduleBlock.ts 와 같은 계산.
 * 손님 화면이 미리 걸러서, 접수했는데 서버가 지우는 일이 없게 한다.
 */

function normalizeHm(value: unknown): string {
  const m = String(value || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '';
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h > 23 || min > 59) return '';
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function hmToMinutes(value: string): number | null {
  const hm = normalizeHm(value);
  if (!hm) return null;
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

function normalizeYmd(value: unknown): string {
  const s = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
}

export function readScheduleBlocks(value: unknown): ScheduleBlockRule[] {
  if (!Array.isArray(value)) return [];
  const out: ScheduleBlockRule[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    const date = normalizeYmd(row.date);
    if (!date) continue;
    const leg = row.leg === 'exit' ? 'exit' : row.leg === 'intake' ? 'intake' : null;
    if (!leg) continue;
    const terminalRaw = String(row.terminal || 'all').trim();
    const terminal = terminalRaw.toLowerCase() === 'all' ? 'all' : terminalRaw.toUpperCase();
    let startTime = normalizeHm(row.startTime);
    let endTime = normalizeHm(row.endTime);
    if (startTime && endTime && startTime > endTime) {
      const swap = startTime;
      startTime = endTime;
      endTime = swap;
    }
    out.push({
      leg,
      terminal,
      date,
      ...(startTime ? { startTime } : {}),
      ...(endTime ? { endTime } : {}),
    });
    if (out.length >= 200) break;
  }
  return out;
}

function canonicalTerminal(raw: unknown): string {
  const s = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!s) return '';
  if (s === 'T1' || s === '1' || s.includes('제1') || s.includes('1터미널')) return 'T1';
  if (s === 'T2' || s === '2' || s.includes('제2') || s.includes('2터미널')) return 'T2';
  if (s === 'DOM' || s.includes('국내')) return 'DOM';
  if (s === 'INT' || s.includes('국제')) return 'INT';
  return s;
}

function timeHits(time: unknown, start?: string, end?: string): boolean {
  const startM = start ? hmToMinutes(start) : null;
  const endM = end ? hmToMinutes(end) : null;
  if (startM === null && endM === null) return true;
  const current = hmToMinutes(String(time || ''));
  if (current === null) return false;
  if (startM !== null && current < startM) return false;
  if (endM !== null && current > endM) return false;
  return true;
}

function terminalHits(ruleTerminal: string, terminal: unknown): boolean {
  if (ruleTerminal === 'all') return true;
  const code = canonicalTerminal(terminal);
  if (!code) return false;
  return code === ruleTerminal;
}

export type ScheduleTrip = {
  departureDate: string;
  departureTime?: string;
  departureTerminal?: string;
  arrivalDate: string;
  arrivalTime?: string;
  arrivalTerminal?: string;
};

/** 입고·출고 중 하나라도 막힌 시간이면 그 규칙 */
export function matchScheduleBlock(
  rules: ScheduleBlockRule[] | undefined,
  trip: ScheduleTrip
): ScheduleBlockRule | null {
  if (!rules?.length) return null;
  const legs = [
    {
      leg: 'intake' as const,
      date: normalizeYmd(trip.departureDate),
      time: trip.departureTime,
      terminal: trip.departureTerminal,
    },
    {
      leg: 'exit' as const,
      date: normalizeYmd(trip.arrivalDate),
      time: trip.arrivalTime,
      terminal: trip.arrivalTerminal || trip.departureTerminal,
    },
  ];
  for (const rule of rules) {
    for (const leg of legs) {
      if (rule.leg !== leg.leg || rule.date !== leg.date) continue;
      if (!terminalHits(rule.terminal, leg.terminal)) continue;
      if (!timeHits(leg.time, rule.startTime, rule.endTime)) continue;
      return rule;
    }
  }
  return null;
}

/** 카드 한 줄 — 「12/21 18:00–22:00 출고 마감」 */
export function scheduleBlockShortNote(rule: ScheduleBlockRule): string {
  const md = `${Number(rule.date.slice(5, 7))}/${Number(rule.date.slice(8, 10))}`;
  const span =
    rule.startTime && rule.endTime
      ? `${rule.startTime}–${rule.endTime}`
      : rule.startTime
        ? `${rule.startTime} 이후`
        : rule.endTime
          ? `${rule.endTime} 이전`
          : '';
  const where = rule.terminal === 'all' ? '' : rule.terminal;
  return [md, where, span, rule.leg === 'exit' ? '출고 마감' : '입고 마감'].filter(Boolean).join(' ');
}
