import { addDays, dow, isISO, latin, startOfWeek, toISO, type ISO } from './dates'
import type { ImportRow, Item, Rec, Win } from './db'
/** Deterministic, on-device reading of Persian and English planner text. Nothing here is sent anywhere. */
export const norm = (s: string) => latin(s).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f\u200e]/g, ' ').replace(/ـ/g, '').replace(/\s+/g, ' ').trim()
const DAYS: [RegExp, number][] = [
  [/(یک شنبه|یکشنبه|\bsun(day)?s?\b|星期日|周日|воскресенье)/i, 0], [/(دو شنبه|دوشنبه|\bmon(day)?s?\b|星期一|周一|понедельник)/i, 1],
  [/(سه شنبه|سهشنبه|\btue(s|sday)?s?\b|星期二|周二|вторник)/i, 2], [/(چهار شنبه|چهارشنبه|\bwed(nesday)?s?\b|星期三|周三|сред[ау])/i, 3],
  [/(پنج شنبه|پنجشنبه|\bthu(r|rs|rsday)?s?\b|星期四|周四|четверг)/i, 4], [/(جمعه|\bfri(day)?s?\b|星期五|周五|пятниц[ау])/i, 5], [/(شنبه|\bsat(urday)?s?\b|星期六|周六|суббот[ау])/i, 6]]
export function findDay(s: string): { day: number; m: string } | null { for (const [r, day] of DAYS) { const m = s.match(r); if (m) return { day, m: m[0] } } return null }
const JM = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
const GM = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const NUM: Record<string, number> = { یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9, ده: 10, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }
const UNITS: [RegExp, string][] = [[/^(تست|tests?|مرتبه تست)$/i, 'tests'], [/^(سوال|سؤال|مسئله|مساله|مسأله|تمرین|questions?|problems?|exercises?|题)$/i, 'problems'], [/^(صفحه|pages?|页)$/i, 'pages'], [/^(درس|فصل|chapters?|lessons?)$/i, 'chapters'], [/^(کلمه|لغت|words?|cards?|کارت)$/i, 'words'], [/^(ویدیو|videos?)$/i, 'videos']]
export interface Bits { title: string; start?: number; end?: number; dur?: number; qty?: number; unit?: string; win?: Win; flags: string[] }
/** Pulls time, duration and quantity out of one line, leaving the rest as the title. Anything unclear is flagged. */
export function readLine(raw: string): Bits {
  let s = ' ' + norm(raw).replace(/^[\s•\-–*·▪◦☐\[\]x]+\s*/i, '') + ' '
  const flags: string[] = [], out: Bits = { title: '', flags }
  const eat = (re: RegExp, f: (m: RegExpMatchArray) => void | false) => { const m = s.match(re); if (m && f(m) !== false) s = s.replace(m[0], ' ') }
  if (/\d\s*[?؟]\s*[:\d]|[?؟]{1,}\s*[:]\s*\d|\d\s*[:]\s*[?؟]|\d[?؟]|[?؟]\d/.test(s)) { flags.push('unclear'); s = s.replace(/(?:\s(?:ساعت|at))?\s\S*\d\S*[?؟]\S*|\S*[?؟]\S*\d\S*/g, ' ') }
  const mer = (h: number, mm: number, tag?: string) => { const t = (tag ?? '').toLowerCase()
    if (/pm|ب ?ظ|عصر|شب|بعد ?از ?ظهر/.test(t) && h < 12) h += 12
    else if (/am|ق ?ظ|صبح/.test(t)) h %= 12
    else if (h >= 1 && h <= 6) { h += 12; flags.push('assumedPm') }
    return h < 24 && mm < 60 ? h * 60 + mm : undefined }
  const T = '(\\d{1,2})(?::|٫|\\.)(\\d{2})', TAG = '\\s*(am|pm|صبح|عصر|شب|بعد ?از ?ظهر)?'
  eat(new RegExp(`\\s(?:ساعت |از |at |from )?${T}${TAG}\\s*(?:-|–|—|تا|to|until|~)\\s*${T}${TAG}(?=\\s|,|،|\\))`, 'i'), m => {
    out.start = mer(+m[1], +m[2], m[3] ?? m[6]); out.end = mer(+m[4], +m[5], m[6]); if (out.start != null && out.end != null && out.end > out.start) out.dur = out.end - out.start })
  if (out.start == null) eat(/\s(?:از |from |ساعت )(\d{1,2})\s*(?:تا|to|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|صبح|عصر|شب)?(?=\s|,|،)/i, m => {
    out.start = mer(+m[1], 0, m[4]); out.end = mer(+m[2], +(m[3] ?? 0), m[4]); if (out.start != null && out.end != null && out.end > out.start) out.dur = out.end - out.start })
  if (out.start == null) eat(new RegExp(`\\s(?:ساعت |at )?${T}${TAG}(?=\\s|,|،)`, 'i'), m => { out.start = mer(+m[1], +m[2], m[3]) })
  if (out.start == null) eat(/\s(?:at|ساعت)\s+(\d{1,2})\s*(am|pm|صبح|عصر|شب)?(?=\s|,|،)/i, m => { out.start = mer(+m[1], 0, m[2]) })
  if (out.start == null) eat(/\s(\d{1,2})\s*(am|pm)(?=\s|,)/i, m => { out.start = mer(+m[1], 0, m[2]) })
  let dur = 0
  eat(/\s(\d+(?:\.\d+)?)\s*(?:ساعت|hours?|hrs?|h)(?: ?و ?| and | )?(نیم|half)?(?=\s|\d|,|،)/i, m => { dur += +m[1] * 60 + (m[2] ? 30 : 0) })
  eat(/\s(یک|دو|سه|چهار|one|two|three|four) (?:ساعت|hours?)(?: ?و ?(نیم)| and a (half))?(?=\s|,|،)/i, m => { dur += NUM[m[1].toLowerCase()] * 60 + (m[2] || m[3] ? 30 : 0) })
  eat(/\s(نیم ساعت|half an? hour)(?=\s|,|،)/i, () => { dur += 30 })
  eat(/\s~?(\d+)\s*(?:دقیقه|دقیقه ای|minutes?|mins?|min|m|分钟)(?=\s|,|،)/i, m => { dur += +m[1] })
  if (dur && !out.dur) out.dur = Math.round(dur)
  eat(/\s(\d+)\s*(?:تا |عدد )?\s*([\p{L}ؤأ]+)(?=\s|,|،)/iu, m => { const u = UNITS.find(([r]) => r.test(m[2])); if (!u) return false; out.qty = +m[1]; out.unit = u[1]; if (/مسئله|سؤال|سوال|تمرین|تست|problem|question|exercise|test/i.test(m[2])) return })
  if (out.start == null) eat(/\s(?:in the |توی? |در )?(صبح|morning|عصر|بعد ?از ?ظهر|afternoon|شب|غروب|evening|tonight)(?=\s|,|،|\.)/i, m => { out.win = /صبح|morning/i.test(m[1]) ? 'morning' : /شب|غروب|evening|tonight/i.test(m[1]) ? 'evening' : 'afternoon' })
  out.title = s.replace(/[()\[\]]/g, ' ').replace(/\s+([,،:؛;])/g, '$1').replace(/^[\s,،:;؛.\-–|]+|[\s,،:;؛.\-–|]+$/g, '').replace(/[,،]\s*[,،]/g, '،').replace(/\s+/g, ' ').trim()
  return out
}
export interface DateHit { date?: ISO; m: string; every?: number[]; daily?: boolean }
/** Relative and absolute date words, resolved against a reference day. */
export function readDate(raw: string, ref: ISO, ws: number): DateHit | null {
  const s = norm(raw)
  let m = s.match(/\d{4}-\d{2}-\d{2}/); if (m && isISO(m[0])) return { date: m[0], m: m[0] }
  m = s.match(/(1[34]\d\d)[/.-](\d{1,2})[/.-](\d{1,2})/); if (m && +m[2] <= 12 && +m[3] <= 31) return { date: toISO(+m[1], +m[2], +m[3], 'jalali'), m: m[0] }
  m = s.match(new RegExp(`(\\d{1,2}) (${JM.join('|')})(?: (1[34]\\d\\d))?`)); if (m) { const mo = JM.indexOf(m[2]) + 1, y = m[3] ? +m[3] : nearestYear(ref, mo, +m[1], 'jalali'); return { date: toISO(y, mo, +m[1], 'jalali'), m: m[0] } }
  m = s.match(/(?:(\d{1,2}) )?\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?: (\d{1,2}))?(?:,? (20\d\d))?\b/i)
  if (m && (m[1] || m[3])) { const mo = GM.indexOf(m[2].toLowerCase()) + 1, d = +(m[1] ?? m[3]), y = m[4] ? +m[4] : nearestYear(ref, mo, d, 'gregorian'), iso = toISO(y, mo, d, 'gregorian'); if (isISO(iso)) return { date: iso, m: m[0] } }
  m = s.match(/(پس فردا|the day after tomorrow)/i); if (m) return { date: addDays(ref, 2), m: m[0] }
  m = s.match(/(فردا|tomorrow|明天|завтра)/i); if (m) return { date: addDays(ref, 1), m: m[0] }
  m = s.match(/(دیروز|yesterday)/i); if (m) return { date: addDays(ref, -1), m: m[0] }
  m = s.match(/(امروز|امشب|today|tonight|今天|сегодня)/i); if (m) return { date: ref, m: /tonight/i.test(m[0]) ? '' : m[0] }
  m = s.match(/(هر روز|every ?day|daily|روزانه)/i); if (m) return { daily: true, date: ref, m: m[0] }
  const d = findDay(s); if (!d) return null
  const every = s.match(new RegExp(`(هر|every|each)\\s+${d.m}`, 'i')); if (every) { let x = ref; while (dow(x) !== d.day) x = addDays(x, 1); return { every: [d.day], date: x, m: every[0] } }
  const base = startOfWeek(ref, ws), inWeek = Array.from({ length: 7 }, (_, i) => addDays(base, i)).find(x => dow(x) === d.day)!
  const nx = s.match(new RegExp(`(next ${d.m}|${d.m} (?:هفته )?(?:ی |ه )?(?:بعد|بعدی|آینده))`, 'i')); if (nx) return { date: addDays(inWeek, 7), m: nx[0] }
  const pre = s.match(new RegExp(`((?:فقط )?(?:همین|این)|(?:just |only )?this|on)\\s+${d.m}`, 'i'))
  return { date: pre || inWeek >= ref ? inWeek : addDays(inWeek, 7), m: pre?.[0] ?? d.m }
}
function nearestYear(ref: ISO, mo: number, d: number, sys: 'jalali' | 'gregorian') {
  const y0 = +ref.slice(0, 4) - (sys === 'jalali' ? 622 : 0)
  return [y0, y0 + 1].map(y => ({ y, k: Math.abs(Date.parse(toISO(y, mo, Math.min(d, 28), sys)) - Date.parse(ref)) })).sort((a, b) => a.k - b.k)[0].y
}
export const hash = (s: string) => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)!) >>> 0; return h.toString(36) }
export const splitCSV = (l: string, sep = ',') => { const o: string[] = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(c.trim()); c = '' } else c += ch } o.push(c.trim()); return o }
/** Counselor plan → editable rows. Every row keeps its source line. */
export function parsePlan(text: string, weekOf: ISO, ws: number): ImportRow[] {
  const lines = text.split(/\r?\n/), rows: ImportRow[] = [], seen = new Map<string, number>()
  const days = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(weekOf, ws), i)), at = (d: number) => days.find(x => dow(x) === d)!
  const push = (line: number, raw: string, date: ISO | null, b: Bits) => {
    if (!b.title) return
    const flags = [...b.flags]; if (!date) flags.push('noDate')
    const base = hash([date, norm(b.title).toLowerCase(), b.qty ?? '', b.start ?? ''].join('|')), n = seen.get(base) ?? 0; seen.set(base, n + 1); if (n) flags.push('repeat')
    rows.push({ key: n ? `${base}#${n}` : base, line, raw: raw.trim(), title: b.title, date, start: b.start, dur: b.dur, qty: b.qty, unit: b.unit, flags })
  }
  const sep = text.includes('\t') ? '\t' : ',', head = splitCSV(lines[0] ?? '', sep).map(x => norm(x).toLowerCase())
  const col = (...n: string[]) => head.findIndex(h => n.includes(h)), cd = col('day', 'date', 'روز', 'تاریخ'), cs = col('subject', 'title', 'task', 'درس', 'عنوان')
  if (cd >= 0 && cs >= 0) {
    const ct = col('start', 'time', 'ساعت', 'شروع'), cq = col('qty', 'quantity', 'count', 'تعداد'), cu = col('unit', 'واحد'), cm = col('duration', 'minutes', 'مدت', 'دقیقه')
    lines.slice(1).forEach((l, i) => { if (!l.trim()) return; const c = splitCSV(l, sep), dt = readDate(c[cd] ?? '', weekOf, ws), dd = findDay(norm(c[cd] ?? ''))
      const t = c[ct] ? readLine(`${c[ct]} x`) : null, cu2 = cu >= 0 ? UNITS.find(([r]) => r.test(norm(c[cu] ?? ''))) : undefined
      push(i + 2, l, dd ? at(dd.day) : dt?.date ?? null, { title: c[cs], start: t?.start, dur: +latin(c[cm] ?? '') || t?.dur, qty: +latin(c[cq] ?? '') || undefined, unit: cu2?.[1] ?? (c[cu] || undefined), flags: t?.flags ?? [] }) })
    return rows
  }
  let cur: ISO | null = null
  lines.forEach((l, i) => {
    const s = norm(l).replace(/^#+ /, ''); if (!s) return
    const d = findDay(s), abs = readDate(s, weekOf, ws)
    if (d && s.replace(/^[\s\-•*]+/, '').indexOf(d.m) <= 1) {
      let rest = s.slice(s.indexOf(d.m) + d.m.length); cur = at(d.day)
      const dm = readDate(rest, weekOf, ws); if (dm?.date && !findDay(rest)) { cur = dm.date; rest = rest.replace(dm.m, '') }
      rest = rest.replace(/^[\s:،,\-–|]+/, ''); if (!rest) return
      for (const part of rest.split(/\s*[؛;|]\s*|\s*[،,]\s+(?=\D)|،\s*/)) push(i + 1, l, cur, readLine(part))
    } else if (abs?.date && s.replace(abs.m, '').replace(/[\s:،,-]/g, '') === '') cur = abs.date
    else push(i + 1, l, cur, readLine(l))
  })
  return rows
}
export interface WheelEntry { label: string; qty?: string; dup?: boolean }
/** Commas (Latin, Persian, Chinese), bullets and lines all separate; numbers stay with their phrase. */
export function parseList(text: string): WheelEntry[] {
  const seen = new Set<string>()
  return text.split(/\r?\n|[,،、;؛]|(?:^|\s)[•▪◦]\s/).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean).map(label => {
    const k = norm(label).toLowerCase(), dup = seen.has(k); seen.add(k)
    const q = latin(label).match(/\d+\s*\p{L}+/u); return { label, qty: q?.[0], dup } })
}
export type Intent =
  | { k: 'plan' } | { k: 'schedule' } | { k: 'skip'; date: ISO; q: string } | { k: 'late'; min: number; keep: string[] } | { k: 'undo'; when: 'last' | 'lastNight' }
  | { k: 'cards'; from: number; to: number; fl?: string; bl?: string } | { k: 'wheel'; entries: WheelEntry[] } | { k: 'tracker'; defs: { name: string; type: 'duration' | 'count' | 'yesno' }[] }
  | { k: 'move'; q: string; date?: ISO; start?: number; win?: Win } | { k: 'swap'; a: ISO; b: ISO } | { k: 'add'; item: Partial<Item> }
const LANGS: [RegExp, string][] = [[/چینی|chinese|mandarin|中文/i, 'zh'], [/انگلیسی|english/i, 'en'], [/فارسی|persian|farsi/i, 'fa'], [/ژاپنی|japanese/i, 'ja'], [/روسی|russian/i, 'ru'], [/عربی|arabic/i, 'ar']]
export const lang = (s?: string) => s ? LANGS.find(([r]) => r.test(s))?.[1] : undefined
export function readCommand(raw: string, ref: ISO, ws: number): Intent | null {
  const s = norm(raw); if (!s) return null
  const multi = raw.trim().split(/\n/).filter(x => x.trim()).length > 1
  if (multi && raw.split(/\n/).filter(l => findDay(norm(l))).length >= 2) return { k: 'plan' }
  if (/(ساعت ?بندی|زمان ?بندی|schedule (this|my) (plan|week)|just schedule)/i.test(s)) return { k: 'schedule' }
  if (/(فلش ?کارت|flash ?cards?)/i.test(s)) { const p = s.match(/(?:صفحات?|صفحه|pages?|p\.?)\s*(\d+)(?:\s*(?:تا|to|-|–)\s*(\d+))?/i)
    const f = s.match(/(?:سوال|سؤال|جلو|front|questions?|prompts?)(?: \S+)?? (?:in )?([\p{L}]+)/iu), b = s.match(/(?:جواب|پشت|back|answers?) (?:in )?([\p{L}]+)/iu)
    return { k: 'cards', from: p ? +p[1] : 1, to: p ? +(p[2] ?? p[1]) : 0, fl: lang(f?.[1]), bl: lang(b?.[1]) } }
  if (/(برگردون|برگردان|undo|revert)/i.test(s)) return { k: 'undo', when: /(دیشب|last night)/i.test(s) ? 'lastNight' : 'last' }
  if (/(دیر رسید|دیر شد|دیر کرد|running late|i('| a)?m late|late by|got (home|here) late)/i.test(s)) { const b = readLine(s); const keep = [[/شام|dinner|غذا|ناهار|meal/i, 'meal'], [/خواب|sleep/i, 'sleep'], [/استراحت|rest|break/i, 'rest']].filter(([r]) => (r as RegExp).test(s)).map(x => x[1] as string); return { k: 'late', min: b.dur ?? 0, keep } }
  if (/(کلاس ندارم|تعطیله|کنسل|no class|class (is )?cancel|cancel|skip)/i.test(s)) { const d = readDate(s, ref, ws); return { k: 'skip', date: d?.date ?? ref, q: s.replace(d?.m ?? '', '').replace(/(فقط|همین|ندارم|تعطیله|کنسل(ه)?|cancel(led)?|skip|just|only|no|i have|this|my|the)\b/gi, '').replace(/فقط|همین|ندارم/g, '').trim() } }
  const sw = s.match(/(?:swap|جابجا کن|جای)\s+(.+?)\s+(?:and|with|و|با)\s+(.+)/i); if (sw) { const a = readDate(sw[1], ref, ws), b = readDate(sw[2], ref, ws); if (a?.date && b?.date) return { k: 'swap', a: a.date, b: b.date } }
  if (/(ثبت کنم|ترکر|\btrack(er)?\b)/i.test(s)) { const t = s.replace(/(روزانه|هر روز|رو ثبت کنم|را ثبت کنم|ثبت کنم|ترکر|می ?خوام|\b(i want to|track(er)?|daily|every ?day|my)\b)/gi, ' ')
    return { k: 'tracker', defs: t.split(/[,،]| و | and /).map(x => x.replace(/(^| )(رو|را)( |$)/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean).map(name => ({ name, type: /(زمان|مدت|\btime\b|minutes|hours|duration)/i.test(name) ? 'duration' as const : /(تعداد|دفعات|number|count|how many|times)/i.test(name) ? 'count' as const : 'yesno' as const })) } }
  if (/^(move|shift|reschedule|push)\b|(منتقل کن|ببر |بنداز)/i.test(s)) {
    const d = readDate(s, ref, ws), b = readLine((d ? s.replace(d.m, ' ') : s).replace(/^(move|shift|reschedule|push)\b/i, '').replace(/(منتقل کن|رو ببر|را ببر|ببر|بنداز)/g, ' '))
    return { k: 'move', q: b.title.replace(/\b(my|the|session|class|to|for|on)\b/gi, ' ').replace(/(^| )(رو|را|به|برای)(?= |$)/g, ' ').replace(/\s+/g, ' ').trim(), date: d?.date, start: b.start, win: b.win } }
  const parts = parseList(raw); if (parts.length >= 3 && !findDay(s) && !/\d:\d\d/.test(s)) return { k: 'wheel', entries: parts }
  return { k: 'add', item: readEntry(raw.replace(/^\s*(add|اضافه کن)\s+/i, ''), ref, ws) }
}
/** Free text for a new entry: date words, times, durations, quantities and simple recurrence. */
export function readEntry(raw: string, ref: ISO, ws: number, fixed?: ISO): Partial<Item> {
  const s = norm(raw), d = fixed ? null : readDate(s, ref, ws), b = readLine(d?.m ? s.replace(d.m, ' ') : s)
  const date = fixed ?? d?.date ?? ref
  const rec: Rec | undefined = d?.every ? { freq: 'weekly', interval: 1, days: d.every } : d?.daily ? { freq: 'daily', interval: 1 } : undefined
  const isClass = /(کلاس|\bclass\b)/i.test(b.title)
  return { title: b.title || raw.trim(), date, precision: b.start != null ? 'exact' : b.win ? 'window' : 'day', start: b.start, win: b.win, dur: b.dur, qty: b.qty, unit: b.unit, rec, ...(isClass ? { kind: 'event' as const, protect: 'class' as const } : {}) }
}
/** Entries typed straight on paper keep the exact wording; only a leading clock time is lifted out. */
export function readInline(raw: string): Partial<Item> {
  const m = latin(raw.trim()).match(/^(\d{1,2}):(\d{2})(?:\s*[-–]\s*(\d{1,2}):(\d{2}))?\s+(.+)$/)
  if (!m || +m[1] > 23 || +m[2] > 59) return { title: raw.trim() }
  const start = +m[1] * 60 + +m[2], end = m[3] ? +m[3] * 60 + +m[4] : 0
  return { title: raw.trim().split(/\s+/).slice(raw.trim().length - m[5].length > 7 && m[3] ? -m[5].split(/\s+/).length : 1).join(' '), start, precision: 'exact', dur: end > start ? end - start : undefined }
}
export const fuzzy = <T extends { title: string }>(q: string, xs: T[]): T[] => {
  const w = norm(q).toLowerCase().split(' ').filter(x => x.length > 1); if (!w.length) return []
  const alias = (t: string) => norm(t).toLowerCase() + (/(chinese|چینی|中文)/i.test(t) ? ' mandarin' : '') + (/mandarin/i.test(t) ? ' chinese چینی' : '')
  return xs.map(x => ({ x, n: w.filter(k => alias(x.title).includes(k)).length })).filter(y => y.n > 0).sort((a, b) => b.n - a.n).filter((y, _, a) => y.n === a[0].n).map(y => y.x)
}
