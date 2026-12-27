'use client'
import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import katex from 'katex'
import { commit, db, fieldId, setField, uid, type Block, type Page } from '@/lib/db'
import { addDays, diffDays, monthEnd, monthStart, startOfWeek, today, ymOf, type ISO } from '@/lib/dates'
import { coll, L, startBlocks, TPLS, type Tpl } from '@/lib/collections'
import { isDue } from '@/lib/cards'
import { useFmt, useT, useUI, go } from './store'
import { addImage, CheckList, Field, FileBtn, IBtn, Img, Inline, Label, Row, Select, useField } from './common'
import { TrackerGrid, RatingRow } from './trackers'
import { CollTable } from './collections'
import { Sheet } from './sheet'
import { SessionTable } from './study'
export function TablePart({ page, slot, cols, n = 6 }: { page: string; slot: string; cols: string[]; n?: number }) {
  const [rows, set] = useField<string[][]>(page, slot, []), loc = useUI(u => u.s.locale), len = Math.max(n, rows.length + 1), ck = (c: string) => c === 'Done' || c === 'Paid'
  const put = (r: number, c: number, v: string) => { const x = Array.from({ length: Math.max(rows.length, r + 1) }, (_, i) => [...rows[i] ?? cols.map(() => '')]); x[r][c] = v; while (x.length && x[x.length - 1].every(y => !y)) x.pop(); set(x) }
  return <div className="tbl" data-region={`f:${slot}`}><table><thead><tr>{cols.map(c => <th key={c}>{L(c, loc)}</th>)}</tr></thead><tbody>{Array.from({ length: len }, (_, r) => <tr key={r}>{cols.map((c, i) => <td key={c}>{ck(c) ? <button type="button" role="checkbox" aria-checked={rows[r]?.[i] === '1'} aria-label={`${L(c, loc)} ${r + 1}`} className={'mk ' + (rows[r]?.[i] === '1' ? 'done' : 'open')} onClick={() => put(r, i, rows[r]?.[i] === '1' ? '' : '1')} /> : <Inline type={c === 'Date' || c === 'Due' ? 'date' : 'text'} value={rows[r]?.[i] ?? ''} label={`${L(c, loc)} ${r + 1}`} onSave={v => put(r, i, v)} />}</td>)}</tr>)}</tbody></table></div>
}
export function Formula({ tex }: { tex: string }) { let h = ''; try { h = katex.renderToString(tex, { throwOnError: false, displayMode: true, trust: false }) } catch { return <code>{tex}</code> } return <div dir="ltr" className="tex" dangerouslySetInnerHTML={{ __html: h }} /> }
/** Text with $…$ maths kept in its own left-to-right run. */
export const Rich = ({ s }: { s: string }) => <span dir="auto" className="rich">{s.split(/(\$[^$]+\$)/).map((p, i) => /^\$.+\$$/.test(p) ? <bdi key={i} dir="ltr" dangerouslySetInnerHTML={{ __html: katex.renderToString(p.slice(1, -1), { throwOnError: false, trust: false }) }} /> : p)}</span>
export function Photos({ page, slot = 'photos', ids, n, board }: { page?: string; slot?: string; ids?: string[]; n?: number; board?: boolean }) {
  const [xs, set] = useField<{ a: string; x?: number; y?: number; w?: number }[]>(page ?? '-', slot, []), t = useT(), g = useRef<any>(null), [mv, setMv] = useState<any>(null), box = useRef<HTMLDivElement>(null)
  if (ids) return <>{ids.map(i => <Img key={i} id={i} alt={t('photo')} />)}</>
  const add = async (fs: File[]) => { const out = []; for (const f of fs) out.push({ a: await addImage(f), x: 4 + (xs.length + out.length) * 9 % 60, y: 5 + (xs.length + out.length) * 7 % 45, w: 24 }); set([...xs, ...out]) }
  if (!board) return <div className="phs">{xs.map(x => <figure key={x.a}><Img id={x.a} alt={t('photo')} /><IBtn i="x" l={t('del')} onClick={() => set(xs.filter(y => y.a !== x.a))} /></figure>)}{xs.length < (n ?? 99) && <FileBtn l={'+ ' + t('photo')} accept="image/*" multiple on={add} />}</div>
  return <div className="vb" ref={box} data-region="board" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = [...e.dataTransfer.files].filter(x => x.type.startsWith('image/')); if (f.length) add(f) }}>{xs.map(x => { const o = mv?.a === x.a ? mv : x; return <figure key={x.a} style={{ insetInlineStart: undefined, left: o.x + '%', top: o.y + '%', width: o.w + '%' }} onPointerDown={e => { if ((e.target as HTMLElement).closest('button')) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); g.current = { x: e.clientX, y: e.clientY, s: x, z: (e.target as HTMLElement).tagName === 'I' } }} onPointerMove={e => { const c = g.current; if (!c) return; const b = box.current!.getBoundingClientRect(), dx = (e.clientX - c.x) / b.width * 100, dy = (e.clientY - c.y) / b.height * 100; setMv(c.z ? { ...c.s, w: Math.max(6, c.s.w + dx) } : { ...c.s, x: c.s.x + dx, y: c.s.y + dy }) }} onPointerUp={() => { if (mv) set(xs.map(y => y.a === mv.a ? mv : y)); g.current = null; setMv(null) }}><Img id={x.a} alt={t('photo')} /><i /><IBtn i="x" l={t('del')} onClick={() => set(xs.filter(y => y.a !== x.a))} /></figure> })}<FileBtn l={'+ ' + t('photo')} accept="image/*" multiple on={add} /></div>
}
function Countdown({ page, slot }: { page: string; slot: string }) { const [v, set] = useField<{ d?: ISO; n?: string }>(page, slot, {}), t = useT(), f = useFmt(); return <div className="cd"><Inline value={v.n ?? ''} label={t('title')} ph={t('title')} onSave={n => set({ ...v, n })} /><input type="date" aria-label={t('date')} value={v.d ?? ''} onChange={e => set({ ...v, d: e.target.value })} />{v.d && <b>{t('countdown', { n: diffDays(today(), v.d) })}</b>}<span className="hint">{v.d && f.date(v.d)}</span></div> }
function FormulaBlock({ page, slot }: { page: string; slot: string }) { const [v] = useField<string>(page, slot, ''); return <div><Field page={page} slot={slot} label="LaTeX" lines={2} className="mono" ph="y = ax^2 + bx + c" />{v && <Formula tex={v} />}</div> }
function LinkBlock({ page, slot }: { page: string; slot: string }) { const [v, set] = useField<string>(page, slot, ''), t = useT(), pages = useLiveQuery(() => db().pages.filter(p => !p.trashed).toArray(), []) ?? [], p = pages.find(x => 'page/' + x.id === v); return <div className="btns"><Select label={t('link')} v={v.startsWith('page/') ? v : ''} on={set} o={[['', t('link')], ...pages.map(x => ['page/' + x.id, x.title] as [string, string])]} /><input type="url" dir="ltr" aria-label="URL" placeholder="https://" value={v.startsWith('http') ? v : ''} onChange={e => set(e.target.value)} />{p ? <button type="button" className="lnk" onClick={() => go(v)}>{p.title}</button> : /^https?:\/\//.test(v) && <a className="lnk" href={v} target="_blank" rel="noreferrer noopener">{t('open')}</a>}</div> }
export function DueCount() { const c = useLiveQuery(() => db().cards.toArray(), []) ?? [], t = useT(), n = c.filter(x => isDue(x)).length; return <button type="button" className="lnk" onClick={() => go('cards')}>{n ? t('dueNow', { n }) : t('noDue')}</button> }
function BlockView({ b, page }: { b: Block; page: string }) {
  const t = useT(), s = useUI(u => u.s), l = b.t ? L(b.t, s.locale) : ''
  const span = (): ISO[] => { const ym = ymOf(today(), s.calsys), a = b.opt?.span === 'month' ? monthStart(ym, s.calsys) : startOfWeek(today(), s.ws), n = b.opt?.span === 'month' ? diffDays(a, monthEnd(ym, s.calsys)) + 1 : 7; return Array.from({ length: n }, (_, i) => addDays(a, i)) }
  switch (b.k) {
    case 'text': return <Field page={page} slot={b.id} label={l || t('bText')} lines={b.n ?? 4} />
    case 'list': return <CheckList page={page} slot={b.id} label={l || t('bList')} n={b.n ?? 5} />
    case 'table': return <TablePart page={page} slot={b.id} cols={b.cols ?? ['Title', 'Notes']} n={b.n} />
    case 'bind': return <CollTable type={b.bind!} compact />
    case 'photo': return <Photos page={page} slot={b.id} />
    case 'tracker': return <TrackerGrid days={span()} only={b.opt?.only} />
    case 'rating': return <RatingRow page={page} slot={b.id} label={l || t('bRating')} n={5} />
    case 'sessions': return <SessionTable />
    case 'countdown': return <Countdown page={page} slot={b.id} />
    case 'formula': return <FormulaBlock page={page} slot={b.id} />
    case 'link': return <LinkBlock page={page} slot={b.id} />
    case 'review': return <DueCount />
    case 'grid': return <div className="pp grid draw" data-region={`f:${b.id}`} style={{ height: (b.n ?? 8) * 28 }} />
  } return null
}
const KINDS = [['text', 'bText'], ['list', 'bList'], ['table', 'bTable'], ['photo', 'bPhoto'], ['grid', 'bGrid'], ['tracker', 'bTracker'], ['countdown', 'bCountdown'], ['formula', 'bFormula'], ['review', 'bReview'], ['link', 'bLink'], ['rating', 'bRating']] as const
export async function newPage(tpl: Tpl, section: string, title: string) { const p: Page = { id: uid(), title, section, tpl: tpl.id, blocks: startBlocks(tpl), paper: tpl.paper, order: Date.now() }; await commit('add', [{ t: 'pages', put: p }]); go('page/' + p.id) }
/** Copies structure only. Written answers, ticks and history stay with the original. */
export async function copyPage(p: Page, withContent: boolean) { const id = uid(), map = new Map<string, string>(), blocks = p.blocks.map(b => { const n = uid(); map.set(b.id, n); return { ...b, id: n } }), ch: any[] = [{ t: 'pages', put: { ...p, id, blocks, title: p.title + ' 2', order: Date.now(), bookmark: false } }]
  if (withContent) for (const f of await db().fields.where('page').equals('page:' + p.id).toArray()) { const sl = map.get(f.slot) ?? f.slot; ch.push({ t: 'fields', put: { id: fieldId('page:' + id, sl), page: 'page:' + id, slot: sl, v: f.v } }) } await commit('add', ch); go('page/' + id) }
export function CustomPage({ id }: { id: string }) {
  const p = useLiveQuery(async () => (await db().pages.get(id)) ?? null, [id]), t = useT(), s = useUI(u => u.s), mode = useUI(u => u.mode), say = useUI(u => u.say); if (p === undefined) return null
  if (!p || p.trashed) return <Sheet page={'page:' + id} route={'page/' + id} name="—" title={t('trash')} date={today()} tab="library"><div className="off"><p>{t('empty')}</p>{p && <button type="button" className="btn" onClick={() => commit('edit', [{ t: 'pages', put: { ...p, trashed: undefined } }])}>{t('restore')}</button>}</div></Sheet>
  const page = 'page:' + id, edit = mode === 'studio' && !p.locked, up = (x: Partial<Page>) => commit('edit', [{ t: 'pages', put: { ...p, ...x } }]), full = p.paper && p.paper !== 'four' && !p.blocks.length
  const mv = (i: number, d: number) => { const b = [...p.blocks], [x] = b.splice(i, 1); b.splice(Math.max(0, i + d), 0, x); up({ blocks: b }) }
  return <Sheet page={page} route={'page/' + id} name={p.title} date={today()} tab="library" title={<Inline value={p.title} label={t('title')} onSave={v => v && up({ title: v })} />} sub={p.locked ? t('lock') : undefined} scroll={!full} links={<div className="links"><button type="button" onClick={() => go('library')}>{t('library')}</button><button type="button" onClick={() => copyPage(p, false)}>{t('copy')}</button><button type="button" aria-pressed={!!p.locked} onClick={() => up({ locked: !p.locked })}>{t('lock')}</button><button type="button" onClick={async () => { await up({ trashed: Date.now() }); go('library'); say(t('del') + ': ' + p.title, true) }}>{t('del')}</button></div>}>
    {full && p.paper !== 'cornell' && <Field page={page} slot="body" label={p.title} className={'pp full ' + p.paper} bare />}
    {p.paper === 'cornell' && <div className="corn"><div><Label>{L('Cues', s.locale)}</Label><Field page={page} slot="cues" label={L('Cues', s.locale)} bare /></div><div><Label>{t('notes')}</Label><Field page={page} slot="body" label={t('notes')} className="pp lined" bare /></div><div className="cs"><Label>{L('Summary', s.locale)}</Label><Field page={page} slot="sum" label={L('Summary', s.locale)} lines={4} /></div></div>}
    {!full && <div className={'bks ' + (p.paper ?? '')}>{p.blocks.map((b, i) => <section key={b.id} className={'bk w' + (b.w ?? 3)}>{edit ? <div className="bked"><Inline value={b.t ?? ''} label={t('title')} ph={t('title')} onSave={v => up({ blocks: p.blocks.map(x => x.id === b.id ? { ...x, t: v } : x) })} /><IBtn i="up" l={t('moveUp')} off={!i} onClick={() => mv(i, -1)} /><IBtn i="full" l={t('width')} onClick={() => up({ blocks: p.blocks.map(x => x.id === b.id ? { ...x, w: ((x.w ?? 3) % 3 + 1) as any } : x) })} /><IBtn i="x" l={t('del')} onClick={() => { up({ blocks: p.blocks.filter(x => x.id !== b.id) }); say(t('del'), true) }} /></div> : b.t && <Label>{L(b.t, s.locale)}</Label>}<BlockView b={b} page={page} /></section>)}{(edit || !p.blocks.length) && !p.locked && <div className="bk w3 addb"><Label>{t('addBlock')}</Label><div className="btns">{KINDS.map(([k, l]) => <button type="button" className="btn quiet" key={k} onClick={() => up({ blocks: [...p.blocks, { id: uid(), k, t: '' }] })}>{t(l)}</button>)}</div></div>}</div>}</Sheet>
}
export const tplName = (id: string, loc: any) => L(TPLS.find(x => x.id === id)?.name ?? '', loc)
export { coll, setField, Row }
