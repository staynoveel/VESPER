import { toJalaali, toGregorian, jalaaliMonthLength } from 'jalaali-js'
/** Dates are local calendar dates stored as YYYY-MM-DD. Display calendar never touches the stored value. */
export type ISO = string
export type CalSys = 'gregorian' | 'jalali'
export type Locale = 'en' | 'fa' | 'ar' | 'zh' | 'ja' | 'ru'
export type Numerals = 'latn' | 'arabext' | 'arab'
export const p2 = (n: number) => String(n).padStart(2, '0')
const toMs = (d: ISO) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))
const fromMs = (ms: number): ISO => new Date(ms).toISOString().slice(0, 10)
export const isISO = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && fromMs(toMs(s)) === s
export const addDays = (d: ISO, n: number): ISO => fromMs(toMs(d) + n * 864e5)
export const diffDays = (a: ISO, b: ISO) => Math.round((toMs(b) - toMs(a)) / 864e5)
export const dow = (d: ISO) => new Date(toMs(d)).getUTCDay()
export const today = (now = new Date()): ISO => `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`
export const nowMin = (now = new Date()) => now.getHours() * 60 + now.getMinutes()
export const startOfWeek = (d: ISO, ws: number): ISO => addDays(d, -((dow(d) - ws + 7) % 7))
export const weekDays = (d: ISO, ws: number): ISO[] => { const s = startOfWeek(d, ws); return Array.from({ length: 7 }, (_, i) => addDays(s, i)) }
/** Every 7-day window holds exactly one Monday, so it is a stable key whatever day the week starts on. */
export const weekKey = (d: ISO, ws: number): ISO => weekDays(d, ws).find(x => dow(x) === 1)!
export function isoWeek(d: ISO) { const th = addDays(startOfWeek(d, 1), 3); return Math.floor(diffDays(`${th.slice(0, 4)}-01-01`, th) / 7) + 1 }
export const fmtTime = (m: number, h12 = false) => {
  const h = Math.floor(m / 60) % 24, mm = p2(m % 60)
  return h12 ? `${h % 12 || 12}:${mm}${h < 12 ? 'am' : 'pm'}` : `${p2(h)}:${mm}`
}
/** A month in the chosen calendar system. m is 1..12. */
export interface YM { y: number; m: number }
export function ymOf(d: ISO, sys: CalSys): YM {
  const [y, m, dd] = d.split('-').map(Number)
  if (sys === 'gregorian') return { y, m }
  const j = toJalaali(y, m, dd); return { y: j.jy, m: j.jm }
}
export function dayNum(d: ISO, sys: CalSys) {
  const [y, m, dd] = d.split('-').map(Number)
  return sys === 'gregorian' ? dd : toJalaali(y, m, dd).jd
}
export const shiftYM = ({ y, m }: YM, n: number): YM => { const t = y * 12 + (m - 1) + n; return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 + 1 } }
export function toISO(y: number, m: number, d: number, sys: CalSys): ISO {
  if (sys === 'gregorian') return `${y}-${p2(m)}-${p2(d)}`
  const g = toGregorian(y, m, d); return `${g.gy}-${p2(g.gm)}-${p2(g.gd)}`
}
export const monthLen = ({ y, m }: YM, sys: CalSys) => sys === 'gregorian' ? new Date(Date.UTC(y, m, 0)).getUTCDate() : jalaaliMonthLength(y, m)
export const monthStart = (ym: YM, sys: CalSys) => toISO(ym.y, ym.m, 1, sys)
export const monthEnd = (ym: YM, sys: CalSys) => addDays(monthStart(ym, sys), monthLen(ym, sys) - 1)
/** Real rows only: four, five or six weeks. */
export function monthGrid(ym: YM, sys: CalSys, ws: number): ISO[][] {
  const end = monthEnd(ym, sys), rows: ISO[][] = []
  for (let d = startOfWeek(monthStart(ym, sys), ws); d <= end; d = addDays(d, 7)) rows.push(weekDays(d, ws))
  return rows
}
const J: Record<string, string[]> = {
  en: ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'],
  fa: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
  ru: ['фарвардин', 'ордибехешт', 'хордад', 'тир', 'мордад', 'шахривар', 'мехр', 'абан', 'азар', 'дей', 'бахман', 'эсфанд'],
}
const TAG: Record<Locale, string> = { en: 'en-GB', fa: 'fa-IR', ar: 'ar-EG', zh: 'zh-CN', ja: 'ja-JP', ru: 'ru-RU' }
const cache = new Map<string, Intl.DateTimeFormat>()
const dtf = (loc: Locale, o: Intl.DateTimeFormatOptions) => {
  const k = loc + JSON.stringify(o); let f = cache.get(k)
  if (!f) cache.set(k, f = new Intl.DateTimeFormat(`${TAG[loc]}-u-ca-gregory-nu-latn`, { ...o, timeZone: 'UTC' }))
  return f
}
export const weekday = (d: ISO, loc: Locale, style: 'long' | 'short' | 'narrow' = 'long') => dtf(loc, { weekday: style }).format(toMs(d))
export function monthName({ y, m }: YM, sys: CalSys, loc: Locale, style: 'long' | 'short' = 'long') {
  if (sys === 'jalali') { const n = (J[loc] ?? (loc === 'ar' ? J.fa : J.en))[m - 1]; return style === 'short' && (loc !== 'fa' && loc !== 'ar') ? n.slice(0, 3) : n }
  return dtf(loc, { month: style }).format(Date.UTC(y, m - 1, 1)).replace(/\.$/, '')
}
export const digits = (s: string | number, n: Numerals) => n === 'latn' ? String(s) : String(s).replace(/\d/g, c => (n === 'arabext' ? '۰۱۲۳۴۵۶۷۸۹' : '٠١٢٣٤٥٦٧٨٩')[+c])
export const latin = (s: string) => s.replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
export function fullDate(d: ISO, sys: CalSys, loc: Locale) {
  const ym = ymOf(d, sys), n = dayNum(d, sys), mn = monthName(ym, sys, loc)
  if (loc === 'zh' || loc === 'ja') return sys === 'gregorian' ? `${ym.y}年${ym.m}月${n}日` : `${ym.y} ${mn} ${n}`
  if (loc === 'en') return `${mn} ${n}, ${ym.y}`
  if (loc === 'ru' && sys === 'gregorian') return dtf('ru', { day: 'numeric', month: 'long', year: 'numeric' }).format(toMs(d)).replace(' г.', '')
  return `${n} ${mn} ${ym.y}`
}
export function rangeLabel(a: ISO, b: ISO, sys: CalSys, loc: Locale) {
  const x = ymOf(a, sys), y = ymOf(b, sys), A = dayNum(a, sys), B = dayNum(b, sys)
  const mx = monthName(x, sys, loc), my = monthName(y, sys, loc)
  if (loc === 'zh' || loc === 'ja') return x.m === y.m ? `${x.y}年${mx}${A}–${B}日` : `${x.y}年${mx}${A}日 – ${my}${B}日`
  if (loc === 'en') return x.m === y.m ? `${mx} ${A} – ${B}, ${y.y}` : x.y === y.y ? `${mx} ${A} – ${my} ${B}, ${y.y}` : `${mx} ${A}, ${x.y} – ${my} ${B}, ${y.y}`
  return x.m === y.m ? `${A} – ${B} ${mx} ${y.y}` : `${A} ${mx} – ${B} ${my} ${y.y}`
}
