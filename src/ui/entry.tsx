'use client'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { commit, db, newItem, uid, type Change, type Item, type Rec } from '@/lib/db'
import { addDays, dow, today, weekday, type ISO } from '@/lib/dates'
import { editOcc, expand, hits, removeOcc, setStatus, type Occ, type Scope } from '@/lib/occur'
import { readInline } from '@/lib/parse'
import { corrected, reality } from '@/lib/elastic'
import { activeMin } from '@/lib/study'
import { useFmt, useItems, useCals, useT, useUI, tr, go } from './store'
import { Drawer, IBtn, Icon, Inline, Links, Row, Select, Toggle } from './common'
import { startSession } from './focus'
export const asOcc = (i: Item): Occ => ({ key: i.id, item: i, date: i.date ?? '', status: i.status, virtual: false })
export const occById = (items: Item[], id: string, date?: ISO): Occ | null => { const i = items.find(x => x.id === id); return !i ? null : i.rec && date && hits(i, date) ? { key: `${id}@${date}`, item: i, date, status: i.occ?.[date] ?? 'open', virtual: true } : asOcc(i) }
export async function toggleOcc(o: Occ, items: Item[]) {
  const wait = (o.item.after ?? []).map(id => items.find(i => i.id === id)).filter(i => i && i.status !== 'done'); if (wait.length && o.status !== 'done') useUI.getState().say(tr('blocked', { n: wait[0]!.title }))
  await setStatus(o, o.status === 'done' ? 'open' : 'done')
}
export function Entry({ o, items, inWeek }: { o: Occ; items: Item[]; inWeek?: boolean }) {
  const t = useT(), f = useFmt(), open = useUI(u => u.open), cals = useCals(), [ed, setEd] = useState(false), it = o.item, c = cals.find(x => x.id === it.cal), kids = items.filter(i => i.parent === it.id)
  const st = { done: t('done'), partial: t('partial'), dropped: t('dropped'), open: t('openSt') }[o.status]
  return <div className={`ln entry ${o.status} k-${it.kind}`} data-item={it.id} data-entry draggable={!ed} onDragStart={e => { e.dataTransfer.setData('text/planner', JSON.stringify({ id: it.id, date: o.date })); e.dataTransfer.effectAllowed = 'move' }}>
    {it.kind === 'task' ? <button type="button" role="checkbox" aria-checked={o.status === 'partial' ? 'mixed' : o.status === 'done'} aria-label={`${it.title}, ${st}`} className={'mk ' + o.status} onClick={() => toggleOcc(o, items)} /> : it.kind === 'event' ? <i className="evt" style={{ background: `color-mix(in srgb, ${c?.color ?? '#888888'}, #ffffff var(--evmix))` }} /> : null}
    {it.start != null && !inWeek && <time>{f.time(it.start)}</time>}
    {ed ? <Inline auto value={it.title} label={t('title')} onSave={async v => { setEd(false); if (!v) await commit('delete', removeOcc(o, 'this')); else await commit('edit', [{ t: 'items', put: { ...it, title: v } }]) }} /> : <button type="button" className="tx" dir="auto" onClick={() => setEd(true)} onKeyDown={e => e.key === 'F2' && open({ k: 'item', id: it.id, date: o.date })}>{it.title}{it.qty != null && !new RegExp(`\\b${it.qty}\\b`).test(it.title) && <small> {f.n(it.qtyDone != null ? `${it.qtyDone}/${it.qty}` : it.qty)}</small>}{kids.length > 0 && <small> {f.n(`${kids.filter(k => k.status === 'done').length}/${kids.length}`)}</small>}</button>}
    {(it.locked || it.protect) && <Icon n="lock" />}
    {ed && <BlurOff off={() => setEd(false)} />}
    <button type="button" className="det" aria-label={`${t('edit')}: ${it.title}`} onClick={() => open({ k: 'item', id: it.id, date: o.date })}><Icon n="more" /></button></div>
}
const BlurOff = ({ off }: { off: () => void }) => { useEffect(() => { const h = (e: FocusEvent) => { if ((e.target as HTMLElement).classList?.contains('inl')) setTimeout(off, 0) }; document.addEventListener('focusout', h); return () => document.removeEventListener('focusout', h) }, []); return null }
/** A writable area bound to the shared records. Tap empty paper to write; long press or right-click for more. */
export function EntryList({ region, occs, items, make, label, lined, style, inWeek, drop, cls = '' }: { region: string; occs: Occ[]; items: Item[]; make: Partial<Item>; label: string; lined?: boolean; style?: CSSProperties; inWeek?: boolean; drop?: Partial<Item>; cls?: string }) {
  const t = useT(), ref = useRef<HTMLDivElement>(null), [fit, setFit] = useState(99), [add, setAdd] = useState<null | Partial<Item>>(null), [menu, setMenu] = useState<{ x: number; y: number } | null>(null), lp = useRef<any>(0), open = useUI(u => u.open)
  useEffect(() => { const el = ref.current; if (!el) return; const m = () => { const ln = parseFloat(getComputedStyle(el).getPropertyValue('--ln')) || 26; setFit(Math.max(1, Math.floor((el.clientHeight + 3) / ln))) }; m(); const r = new ResizeObserver(m); r.observe(el); return () => r.disconnect() }, [])
  const free = cls.includes('grow') ? 999 : fit - (add ? 1 : 0), over = occs.length > free, shown = over ? occs.slice(0, Math.max(0, free - 1)) : occs
  const save = async (v: string) => { const p = readInline(v), kind = add?.kind ?? make.kind; await commit('add', [{ t: 'items', put: newItem({ ...make, ...add, ...(make.precision === 'week' ? { title: p.start != null ? v : p.title } : p), ...(kind ? { kind } : {}) }) }]) }
  const blank = (e: React.MouseEvent) => (e.target as HTMLElement).closest('[data-entry],button,input') == null
  return <div ref={ref} className={`el ${lined ? 'lined' : ''} ${cls}`} data-region={region} style={style} role="list" aria-label={label}
    onClick={e => { if (blank(e) && !menu && useUI.getState().tool === 'hand') setAdd({}) }} onContextMenu={e => { if (blank(e)) { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }) } }}
    onPointerDown={e => { if (e.pointerType !== 'mouse' && blank(e)) { const { clientX: x, clientY: y } = e; lp.current = setTimeout(() => setMenu({ x, y }), 520) } }} onPointerUp={() => clearTimeout(lp.current)} onPointerMove={e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(lp.current) }} onPointerCancel={() => clearTimeout(lp.current)}
    onDragOver={e => { if (drop && e.dataTransfer.types.includes('text/planner')) { e.preventDefault(); ref.current!.classList.add('over') } }} onDragLeave={() => ref.current!.classList.remove('over')} onDrop={e => { ref.current!.classList.remove('over'); const d = e.dataTransfer.getData('text/planner'); if (!d || !drop) return; e.preventDefault(); const { id, date } = JSON.parse(d), o = occById(items, id, date); if (o) moveTo(o, drop) }}>
    {shown.map(o => <Entry key={o.key} o={o} items={items} inWeek={inWeek} />)}
    {over && <button type="button" className="ovr" onClick={() => make.date && make.precision !== 'week' ? open({ k: 'day', date: make.date }) : ref.current!.classList.toggle('grow')}>{t('more', { n: occs.length - shown.length })}</button>}
    {add ? <div className="ln entry" data-entry>{(add.kind ?? make.kind ?? 'task') === 'task' && <span className="mk open" />}<Inline auto clear value="" label={label} onSave={v => { if (v) save(v) }} /><AddEnd ref0={ref} end={() => setAdd(null)} /></div> : <button type="button" className="sr" onClick={() => setAdd({})}>{`${t('addHere')}: ${label}`}</button>}
    {menu && <Menu {...menu} close={() => setMenu(null)} items={[[t('write'), () => setAdd({ kind: 'note' })], [t('task'), () => setAdd({ kind: 'task' })], [t('schedule'), async () => { const i = newItem({ ...make, title: t('event'), kind: 'event', ...(make.date ? { precision: 'exact', start: 16 * 60, dur: 60 } : {}) }); await commit('add', [{ t: 'items', put: i }]); open({ k: 'item', id: i.id }) }], [t('stickers'), () => { useUI.getState().setMode('studio'); open({ k: 'stickers' }) }], [t('mic'), () => open({ k: 'command' })]]} />}</div>
}
const AddEnd = ({ ref0, end }: { ref0: React.RefObject<HTMLDivElement | null>; end: () => void }) => { useEffect(() => { const h = (e: PointerEvent) => { if (!ref0.current?.contains(e.target as Node)) end() }, k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Tab') setTimeout(end, 0) }; document.addEventListener('pointerdown', h); document.addEventListener('keydown', k); return () => { document.removeEventListener('pointerdown', h); document.removeEventListener('keydown', k) } }, []); return null }
export function Menu({ x, y, items, close }: { x: number; y: number; items: [string, () => void][]; close: () => void }) {
  const r = useRef<HTMLDivElement>(null); useEffect(() => { r.current?.querySelector('button')?.focus(); const h = (e: Event) => { if (!r.current?.contains(e.target as Node)) close() }; const id = setTimeout(() => document.addEventListener('pointerdown', h), 50); return () => { clearTimeout(id); document.removeEventListener('pointerdown', h) } }, [])
  return <div ref={r} className="menu" role="menu" style={{ left: Math.min(x, innerWidth - 170), top: Math.min(y, innerHeight - items.length * 40 - 10) }} onKeyDown={e => e.key === 'Escape' && close()}>{items.map(([l, f]) => <button type="button" role="menuitem" key={l} onClick={e => { e.stopPropagation(); close(); f() }}>{l}</button>)}</div>
}
export async function moveTo(o: Occ, to: Partial<Item>) {
  const p: Partial<Item> = { ...to }; if (to.date && to.precision !== 'week') { p.slot = to.slot ?? 'day'; p.precision = to.precision ?? (o.item.start != null ? 'exact' : o.item.win ? 'window' : 'day'); if (p.precision === 'range') p.precision = 'day' } else if (to.precision === 'week') { p.start = undefined; p.win = undefined }
  await commit('move', editOcc(o, p, 'this')); useUI.getState().say(tr('moved') + ': ' + o.item.title, true)
}
/** Overlap check that includes hidden calendars; private titles are not revealed. */
export function clashes(o: { item: Item; date: ISO }, items: Item[], cals: { id: string; hidden?: boolean; private?: boolean }[]) {
  const a = o.item; if (a.start == null) return []; const e = a.start + (a.dur ?? 30)
  return expand(items, o.date, o.date).filter(x => x.item.id !== a.id && x.item.start != null && x.status === 'open' && x.item.start < e && x.item.start + (x.item.dur ?? 30) > a.start!).map(x => { const c = cals.find(k => k.id === x.item.cal); return c?.private ? tr('busy') : x.item.title })
}
const toT = (m?: number) => m == null ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, frT = (s: string) => s ? +s.slice(0, 2) * 60 + +s.slice(3, 5) : undefined
const num = (s: string) => s === '' ? undefined : Math.max(0, +s)
export function ItemDrawer({ id, date }: { id: string; date?: ISO }) {
  const items = useItems(), t = useT(), f = useFmt(), cals = useCals(), open = useUI(u => u.open), loc = useUI(u => u.s.locale), o = occById(items, id, date), [d, setD] = useState<Item | null>(null), [ask, setAsk] = useState<null | 'save' | 'del'>(null)
  const ss = useLiveQuery(() => db().sessions.where('state').equals('done').toArray(), []) ?? []
  useEffect(() => { if (o && !d) setD({ ...o.item, date: o.virtual ? o.date : o.item.date }) }, [o, d])
  const hint = useMemo(() => d?.dur ? reality(ss.map(s => ({ activity: s.activity, est: s.est, active: activeMin(s), done: true })), d.subject || d.title) : null, [ss, d?.dur, d?.subject, d?.title])
  if (!o || !d) return null
  const p = (x: Partial<Item>) => setD({ ...d, ...x }), kids = items.filter(i => i.parent === id), cl = clashes({ item: d, date: d.date ?? '' }, items, cals)
  const save = async (sc: Scope) => { const { rev: _r, updatedAt: _u, ...x } = d; if (x.precision !== 'exact') x.start = undefined; if (x.precision !== 'window') x.win = undefined; if (x.precision === 'none') x.date = null; const ch = editOcc(o, sc === 'this' ? { ...x, rec: undefined, id: undefined as any } : { ...x, ...(o.virtual && sc === 'all' && d.date === o.date ? { date: o.item.date } : {}) }, sc)
    if (sc === 'this' && o.virtual) { const put = ch[1].put; put.id = `${id}_${o.date}`; put.series = id }
    await commit('edit', ch); open(null) }
  const recurring = o.virtual && !!o.item.rec
  return <Drawer title={d.title || t('task')} foot={ask ? <div className="ask"><p>{t('scopeQ')}</p>{(['this', 'future', 'all'] as Scope[]).map(s => <button type="button" className="btn" key={s} onClick={async () => { if (ask === 'save') await save(s); else { await commit('delete', removeOcc(o, s)); open(null); useUI.getState().say(t('del'), true) } }}>{t(s === 'this' ? 'onlyThis' : s === 'future' ? 'andFuture' : 'series')}</button>)}</div> : <><button type="button" className="btn main" onClick={() => recurring ? setAsk('save') : save('all')}>{t('save')}</button><button type="button" className="btn" onClick={() => { startSession(o); }}>{t('startFocus')}</button><button type="button" className="btn quiet" onClick={async () => { if (recurring) setAsk('del'); else { await commit('delete', [...removeOcc(o, 'all'), ...kids.map(k => ({ t: 'items' as const, del: k.id }))]); open(null); useUI.getState().say(t('del') + ': ' + d.title, true) } }}>{t('del')}</button></>}>
    <Row l={t('title')} wide><input dir="auto" data-auto value={d.title} onChange={e => p({ title: e.target.value })} /></Row>
    <Links label={t('task')} value={d.kind} items={[['task', t('task')], ['event', t('event')], ['note', t('note')]]} onPick={k => p({ kind: k as Item['kind'] })} />
    <Row l={t('when')}><Select label={t('when')} v={d.precision} on={v => p({ precision: v as Item['precision'], date: v === 'none' ? null : d.date ?? date ?? today(), slot: v === 'week' ? (d.slot === 'day' ? 'todo' : d.slot) : d.slot, start: v === 'exact' ? d.start ?? 16 * 60 : d.start, win: v === 'window' ? d.win ?? 'afternoon' : d.win })} o={[['exact', t('exact')], ['window', t('window')], ['day', t('anyDay')], ['week', t('inWeek')], ['range', t('range')], ['none', t('noDate')]]} /></Row>
    {d.precision !== 'none' && <Row l={t('date')}><input type="date" value={d.date ?? ''} onChange={e => e.target.value && p({ date: e.target.value })} /></Row>}{d.date && d.precision !== 'none' && <p className="hint">{weekday(d.date, loc)}, {f.date(d.date)}</p>}
    {d.precision === 'range' && <Row l={t('endDate')}><input type="date" min={d.date ?? undefined} value={d.endDate ?? ''} onChange={e => p({ endDate: e.target.value || undefined })} /></Row>}
    {d.precision === 'exact' && <Row l={t('start')}><input type="time" value={toT(d.start)} onChange={e => p({ start: frT(e.target.value) })} /></Row>}
    {d.precision === 'window' && <Row l={t('window')}><Select label={t('window')} v={d.win ?? 'afternoon'} on={v => p({ win: v as any })} o={[['morning', t('morning')], ['afternoon', t('afternoon')], ['evening', t('evening')]]} /></Row>}
    <Row l={t('estimate')}><input type="number" min="0" step="5" inputMode="numeric" value={d.dur ?? ''} onChange={e => p({ dur: num(e.target.value) })} /></Row>
    {hint && corrected(d.dur!, hint.factor) !== d.dur && <p className="hint">{t('suggest', { n: hint.n, m: corrected(d.dur!, hint.factor) })} <button type="button" className="lnk" onClick={() => p({ dur: corrected(d.dur!, hint.factor), note: [d.note, `${t('original')}: ${d.dur} ${t('minutes')}`].filter(Boolean).join('\n') })}>{t('apply')}</button></p>}
    {cl.length > 0 && <p className="hint warn" role="status">{t('clash', { n: cl.join('، ') })}</p>}
    <div className="two"><Row l={t('quantity')}><input type="number" min="0" value={d.qty ?? ''} onChange={e => p({ qty: num(e.target.value) })} /></Row><Row l={t('unit')}><input dir="auto" value={d.unit ?? ''} onChange={e => p({ unit: e.target.value || undefined })} /></Row></div>
    <Row l={t('subject')}><input dir="auto" value={d.subject ?? ''} onChange={e => p({ subject: e.target.value || undefined })} /></Row>
    <Row l={t('enough')} wide><input dir="auto" placeholder={t('enoughEx')} value={d.enough ?? ''} onChange={e => p({ enough: e.target.value || undefined })} /></Row>
    <Row l={t('repeat')}><Select label={t('repeat')} v={d.rec?.freq ?? ''} on={v => p({ rec: v ? { freq: v as Rec['freq'], interval: 1, days: v === 'weekly' ? [dow(d.date ?? today())] : undefined } : undefined })} o={[['', t('never')], ['daily', t('daily')], ['weekly', t('weekly')], ['monthly', t('monthly')], ['yearly', t('yearly')]]} /></Row>
    {d.rec && <>{d.rec.freq === 'weekly' && <div className="days">{[1, 2, 3, 4, 5, 6, 0].map(x => { const on = d.rec!.days?.includes(x); return <button type="button" key={x} aria-pressed={on} onClick={() => { const n = on ? d.rec!.days!.filter(y => y !== x) : [...d.rec!.days ?? [], x]; if (n.length) p({ rec: { ...d.rec!, days: n } }) }}>{weekday(addDays('2026-01-04', x), loc, 'short')}</button> })}</div>}<Row l={t('until')}><input type="date" value={d.rec.until ?? ''} onChange={e => p({ rec: { ...d.rec!, until: e.target.value || undefined } })} /></Row></>}
    <Row l={t('calendars')}><Select label={t('calendars')} v={d.cal} on={v => p({ cal: v })} o={cals.map(c => [c.id, c.name])} /></Row>
    <Row l={t('priorities')}><Select label={t('priorities')} v={d.slot} on={v => p({ slot: v as any })} o={[['day', '—'], ['priority', t('priorities')], ['todo', t('todo')]]} /></Row>
    <Row l={t('protect')}><Select label={t('protect')} v={d.protect ?? ''} on={v => p({ protect: (v || undefined) as any })} o={[['', '—'], ['sleep', t('sleep')], ['meal', t('meal')], ['rest', t('rest')], ['school', t('school')], ['class', t('class')]]} /></Row>
    <Toggle l={t('pinned')} v={!!d.locked} on={v => p({ locked: v })} />
    <div className="two"><Row l={t('deadline')}><input type="date" value={d.deadline ?? ''} onChange={e => p({ deadline: e.target.value || undefined })} /></Row><Row l={t('remind')}><input type="number" min="0" value={d.remind ?? ''} onChange={e => p({ remind: num(e.target.value) })} /></Row></div>
    <Row l={t('after')}><Select label={t('after')} v={d.after?.[0] ?? ''} on={v => p({ after: v ? [v] : undefined })} o={[['', '—'], ...items.filter(i => i.id !== id && i.kind === 'task' && !i.after?.includes(id) && i.status !== 'done').slice(-60).map(i => [i.id, i.title] as [string, string])]} /></Row>
    <Row l={t('link')}><input type="url" dir="ltr" value={d.link ?? ''} onChange={e => p({ link: e.target.value || undefined })} /></Row>{d.link && /^https?:\/\//.test(d.link) && <a className="lnk" href={d.link} target="_blank" rel="noreferrer noopener">{t('open')}</a>}
    <h3>{t('subtasks')}</h3>{kids.map(k => <div className="ln" key={k.id}><button type="button" role="checkbox" aria-checked={k.status === 'done'} aria-label={k.title} className={'mk ' + k.status} onClick={() => setStatus(asOcc(k), k.status === 'done' ? 'open' : 'done')} /><Inline value={k.title} label={t('subtasks')} onSave={v => commit('edit', [v ? { t: 'items', put: { ...k, title: v } } : { t: 'items', del: k.id }])} /></div>)}
    <div className="ln"><span className="mk ghost" /><Inline value="" clear label={t('subtasks')} onSave={v => v && commit('add', [{ t: 'items', put: newItem({ title: v, parent: id, cal: d.cal, precision: 'none' }) }])} /></div>
    <Row l={t('note')} wide><textarea dir="auto" rows={3} value={d.note ?? ''} onChange={e => p({ note: e.target.value || undefined })} /></Row>
    <div className="btns"><button type="button" className="btn quiet" onClick={async () => { const { id: _i, rev: _r, updatedAt: _u, occ: _o, series: _s, orig: _g, originKey: _k, importId: _m, ...x } = d; await commit('add', [{ t: 'items', put: newItem({ ...x, status: 'open', qtyDone: undefined }) }]); open(null) }}>{t('copy')}</button>{o.status !== 'dropped' ? <button type="button" className="btn quiet" onClick={() => { setStatus(o, 'dropped'); open(null) }}>{t('drop')}</button> : <button type="button" className="btn quiet" onClick={() => { setStatus(o, 'open'); open(null) }}>{t('reopen')}</button>}</div>
  </Drawer>
}
export function DayList({ date }: { date: ISO }) { const items = useItems(), f = useFmt(), t = useT(), open = useUI(u => u.open), os = expand(items, date, date).filter(o => !o.item.parent)
  return <Drawer title={f.date(date)} foot={<button type="button" className="btn" onClick={() => { open(null); go('day/' + date) }}>{t('open')}</button>}><EntryList region="x" cls="grow" occs={os} items={items} make={{ date, precision: 'day' }} label={f.date(date)} style={{ minHeight: 260 }} lined /></Drawer> }
export const changesFor = (cs: Change[]) => cs; export { uid, IBtn }
