import { addDays, type ISO } from './dates'
import type { Item, Session } from './db'
import { expand } from './occur'
export const activeMs = (s: Pick<Session, 'segs' | 'away'>, now = Date.now()) => Math.max(0, s.segs.reduce((a, [x, y]) => a + (y ?? now) - x, 0) - (s.away ?? 0))
export const activeMin = (s: Pick<Session, 'segs' | 'away'>, now?: number) => activeMs(s, now) / 6e4
export interface Report { days: number; daysLogged: number; planned: number; done: number; partial: number; moved: number; dropped: number; open: number; sessions: number; minutes: number | null; attempted: number | null; correct: number | null; wrong: number | null; byActivity: { name: string; min: number; n: number }[]; byHour: number[]; prescribed: number; perDay: { d: ISO; min: number | null; done: number; all: number }[] }
/** Everything is derived from records. A day without a log stays null, never zero. */
export function report(items: Item[], sessions: Session[], from: ISO, to: ISO, movedIds: Set<string> = new Set()): Report {
  const occ = expand(items, from, to).filter(o => o.item.kind === 'task'), wk = items.filter(i => i.kind === 'task' && i.precision === 'week' && i.date && i.date >= from && i.date <= to).map(i => ({ item: i, status: i.status, date: i.date! }))
  const all = [...occ, ...wk], ss = sessions.filter(s => s.state === 'done' && s.date >= from && s.date <= to), n = (k: string) => all.filter(o => o.status === k).length
  const sum = (k: 'attempted' | 'correct' | 'wrong') => { const v = ss.filter(s => s[k] != null); return v.length ? v.reduce((a, s) => a + s[k]!, 0) : null }
  const by = new Map<string, { name: string; min: number; n: number }>(), byHour = Array(24).fill(0)
  for (const s of ss) { const k = s.activity || s.title, e = by.get(k) ?? { name: k, min: 0, n: 0 }; e.min += activeMin(s); e.n++; by.set(k, e); byHour[new Date(s.segs[0][0]).getHours()] += activeMin(s) }
  const perDay: Report['perDay'] = []; for (let d = from; d <= to; d = addDays(d, 1)) { const x = ss.filter(s => s.date === d), t = all.filter(o => o.date === d); perDay.push({ d, min: x.length ? x.reduce((a, s) => a + activeMin(s), 0) : null, done: t.filter(o => o.status === 'done').length, all: t.length }) }
  return { days: perDay.length, daysLogged: new Set(ss.map(s => s.date)).size, planned: all.length, done: n('done'), partial: n('partial'), dropped: n('dropped'), open: n('open'), moved: new Set(all.filter(o => movedIds.has(o.item.id)).map(o => o.item.id)).size, sessions: ss.length, minutes: ss.length ? ss.reduce((a, s) => a + activeMin(s), 0) : null, attempted: sum('attempted'), correct: sum('correct'), wrong: sum('wrong'), byActivity: [...by.values()].sort((a, b) => b.min - a.min), byHour, prescribed: all.filter(o => o.item.importId).length, perDay }
}
