import { addDays, p2, type ISO } from './dates'
import { newItem, type Item, type Rec } from './db'
const D = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const esc = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), un = (s: string) => s.replace(/\\n/gi, '\n').replace(/\\([\\;,])/g, '$1')
const dt = (d: ISO, m: number) => `${d.replace(/-/g, '')}T${p2(Math.floor(m / 60))}${p2(m % 60)}00`
const fold = (l: string) => { const o: string[] = []; while (l.length > 70) { o.push(l.slice(0, 70)); l = ' ' + l.slice(70) } o.push(l); return o.join('\r\n') }
/** Floating local times: a 16:00 class stays at 16:00 wherever the file is opened. */
export function toICS(items: Item[]) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Digital Planner//EN']
  for (const i of items) { if (!i.date || i.precision === 'week' || i.precision === 'none') continue
    L.push('BEGIN:VEVENT', `UID:${i.id}@planner`, `DTSTAMP:${new Date(i.updatedAt || i.createdAt).toISOString().replace(/[-:]|\.\d+/g, '')}`, `SUMMARY:${esc(i.title)}`)
    if (i.start != null) { const e = i.start + (i.dur ?? 30); L.push(`DTSTART:${dt(i.date, i.start)}`, `DTEND:${e >= 1440 ? dt(addDays(i.date, 1), e - 1440) : dt(i.date, e)}`) }
    else L.push(`DTSTART;VALUE=DATE:${i.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(i.endDate ?? i.date, 1).replace(/-/g, '')}`)
    if (i.rec) { L.push(`RRULE:FREQ=${i.rec.freq.toUpperCase()};INTERVAL=${i.rec.interval}${i.rec.days?.length ? ';BYDAY=' + i.rec.days.map(x => D[x]) : ''}${i.rec.until ? ';UNTIL=' + i.rec.until.replace(/-/g, '') + 'T235959' : ''}`); for (const x of i.ex ?? []) L.push(i.start != null ? `EXDATE:${dt(x, i.start)}` : `EXDATE;VALUE=DATE:${x.replace(/-/g, '')}`) }
    if (i.note) L.push(`DESCRIPTION:${esc(i.note)}`); L.push('END:VEVENT') }
  return [...L, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
export function fromICS(text: string, cal: string): Item[] {
  const out: Item[] = []
  for (const ev of text.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1)) {
    const lines = ev.split('END:VEVENT')[0].split(/\r?\n/), all = (k: string) => lines.filter(l => l.startsWith(k + ':') || l.startsWith(k + ';')).map(l => l.slice(l.indexOf(':') + 1)), g = (k: string) => all(k)[0]
    const rd = (v?: string): [ISO, number | undefined] | null => { const m = v?.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?/); if (!m) return null
      if (m[6]) { const x = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])); return [`${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`, x.getHours() * 60 + x.getMinutes()] }
      return [`${m[1]}-${m[2]}-${m[3]}`, m[4] ? +m[4] * 60 + +m[5] : undefined] }
    const a = rd(g('DTSTART')), b = rd(g('DTEND')); if (!a) continue
    let rec: Rec | undefined; const rr = g('RRULE'); if (rr) { const o = Object.fromEntries(rr.split(';').map(x => x.split('='))); if (['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(o.FREQ)) rec = { freq: o.FREQ.toLowerCase(), interval: +(o.INTERVAL ?? 1), days: o.BYDAY?.split(',').map((x: string) => D.indexOf(x)).filter((x: number) => x >= 0), until: rd(o.UNTIL)?.[0] } }
    out.push(newItem({ kind: 'event', title: un(g('SUMMARY') ?? '—'), cal, date: a[0], start: a[1], precision: a[1] != null ? 'exact' : 'day', dur: a[1] != null && b?.[1] != null ? b[1] - a[1] + (b[0] > a[0] ? 1440 : 0) : undefined, rec, ex: all('EXDATE').flatMap(x => x.split(',')).map(x => rd(x)?.[0]).filter(Boolean) as ISO[], note: g('DESCRIPTION') ? un(g('DESCRIPTION')!) : undefined, originKey: 'ics:' + (g('UID') ?? a.join()) }))
  }
  return out
}
