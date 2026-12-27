import { beforeEach, describe, expect, it } from 'vitest'
import * as D from '@/lib/dates'
import { commit, db, newItem, openDB, undoBatch, undoLast, redoLast, StaleError, setField, type Item, type Source } from '@/lib/db'
import { editOcc, expand, removeOcc } from '@/lib/occur'
import { parseList, parsePlan, readCommand, readDate, readEntry, readInline, readLine } from '@/lib/parse'
import { corrected, elastic, reality } from '@/lib/elastic'
import { draftCards, grade, grounded, isDue, toAnki, fromAnki } from '@/lib/cards'
import { fromICS, toICS } from '@/lib/ics'
import { activeMin, report } from '@/lib/study'
import { csv, exportAll, readBackup, restore } from '@/lib/backup'
let n = 0
beforeEach(() => { openDB('t' + n++) })
const SUN = '2026-12-27'
describe('dates', () => {
  it('month grids have the real number of rows', () => {
    expect(D.monthGrid({ y: 2027, m: 2 }, 'gregorian', 1)).toHaveLength(4)
    expect(D.monthGrid({ y: 2026, m: 1 }, 'gregorian', 1)).toHaveLength(5)
    expect(D.monthGrid({ y: 2026, m: 8 }, 'gregorian', 1)).toHaveLength(6)
  })
  it('Jalali conversion, month length and leap day', () => {
    expect(D.ymOf(SUN, 'jalali')).toEqual({ y: 1405, m: 10 }); expect(D.dayNum(SUN, 'jalali')).toBe(6)
    expect(D.monthLen({ y: 1403, m: 12 }, 'jalali')).toBe(30); expect(D.monthLen({ y: 1404, m: 12 }, 'jalali')).toBe(29)
    expect(D.toISO(1403, 12, 30, 'jalali')).toBe('2025-03-20')
  })
  it('week key is the same for Saturday, Sunday and Monday starts that share a Monday', () => {
    for (const ws of [6, 0, 1]) expect(D.weekKey('2026-12-30', ws)).toBe('2026-12-28')
    expect(D.weekDays('2027-01-01', 1)[0]).toBe('2026-12-28'); expect(D.isoWeek('2026-01-05')).toBe(2); expect(D.isoWeek('2027-01-01')).toBe(53)
  })
  it('never shifts across a DST boundary', () => expect(D.addDays('2026-03-28', 2)).toBe('2026-03-30'))
})
describe('commit and undo', () => {
  it('undo restores and redo reapplies', async () => {
    const a = newItem({ title: 'A', date: SUN }); await commit('add', [{ t: 'items', put: a }]); await commit('edit', [{ t: 'items', put: { ...a, title: 'B' } }])
    await undoLast(); expect((await db().items.get(a.id))!.title).toBe('A'); await redoLast(); expect((await db().items.get(a.id))!.title).toBe('B')
    await undoLast(); await undoLast(); expect(await db().items.count()).toBe(0)
  })
  it('undoing an older batch protects later edits and never touches sessions', async () => {
    const a = newItem({ title: 'A', date: SUN }), b = newItem({ title: 'B', date: SUN }); const batch = await commit('import', [{ t: 'items', put: a }, { t: 'items', put: b }], { src: 'import' })
    await commit('edit', [{ t: 'items', put: { ...a, title: 'A2' } }]); await commit('log', [{ t: 'sessions', put: { id: 's', date: SUN, title: 'x', activity: 'x', segs: [[0, 6e4]], state: 'done' } }], { src: 'log' })
    const r = await undoBatch(batch!.id); expect(r).toMatchObject({ restored: 1 }); expect(r.kept.map(k => k.id)).toEqual([a.id]); expect((await db().items.get(a.id))!.title).toBe('A2'); expect(await db().sessions.count()).toBe(1)
  })
  it('rejects a stale preview as a whole', async () => {
    const a = newItem({ title: 'A' }), b = newItem({ title: 'B' }); await commit('add', [{ t: 'items', put: a }, { t: 'items', put: b }]); await commit('edit', [{ t: 'items', put: { ...a, title: 'later' } }])
    await expect(commit('apply', [{ t: 'items', put: { ...b, title: 'x' } }, { t: 'items', put: { ...a, title: 'x' } }], { expect: { [a.id]: 1, [b.id]: 1 } })).rejects.toBeInstanceOf(StaleError)
    expect((await db().items.get(b.id))!.title).toBe('B')
  })
  it('typing merges into one undo step', async () => { await setField('p', 's', 'a'); await setField('p', 's', 'ab'); await undoLast(); expect(await db().fields.count()).toBe(0) })
})
describe('recurrence', () => {
  const cls = (): Item => newItem({ title: 'Class', date: '2026-12-01', precision: 'exact', start: 960, rec: { freq: 'weekly', interval: 1, days: [2] } })
  it('cancels one Tuesday, keeps the series, and undo brings it back', async () => {
    const c = cls(); await commit('add', [{ t: 'items', put: c }]); const o = expand([c], '2026-12-29', '2026-12-29')[0]
    await commit('skip', removeOcc(o, 'this')); let all = await db().items.toArray(); expect(expand(all, '2026-12-22', '2027-01-05').map(x => x.date)).toEqual(['2026-12-22', '2027-01-05'])
    await undoLast(); all = await db().items.toArray(); expect(expand(all, '2026-12-22', '2027-01-05')).toHaveLength(3)
  })
  it('moves one occurrence without duplicating', async () => {
    const c = cls(); await commit('add', [{ t: 'items', put: c }]); await commit('mv', editOcc(expand([c], '2026-12-29', '2026-12-29')[0], { date: '2026-12-30' }, 'this'))
    expect(expand(await db().items.toArray(), '2026-12-28', '2027-01-03').map(x => x.date)).toEqual(['2026-12-30'])
  })
  it('future scope splits the series', async () => {
    const c = cls(); await commit('add', [{ t: 'items', put: c }]); await commit('f', editOcc(expand([c], '2026-12-15', '2026-12-15')[0], { start: 1020 }, 'future'))
    expect(expand(await db().items.toArray(), '2026-12-01', '2026-12-29').map(x => x.item.start)).toEqual([960, 960, 1020, 1020, 1020])
  })
})
describe('reading text', () => {
  it('reads Persian lines', () => {
    expect(readLine('حسابان ۲۰ تست ۴۰ دقیقه')).toMatchObject({ title: 'حسابان', qty: 20, unit: 'tests', dur: 40 })
    expect(readLine('فیزیک ۱۶:۰۰ تا ۱۷:۳۰')).toMatchObject({ title: 'فیزیک', start: 960, dur: 90 })
    expect(readLine('شیمی یک ساعت و نیم')).toMatchObject({ title: 'شیمی', dur: 90 })
  })
  it('flags unclear and assumed times instead of guessing', () => {
    const r = readLine('هندسه ۱۶:؟۰'); expect(r.flags).toContain('unclear'); expect(r.start).toBeUndefined()
    expect(readLine('physics 5:30').flags).toContain('assumedPm')
  })
  it('imports a counselor plan with stable keys', () => {
    const t = 'شنبه: حسابان ۲۰ تست، شیمی ۳۰ دقیقه\nدوشنبه\n- فیزیک ۱۵ مسئله\n- هندسه ۱۷:؟۰\nسه‌شنبه: زبان ۱۰ صفحه'
    const a = parsePlan(t, SUN, 6); expect(a.map(r => [r.title, r.date])).toEqual([['حسابان', '2026-12-26'], ['شیمی', '2026-12-26'], ['فیزیک', '2026-12-28'], ['هندسه', '2026-12-28'], ['زبان', '2026-12-29']])
    expect(a[3].flags).toContain('unclear'); expect(parsePlan(t, SUN, 6).map(r => r.key)).toEqual(a.map(r => r.key)); expect(new Set(a.map(r => r.key)).size).toBe(5)
  })
  it('imports CSV', () => expect(parsePlan('day,subject,qty,unit,start\nMonday,Physics,15,problems,16:00', SUN, 1)[0]).toMatchObject({ title: 'Physics', date: '2026-12-21', qty: 15, unit: 'problems', start: 960 }))
  it('dates', () => {
    expect(readDate('این سه‌شنبه', SUN, 6)!.date).toBe('2026-12-29'); expect(readDate('tomorrow', SUN, 1)!.date).toBe('2026-12-28'); expect(readDate('۱۰ دی', SUN, 6)!.date).toBe('2026-12-31')
    expect(readEntry('هر دوشنبه کلاس فیزیک از ۱۶ تا ۱۷:۳۰', SUN, 6)).toMatchObject({ title: 'کلاس فیزیک', start: 960, dur: 90, rec: { freq: 'weekly', days: [1] }, protect: 'class' })
  })
  it('inline typing keeps wording', () => { expect(readInline('16:00 Calculus 5 problems')).toMatchObject({ title: 'Calculus 5 problems', start: 960 }); expect(readInline('۱۶:۳۰-۱۷:۰۰ حسابان')).toMatchObject({ title: 'حسابان', start: 990, dur: 30 }); expect(readInline('call 2 friends')).toEqual({ title: 'call 2 friends' }) })
})
describe('command fixtures from the brief', () => {
  const c = (s: string) => readCommand(s, SUN, 6)
  it('schedule only', () => expect(c('این برنامه مشاورمه. فقط ساعت‌بندیش کن، تعداد تست‌ها رو تغییر نده.')).toEqual({ k: 'schedule' }))
  it('skip one Tuesday', () => expect(c('فقط همین سه‌شنبه کلاس ندارم.')).toMatchObject({ k: 'skip', date: '2026-12-29' }))
  it('late', () => expect(c('نیم ساعت دیر رسیدم. شام و خوابم رو جابه‌جا نکن.')).toMatchObject({ k: 'late', min: 30, keep: ['meal', 'sleep'] }))
  it('undo last night', () => expect(c('تغییرات دیشب رو برگردون.')).toEqual({ k: 'undo', when: 'lastNight' }))
  it('cards 3–6', () => expect(c('از صفحات ۳ تا ۶ جزوه فلش‌کارت بساز. سؤال چینی باشه و جواب انگلیسی.')).toEqual({ k: 'cards', from: 3, to: 6, fl: 'zh', bl: 'en' }))
  it('wheel has exactly four entries', () => { const r = c('حسابان، مرور زبان چینی، ۲۰ تست شیمی، تمرین پیانو'); expect(r).toMatchObject({ k: 'wheel' }); expect((r as any).entries.map((e: any) => e.label)).toEqual(['حسابان', 'مرور زبان چینی', '۲۰ تست شیمی', 'تمرین پیانو']) })
  it('tracker', () => expect((c('روزانه زمان مطالعه، تعداد تست و دفعات حواس‌پرتی رو ثبت کنم.') as any).defs.map((d: any) => d.type)).toEqual(['duration', 'count', 'count']))
  it('mixed language move keeps a window', () => expect(c('Move my Mandarin session to عصر tomorrow.')).toMatchObject({ k: 'move', q: 'Mandarin', date: '2026-12-28', win: 'afternoon', start: undefined }))
  it('lists', () => { expect(parseList('')).toEqual([]); expect(parseList('a, b، c\n- d e')).toHaveLength(4); expect(parseList('x، x')[1].dup).toBe(true) })
})
describe('elastic day', () => {
  it('explains the 30 minute shortfall and never moves the break', () => {
    const r = elastic(990, 1080, [{ id: 'a', title: 'A', min: 45, prio: true }, { id: 'b', title: 'B', min: 45 }], [{ id: 'k', title: 'break', start: 1020, end: 1050 }])
    expect(r).toMatchObject({ usable: 60, needed: 90, shortfall: 30 }); expect(r.options.length).toBeGreaterThan(0); expect(r.options.length).toBeLessThanOrEqual(3)
    for (const o of r.options) { for (const s of o.slots) expect(s.end <= 1020 || s.start >= 1050).toBe(true); expect(o.planned + o.left.reduce((a, x) => a + x.min, 0)).toBe(90); expect(Math.max(...o.slots.map(s => s.end))).toBeLessThanOrEqual(1080) }
  })
  it('returns zero options when nothing fits', () => expect(elastic(1070, 1080, [{ id: 'a', title: 'A', min: 60 }], [{ id: 'k', title: 'x', start: 1070, end: 1080 }])).toMatchObject({ options: [], shortfall: 60 }))
  it('reality factor', () => {
    const s = (r: number) => ({ activity: 'calc', est: 40, active: 40 * r, done: true }); expect(reality([1, 1, 1.25, 1.5].map(s), 'calc')).toBeNull()
    expect(reality([1, 1, 1.25, 1.5, 2].map(s), 'calc')).toEqual({ factor: 1.25, n: 5 }); expect(corrected(40, 1.25)).toBe(50); expect(reality([...[1, 1, 1.25, 1.5].map(s), { ...s(1), est: 0 }], 'calc')).toBeNull()
  })
})
describe('cards', () => {
  const src: Source = { id: 'x', name: 'n', at: 0, kind: 'text', pages: [{ n: 1, text: 'An electric field is a region around a charge where forces act.\n\nPhotosynthesis: how plants store light.' }, { n: 2, text: ' ' }] }
  it('anchors and grounds', () => { const r = draftCards(src, { deck: 'd' }); expect(r.cards.map(c => c.para)).toEqual([1, 2]); expect(r.cards.every(c => grounded(c, src))).toBe(true); expect(r.low).toEqual([2]); expect(grounded({ ...r.cards[0], back: 'a kind of magnet' }, src)).toBe(false); expect(draftCards(src, { deck: 'd', existing: r.cards }).cards).toHaveLength(0) })
  it('FSRS schedules ahead', () => { const c = draftCards(src, { deck: 'd' }).cards[0], g = grade(c, 3); expect(isDue(c)).toBe(true); expect(isDue(g)).toBe(false); expect(grade(JSON.parse(JSON.stringify(g)), 3, new Date(g.fsrs.due)).fsrs.due).toBeGreaterThan(g.fsrs.due) })
  it('Anki text round trip', () => { const c = draftCards(src, { deck: 'd' }).cards; expect(fromAnki(toAnki(c), 'd').map(x => x.front)).toEqual(c.map(x => x.front)) })
})
describe('interchange and reports', () => {
  it('ICS round trip', () => { const a = newItem({ kind: 'event', title: 'فیزیک, lab', date: SUN, start: 960, dur: 90, precision: 'exact', rec: { freq: 'weekly', interval: 1, days: [0] }, ex: ['2027-01-03'] }); const b = fromICS(toICS([a]), 'study')[0]; expect(b).toMatchObject({ title: a.title, date: SUN, start: 960, dur: 90, rec: { freq: 'weekly', days: [0] }, ex: ['2027-01-03'] }) })
  it('blank weeks stay unknown', () => { const r = report([], [], SUN, D.addDays(SUN, 6)); expect(r.minutes).toBeNull(); expect(r.attempted).toBeNull(); expect(r.perDay.every(d => d.min === null)).toBe(true) })
  it('partial work', () => { const it1 = newItem({ title: 'p', date: SUN, qty: 5, qtyDone: 3, status: 'partial' }); const r = report([it1], [{ id: 's', item: it1.id, date: SUN, title: 'p', activity: 'Calculus', segs: [[0, 6e5], [9e5, 12e5]], state: 'done', attempted: 3, correct: 2, wrong: 1 }], SUN, SUN); expect(r).toMatchObject({ partial: 1, done: 0, minutes: 15, attempted: 3, wrong: 1 }); expect(activeMin({ segs: [[0, 12e4]], away: 6e4 })).toBe(1) })
  it('backup round trip with media', async () => {
    await commit('a', [{ t: 'items', put: newItem({ title: 'سلام', date: SUN }) }, { t: 'assets', put: { id: 'as', name: 'p', mime: 'text/plain', at: 1, blob: new Blob(['hey']) } }]); const s = await exportAll({}); openDB('t-restore'); await restore(readBackup(s), 'replace')
    expect((await db().items.toArray())[0].title).toBe('سلام'); expect(await db().assets.count()).toBe(1); expect(() => readBackup('{"format":"x"}')).toThrow() })
  it('csv is safe', () => expect(csv([['=1+1', 'a,b', -5]])).toContain(`'=1+1,"a,b",-5`))
})
