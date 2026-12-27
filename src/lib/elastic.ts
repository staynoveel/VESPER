export interface Job { id: string; title: string; min: number; prio?: boolean; deadlineToday?: boolean; heavy?: boolean; order?: number }
export interface Fixed { id: string; title: string; start: number; end: number; kind?: string }
export interface Slot { id: string; title: string; start: number; end: number; part?: number }
export interface Option { key: 'essentials' | 'balanced' | 'gentle'; slots: Slot[]; left: { id: string; title: string; min: number }[]; planned: number; breaks: number }
export interface Elastic { usable: number; needed: number; shortfall: number; gaps: [number, number][]; options: Option[] }
export const gapsOf = (now: number, stop: number, fixed: Fixed[]): [number, number][] => {
  const out: [number, number][] = []; let t = now
  for (const f of [...fixed].sort((a, b) => a.start - b.start)) { if (f.end <= t || f.start >= stop) continue; if (f.start > t) out.push([t, Math.min(f.start, stop)]); t = Math.max(t, f.end) }
  if (t < stop) out.push([t, stop]); return out
}
/** Lays jobs into free gaps in order. Splits only when each piece is at least `chunk` minutes (or finishes the job). */
function lay(jobs: Job[], gaps: [number, number][], o: { chunk: number; cap?: number; rest?: number }) {
  const g = gaps.map(x => [...x] as [number, number]), slots: Slot[] = [], left: Option['left'] = []; let breaks = 0
  for (const j of jobs) {
    let need = j.min, part = 0
    for (const x of g) {
      while (need > 0) {
        const room = x[1] - x[0], take = Math.min(need, room, o.cap ?? 1e9)
        if (take <= 0 || (take < o.chunk && take < need) || (take < Math.min(o.chunk, j.min))) break
        slots.push({ id: j.id, title: j.title, start: x[0], end: x[0] + take, part: part++ }); x[0] += take; need -= take
        if (o.rest) { const r = Math.min(o.rest, x[1] - x[0]); x[0] += r; breaks += r }
        if (o.cap && need > 0) continue; if (!o.cap) break
      }
      if (need <= 0) break
    }
    if (need > 0) left.push({ id: j.id, title: j.title, min: need })
  }
  return { slots, left, breaks, planned: slots.reduce((a, s) => a + s.end - s.start, 0) }
}
/** Up to three genuinely different, feasible plans for what remains of today. Protected blocks are never moved. */
export function elastic(now: number, stop: number, jobs: Job[], fixed: Fixed[]): Elastic {
  const gaps = gapsOf(now, stop, fixed), usable = gaps.reduce((a, [x, y]) => a + y - x, 0), needed = jobs.reduce((a, j) => a + j.min, 0)
  const rank = (j: Job) => (j.deadlineToday ? 0 : 2) + (j.prio ? 0 : 1)
  const ess = [...jobs].sort((a, b) => rank(a) - rank(b) || (a.order ?? 0) - (b.order ?? 0))
  const share = needed > usable && needed ? usable / needed : 1
  const bal = ess.map(j => ({ ...j, min: share < 1 ? Math.max(10, Math.floor(j.min * share / 5) * 5) : j.min }))
  const soft = [...jobs].sort((a, b) => rank(a) - rank(b) || Number(!!a.heavy) - Number(!!b.heavy) || a.min - b.min)
  const raw: Option[] = [{ key: 'essentials', ...lay(ess, gaps, { chunk: 15 }) }, { key: 'balanced', ...lay(bal, gaps, { chunk: 10 }) }, { key: 'gentle', ...lay(soft, gaps, { chunk: 10, cap: 25, rest: 10 }) }]
  // reduced scope is unfinished work too: report every missing minute
  for (const o of raw) o.left = jobs.map(j => ({ id: j.id, title: j.title, min: j.min - o.slots.filter(s => s.id === j.id).reduce((a, s) => a + s.end - s.start, 0) })).filter(x => x.min > 0)
  const seen = new Set<string>(), options = raw.filter(o => { const k = o.slots.map(s => `${s.id}:${s.start}-${s.end}`).sort().join('|'); if (!o.slots.length || seen.has(k)) return false; seen.add(k); return true })
  return { usable, needed, shortfall: Math.max(0, needed - usable), gaps, options }
}
export const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
export interface Sample { activity: string; est?: number; active: number; done: boolean }
/** Needs five comparable completed sessions; otherwise there is no suggestion at all. */
export function reality(samples: Sample[], activity: string): { factor: number; n: number } | null {
  const r = samples.filter(s => s.activity === activity && s.done && (s.est ?? 0) > 0 && s.active > 0).map(s => s.active / s.est!)
  return r.length < 5 ? null : { factor: median(r)!, n: r.length }
}
export const corrected = (est: number, f: number) => Math.round(est * f / 5) * 5
/** Capacity of each day against what an import wants to add. */
export const capacity = (days: { date: string; free: number; need: number }[]) => ({ days: days.map(d => ({ ...d, over: Math.max(0, d.need - d.free) })), over: days.reduce((a, d) => a + Math.max(0, d.need - d.free), 0) })
