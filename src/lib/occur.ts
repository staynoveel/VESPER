import { addDays, diffDays, dow, type ISO } from './dates'
import { commit, newItem, type Change, type Item, type Status } from './db'
/** A dated appearance of an item. Recurring items yield one per date without copying the record. */
export interface Occ { key: string; item: Item; date: ISO; status: Status; virtual: boolean }
export function hits(it: Item, d: ISO): boolean {
  const r = it.rec; if (!it.date) return false
  if (!r) return it.date === d
  if (d < it.date || (r.until && d > r.until) || it.ex?.includes(d)) return false
  const n = Math.max(1, r.interval)
  if (r.freq === 'daily') return diffDays(it.date, d) % n === 0
  if (r.freq === 'weekly') {
    const days = r.days?.length ? r.days : [dow(it.date)]; if (!days.includes(dow(d))) return false
    const monday = (x: ISO) => addDays(x, -((dow(x) + 6) % 7)); return (diffDays(monday(it.date), monday(d)) / 7) % n === 0
  }
  const [ay, am, ad] = it.date.split('-').map(Number), [by, bm, bd] = d.split('-').map(Number)
  if (r.freq === 'monthly') return ad === bd && ((by - ay) * 12 + bm - am) % n === 0
  return ad === bd && am === bm && (by - ay) % n === 0
}
export function expand(items: Item[], from: ISO, to: ISO): Occ[] {
  const out: Occ[] = []
  for (const it of items) {
    if (!it.date || it.precision === 'week' || it.precision === 'none') continue
    if (!it.rec) {
      const end = it.precision === 'range' && it.endDate ? it.endDate : it.date
      if (it.date > to || end < from) continue
      if (it.precision === 'range') { out.push({ key: it.id, item: it, date: it.date < from ? from : it.date, status: it.status, virtual: false }); continue }
      out.push({ key: it.id, item: it, date: it.date, status: it.status, virtual: false }); continue
    }
    for (let d = it.date > from ? it.date : from; d <= to; d = addDays(d, 1)) if (hits(it, d)) out.push({ key: `${it.id}@${d}`, item: it, date: d, status: it.occ?.[d] ?? 'open', virtual: true })
  }
  return out.sort(byTime)
}
const wins = { morning: 8 * 60, afternoon: 12 * 60, evening: 18 * 60 }
export const sortMin = (i: Item) => i.start ?? (i.win ? wins[i.win] + .5 : 1e5)
export const byTime = (a: Occ, b: Occ) => a.date.localeCompare(b.date) || sortMin(a.item) - sortMin(b.item) || a.item.order - b.item.order
export type Scope = 'this' | 'future' | 'all'
/** Changes for editing one appearance. History before the split point is never rewritten. */
export function editOcc(o: Occ, patch: Partial<Item>, scope: Scope): Change[] {
  const it = o.item
  if (!it.rec || !o.virtual || scope === 'all') return [{ t: 'items', put: { ...it, ...patch } }]
  if (scope === 'this') return [
    { t: 'items', put: { ...it, ex: [...(it.ex ?? []), o.date] } },
    { t: 'items', put: newItem({ ...it, date: o.date, status: o.status, rec: undefined, ex: undefined, occ: undefined, series: it.id, orig: o.date, ...patch, ...{ id: `${it.id}_${o.date}` } }) }]
  if (o.date === it.date) return [{ t: 'items', put: { ...it, ...patch } }]
  return [{ t: 'items', put: { ...it, rec: { ...it.rec, until: addDays(o.date, -1) } } },
    { t: 'items', put: newItem({ ...it, series: it.id, date: o.date, occ: undefined, ex: it.ex?.filter(x => x >= o.date), ...patch, ...{ id: `${it.id}_f${o.date}` } }) }]
}
export function removeOcc(o: Occ, scope: Scope): Change[] {
  const it = o.item
  if (!it.rec || !o.virtual || scope === 'all') return [{ t: 'items', del: it.id }]
  if (scope === 'this') return [{ t: 'items', put: { ...it, ex: [...(it.ex ?? []), o.date] } }]
  if (o.date === it.date) return [{ t: 'items', del: it.id }]
  return [{ t: 'items', put: { ...it, rec: { ...it.rec, until: addDays(o.date, -1) } } }]
}
export const setStatus = (o: Occ, s: Status) => commit(s === 'done' ? 'complete' : 'reopen', [{ t: 'items', put: o.virtual ? { ...o.item, occ: { ...o.item.occ, [o.date]: s } } : { ...o.item, status: s } }])
