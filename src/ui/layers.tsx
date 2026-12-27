'use client'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import getStroke from 'perfect-freehand'
import { commit, db, uid, type Stroke, type Sticker as St } from '@/lib/db'
import { today } from '@/lib/dates'
import { ART, Sticker } from './art'
import { go, useT, useUI, useFmt } from './store'
import { IBtn, Img } from './common'
interface A { x: number; y: number; w: number; h: number }
const scaleOf = (el: HTMLElement) => el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1
/** Positions of every named area. Ink and stickers are stored against an area, so they survive layout, rotation and language changes. */
export function useAnchors(body: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>) {
  const [m, set] = useState<Map<string, A>>(new Map()), sig = useRef('')
  useEffect(() => { const b = body.current, c = content.current; if (!b || !c) return; let raf = 0
    const run = () => { const o = b.getBoundingClientRect(), k = scaleOf(b), r = new Map<string, A>([['page', { x: 0, y: 0, w: b.offsetWidth, h: b.offsetHeight }]])
      c.querySelectorAll<HTMLElement>('[data-region],[data-item]').forEach(e => { const q = e.getBoundingClientRect(); if (!q.width) return; const id = e.dataset.region ?? 'item:' + e.dataset.item; if (!r.has(id)) r.set(id, { x: (q.left - o.left) / k, y: (q.top - o.top) / k, w: q.width / k, h: q.height / k }) })
      const s = [...r].map(([i, v]) => i + [v.x, v.y, v.w, v.h].map(Math.round)).join(); if (s !== sig.current) { sig.current = s; set(r) } }
    const q = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run) }; q(); const ro = new ResizeObserver(q), mo = new MutationObserver(q); ro.observe(b); ro.observe(c); mo.observe(c, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] }); document.fonts?.ready.then(q); c.addEventListener('scroll', q, true)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); c.removeEventListener('scroll', q, true) } }, [])
  return m
}
const outline = (pts: number[][], size: number) => { const s = getStroke(pts, { size, thinning: .55, smoothing: .5, streamline: .4, simulatePressure: pts.every(p => (p[2] ?? .5) === .5) }); return s.length ? `M${s.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}Z` : '' }
function Path({ s }: { s: Pick<Stroke, 'pts' | 'tool' | 'color' | 'size'> & { id?: string } }) {
  const d = useMemo(() => s.tool === 'pen' ? outline(s.pts, s.size) : '', [s.pts, s.size, s.tool]), [a, b] = [s.pts[0], s.pts[s.pts.length - 1]], P = { 'data-stroke': s.id }
  if (s.tool === 'pen') return <path {...P} d={d} fill={s.color} />
  const l = { ...P, fill: 'none', stroke: s.color, strokeWidth: s.size, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (s.tool === 'marker') return <polyline {...l} points={s.pts.map(p => p.slice(0, 2)).join(' ')} style={{ mixBlendMode: 'multiply' }} opacity=".72" strokeLinecap="butt" />
  if (s.tool === 'line') return <line {...l} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
  if (s.tool === 'rect') return <rect {...l} x={Math.min(a[0], b[0])} y={Math.min(a[1], b[1])} width={Math.abs(a[0] - b[0])} height={Math.abs(a[1] - b[1])} />
  return <ellipse {...l} cx={(a[0] + b[0]) / 2} cy={(a[1] + b[1]) / 2} rx={Math.abs(a[0] - b[0]) / 2} ry={Math.abs(a[1] - b[1]) / 2} />
}
const fitK = (s: Stroke, a: A) => s.anchor.startsWith('item:') ? 1 : Math.min(1, a.w / s.w, a.h / s.h) || 1
export function InkLayer({ page, body, anchors }: { page: string; body: RefObject<HTMLDivElement | null>; anchors: Map<string, A> }) {
  const tool = useUI(u => u.tool), s = useUI(u => u.s), t = useT(), svg = useRef<SVGSVGElement>(null), [cur, setCur] = useState<(Stroke & { a: A }) | null>(null), live = useRef<(Stroke & { a: A }) | null>(null), kill = useRef<Set<string>>(new Set()), [gone, setGone] = useState<Set<string>>(new Set()), [loop, setLoop] = useState<number[][]>([]), [sel, setSel] = useState<Set<string>>(new Set()), drag = useRef<number[] | null>(null), [off, setOff] = useState([0, 0]), penSeen = useRef(0)
  const all = useLiveQuery(async () => { const a = await db().strokes.where('page').equals(page).toArray(), i = await db().strokes.where('anchor').startsWith('item:').toArray(); return [...new Map([...a, ...i].map(x => [x.id, x])).values()] }, [page]) ?? []
  useEffect(() => { setSel(new Set()); setLoop([]) }, [tool, page])
  const vis = all.filter(x => anchors.has(x.anchor)), hidden = all.filter(x => x.page === page && !anchors.has(x.anchor)).length
  const pt = (e: React.PointerEvent | PointerEvent) => { const r = body.current!.getBoundingClientRect(), k = scaleOf(body.current!); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k, e.pointerType === 'pen' ? e.pressure || .5 : .5] }
  const place = (x: Stroke) => { const a = anchors.get(x.anchor)!; return { a, k: fitK(x, a) } }
  const erase = (e: React.PointerEvent) => { for (const el of document.elementsFromPoint(e.clientX, e.clientY)) { const id = (el as SVGElement).dataset?.stroke; if (id && !kill.current.has(id)) { kill.current.add(id); setGone(new Set(kill.current)) } } }
  const down = (e: React.PointerEvent) => {
    if (e.pointerType === 'pen') penSeen.current = Date.now(); if (e.pointerType === 'touch' && (s.penOnly || Date.now() - penSeen.current < 1500)) return // palm rejection
    if (e.button > 0) return; e.preventDefault(); (e.target as Element).setPointerCapture?.(e.pointerId); const p = pt(e)
    if (tool === 'eraser') { kill.current = new Set(); drag.current = p; return erase(e) }
    if (tool === 'lasso') { if (sel.size && vis.some(x => sel.has(x.id) && near(x, p))) { drag.current = p; return } setSel(new Set()); setLoop([p]); return }
    const ov = svg.current!; ov.style.pointerEvents = 'none'; const under = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null; ov.style.pointerEvents = ''
    const itemEl = s.attach === 'item' ? under?.closest<HTMLElement>('[data-item]') : null, reg = under?.closest<HTMLElement>('[data-region]'), anchor = itemEl ? 'item:' + itemEl.dataset.item : reg?.dataset.region ?? 'page', a = anchors.get(anchor) ?? anchors.get('page')!
    const isM = tool === 'marker'; live.current = { id: uid(), page, anchor: anchors.has(anchor) ? anchor : 'page', a, w: a.w, h: a.h, pts: [[p[0] - a.x, p[1] - a.y, p[2]]], tool: tool === 'shape' ? s.shape : isM ? 'marker' : 'pen', color: isM ? s.mark.color : s.pen.color, size: isM ? s.mark.size : s.pen.size }; setCur({ ...live.current })
  }
  const near = (x: Stroke, p: number[]) => { const { a, k } = place(x); return x.pts.some(q => Math.hypot(a.x + q[0] * k + off[0] - p[0], a.y + q[1] * k + off[1] - p[1]) < 26) }
  const move = (e: React.PointerEvent) => {
    if (tool === 'eraser') { if (drag.current) erase(e); return } const p = pt(e)
    if (tool === 'lasso') { if (drag.current) setOff([p[0] - drag.current[0], p[1] - drag.current[1]]); else if (loop.length) setLoop(l => [...l, p]); return }
    const c = live.current; if (!c) return; const evs = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? []; for (const v of evs.length ? evs : [e.nativeEvent as PointerEvent]) { const q = pt(v), n = [+(q[0] - c.a.x).toFixed(1), +(q[1] - c.a.y).toFixed(1), +q[2].toFixed(2)]; if (c.tool === 'pen' || c.tool === 'marker') c.pts.push(n); else { if (e.shiftKey && c.tool === 'line') { const [x, y] = c.pts[0]; if (Math.abs(n[0] - x) > Math.abs(n[1] - y)) n[1] = y; else n[0] = x } c.pts = [c.pts[0], n] } } setCur({ ...c, pts: [...c.pts] })
  }
  const up = async () => {
    if (tool === 'eraser') { drag.current = null; const ids = [...kill.current]; kill.current = new Set(); if (ids.length) await commit('ink', ids.map(id => ({ t: 'strokes', del: id }))); setGone(new Set()); return }
    if (tool === 'lasso') { if (drag.current) { drag.current = null; const [dx, dy] = off; if (dx || dy) await commit('ink', vis.filter(x => sel.has(x.id)).map(x => { const k = place(x).k; return { t: 'strokes', put: { ...x, pts: x.pts.map(q => [q[0] + dx / k, q[1] + dy / k, q[2]]) } } })); setOff([0, 0]) }
      else { const inside = (p: number[]) => { let c = false; for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) { const [xi, yi] = loop[i], [xj, yj] = loop[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c } return c }; setSel(new Set(vis.filter(x => { const { a, k } = place(x), n = x.pts.filter(q => inside([a.x + q[0] * k, a.y + q[1] * k])).length; return n > x.pts.length / 2 }).map(x => x.id))); setLoop([]) } return }
    const c = live.current; live.current = null; if (!c) return; const { a: _, ...st } = c; if (st.pts.length === 1) st.pts.push([st.pts[0][0] + .5, st.pts[0][1] + .5, .5]); await commit('ink', [{ t: 'strokes', put: st }]).catch(() => {}); setCur(null)
  }
  const picked = vis.filter(x => sel.has(x.id))
  return <><svg ref={svg} className={`ink t-${tool}`} style={{ touchAction: s.penOnly ? 'pan-x pan-y pinch-zoom' : 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden>
    {vis.filter(x => !gone.has(x.id)).map(x => { const { a, k } = place(x), m = sel.has(x.id); return <g key={x.id} className={m ? 'picked' : ''} transform={`translate(${a.x + (m ? off[0] : 0)} ${a.y + (m ? off[1] : 0)}) scale(${k})`}><Path s={x} /></g> })}
    {cur && <g transform={`translate(${cur.a.x} ${cur.a.y})`}><Path s={cur} /></g>}{loop.length > 1 && <polygon points={loop.map(p => p.slice(0, 2)).join(' ')} className="loop" />}</svg>
    {picked.length > 0 && <div className="selbar"><IBtn i="x" l={t('del')} onClick={() => { commit('ink', picked.map(x => ({ t: 'strokes', del: x.id }))); setSel(new Set()) }} />{['#211D20', '#602334', '#6E7B8B', '#5C6F45'].map(c => <button type="button" key={c} className="sw" style={{ background: c }} aria-label={c} onClick={() => commit('ink', picked.map(x => ({ t: 'strokes', put: { ...x, color: c } })))} />)}</div>}
    {hidden > 0 && <p className="hid" role="status">{t('hiddenInk', { n: hidden })}</p>}</>
}
export const ACTIONS: Record<string, string> = { focus: 'startFocus', jar: 'jar', moment: 'newMoment', letters: 'letters', wheel: 'wheel', books: 'open', piano: 'open', cards: 'decks', today: 'today' }
export function runAction(a?: string) { const o = useUI.getState().open; if (a === 'focus') go('focus'); else if (a === 'jar') go('memories/jar'); else if (a === 'letters') go('memories/letters'); else if (a === 'moment') o({ k: 'moment', date: today() }); else if (a === 'wheel') go('wheel'); else if (a === 'books') go('list/book'); else if (a === 'piano') go('list/hobby'); else if (a === 'cards') go('cards'); else if (a === 'today') go('day/' + today()); else if (a?.startsWith('r:')) go(a.slice(2)) }
export const StickerBody = ({ s }: { s: St }) => s.label != null ? <span className="stl" dir="auto">{s.label}</span> : s.asset ? <Img id={s.asset} /> : <Sticker id={s.art!} />
export function StickerLayer({ page, body, anchors }: { page: string; body: RefObject<HTMLDivElement | null>; anchors: Map<string, A> }) {
  const mode = useUI(u => u.mode), sel = useUI(u => u.sel), pick = useUI(u => u.pick), decor = useUI(u => u.s.decor), t = useT(), [ov, setOv] = useState<(Partial<St> & { id: string; px?: number; py?: number }) | null>(null), g = useRef<any>(null)
  const xs = useLiveQuery(() => db().stickers.where('page').equals(page).toArray(), [page]) ?? []; if (!decor) return null
  const edit = mode === 'studio', K = () => scaleOf(body.current!)
  const pos = (s: St) => { const a = anchors.get(s.anchor); const B = body.current; return a && { x: a.x + s.fx * a.w, y: B && !B.closest('.s-phone,.scrolls') ? Math.min(a.y + s.fy * a.h, Math.max(0, B.offsetHeight - (s.label != null ? 40 : s.w * .9))) : a.y + s.fy * a.h } }
  const start = (e: React.PointerEvent, s: St, m: 'move' | 'size' | 'rot') => { if (!edit) return; e.stopPropagation(); e.preventDefault(); pick(s.id); if (s.locked && m === 'move') return; const p = pos(s)!; g.current = { m, s, x: e.clientX, y: e.clientY, p }; (e.currentTarget as Element).setPointerCapture(e.pointerId) }
  const mv = (e: React.PointerEvent) => { const c = g.current; if (!c) return; const dx = (e.clientX - c.x) / K(), dy = (e.clientY - c.y) / K(); if (c.m === 'move') setOv({ id: c.s.id, px: c.p.x + dx, py: c.p.y + dy }); else if (c.m === 'size') setOv({ id: c.s.id, w: Math.max(18, c.s.w + (dx + dy) * .8) }); else { let r = c.s.rot + dx * .8; const q = Math.round(r / 45) * 45; if (Math.abs(r - q) < 4) r = q; setOv({ id: c.s.id, rot: r }) } }
  const up = async () => { const c = g.current; g.current = null; if (!c || !ov) return setOv(null); const { px, py, ...r } = ov; let put: St = { ...c.s, ...r }
    if (px != null) { // re-anchor to whatever area now sits under the centre
      const cx = px + c.s.w / 2, cy = py! + c.s.w / 2; let best = 'page', ar = Infinity; for (const [k, a] of anchors) if (!k.startsWith('item:') && k !== 'page' && cx >= a.x && cx <= a.x + a.w && cy >= a.y && cy <= a.y + a.h && a.w * a.h < ar) { ar = a.w * a.h; best = k }
      const a = anchors.get(best)!, grp = c.s.group ? xs.filter(x => x.group === c.s.group && x.id !== c.s.id && !x.locked) : [], dx = px - c.p.x, dy = py! - c.p.y; put = { ...put, anchor: best, fx: (px - a.x) / a.w, fy: (py! - a.y) / a.h }
      await commit('sticker', [{ t: 'stickers', put }, ...grp.map(x => { const b = anchors.get(x.anchor); return { t: 'stickers' as const, put: b ? { ...x, fx: x.fx + dx / b.w, fy: x.fy + dy / b.h } : x } })]) } else await commit('sticker', [{ t: 'stickers', put }]); setOv(null) }
  return <div className={'stk' + (edit ? ' edit' : '')} onPointerDown={e => e.target === e.currentTarget && pick(null)}>{xs.sort((a, b) => a.z - b.z).map(s => { const p = pos(s); if (!p) return null; const o = ov?.id === s.id ? ov : null, w = o?.w ?? s.w, name = s.label ?? (s.art ? ART[s.art]?.[1] : t('photo'))
    return <div key={s.id} data-sticker={s.id} data-act={s.action} className={`st ${sel === s.id && edit ? 'sel' : ''} ${s.anim ? 'anim' : ''} ${s.asset ? 'ph' : ''}`} style={{ left: o?.px ?? p.x, top: o?.py ?? p.y, width: s.label != null ? undefined : w, fontSize: s.label != null ? w / 5 : undefined, opacity: s.op, rotate: `${o?.rot ?? s.rot}deg` }} tabIndex={edit || s.action ? 0 : -1} role={edit || s.action ? 'button' : 'img'} aria-label={name}
      onPointerDown={e => start(e, s, 'move')} onPointerMove={mv} onPointerUp={up} onKeyDown={e => { if (!edit) { if (e.key === 'Enter') runAction(s.action); return } const a = anchors.get(s.anchor)!, d = ({ ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] } as any)[e.key]; if (d) { e.preventDefault(); commit('sticker', [{ t: 'stickers', put: { ...s, fx: s.fx + d[0] / a.w, fy: s.fy + d[1] / a.h } }], { merge: 'y' }) } if (e.key === 'Enter') pick(s.id); if (e.key === 'Delete' || e.key === 'Backspace') commit('sticker', [{ t: 'stickers', del: s.id }]) }}>
      <StickerBody s={s} />{sel === s.id && edit && <><i className="hs" onPointerDown={e => start(e, s, 'size')} /><i className="hr" onPointerDown={e => start(e, s, 'rot')} /></>}</div> })}</div>
}
export async function addSticker(page: string, p: Partial<St>) {
  const el = document.querySelector<HTMLElement>(`[data-page="${CSS.escape(page)}"] .content`), regs = [...el?.querySelectorAll<HTMLElement>('[data-region]') ?? []], big = regs.find(r => r.dataset.region === 'f:notes') ?? regs.sort((a, b) => b.offsetWidth * b.offsetHeight - a.offsetWidth * a.offsetHeight)[0], n = await db().stickers.where('page').equals(page).count()
  const s: St = { id: uid(), page, anchor: big?.dataset.region ?? 'page', fx: .1 + (n * .13) % .6, fy: .15 + (n * .09) % .4, w: 74, rot: 0, op: 1, z: Date.now(), ...p }; await commit('sticker', [{ t: 'stickers', put: s }]); useUI.getState().pick(s.id); return s
}
export function Clock() { const [d, set] = useState(new Date()); useEffect(() => { const i = setInterval(() => set(new Date()), 15000); return () => clearInterval(i) }, []); const f = useFmt(), m = d.getMinutes(), h = d.getHours() % 12 + m / 60, hand = (a: number, l: number) => <path d={`M20 20 L${20 + l * Math.sin(a)} ${20 - l * Math.cos(a)}`} />; return <svg viewBox="0 0 40 40" className="clk" role="img" aria-label={f.time(d.getHours() * 60 + m)}><circle cx="20" cy="20" r="18" />{hand(h / 12 * 6.283, 9)}{hand(m / 60 * 6.283, 14)}</svg> }
export function Rain() { const drops = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ l: (i * 37 % 100) + (i % 3) * .3, d: (i * .37) % 2.6, t: 2.2 + (i % 5) * .3 })), []); return <div className="rain" aria-hidden>{drops.map((x, i) => <i key={i} style={{ left: x.l + '%', animationDelay: `-${x.d}s`, animationDuration: x.t + 's' }} />)}</div> }
