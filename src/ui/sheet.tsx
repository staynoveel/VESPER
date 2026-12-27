'use client'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { commit, db } from '@/lib/db'
import { monthName, monthStart, startOfWeek, today, ymOf, type ISO } from '@/lib/dates'
import { cssVars, onColor, resolve } from '@/lib/theme'
import { InkLayer, Clock, Rain, StickerLayer, runAction, useAnchors } from './layers'
import { go, redo, undo, useFmt, useT, useUI, type Tool } from './store'
import { IBtn, Links } from './common'
import { NowLine } from './now'
import { addDays } from '@/lib/dates'
export type Shape = 'land' | 'port' | 'phone'
const Ctx = createContext<Shape>('land'); export const useShape = () => useContext(Ctx)
export interface SheetProps { page: string; route: string; title: ReactNode; sub?: ReactNode; date: ISO; tab?: string; links?: ReactNode; prev?: () => void; next?: () => void; children: ReactNode; ink?: boolean; name: string; scroll?: boolean; head?: 'month' }
export function Sheet({ page, route, title, sub, date, tab, links, prev, next, children, ink = true, name, scroll, head }: SheetProps) {
  const s = useUI(u => u.s), t = useT(), f = useFmt(), mode = useUI(u => u.mode), setMode = useUI(u => u.setMode), open = useUI(u => u.open), set = useUI(u => u.set), tool = useUI(u => u.tool), setPage = useUI(u => u.setPage)
  const root = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), content = useRef<HTMLDivElement>(null), [shape, setShape] = useState<Shape>('land'), [whole, setWhole] = useState(false), [vw, setVw] = useState(0), anchors = useAnchors(body, content)
  const over = useLiveQuery(() => db().styles.get(page), [page]), { th, tabs } = resolve(s, over, s.custom)
  useEffect(() => { const el = root.current!; const m = () => { const w = el.clientWidth, h = el.clientHeight; setVw(w); setShape(w < 640 ? 'phone' : h > w ? 'port' : 'land') }; m(); const r = new ResizeObserver(m); r.observe(el); return () => r.disconnect() }, [])
  useEffect(() => { setPage(page) }, [page])
  const eff: Shape = shape === 'phone' && whole ? 'port' : shape, zoom = shape === 'phone' && whole ? vw / 800 : 1
  const ym = ymOf(date, s.calsys), marked = s.marks.some(m => m.r === route)
  const T: [string, string, string][] = [['spaces', '☰', 'spaces'], ['year', f.n(ym.y), 'year/' + date], ...Array.from({ length: 12 }, (_, i) => { const y = { y: ym.y, m: i + 1 }; return ['m' + (i + 1), monthName(y, s.calsys, s.locale, 'short').toLocaleUpperCase(), 'month/' + monthStart(y, s.calsys)] as [string, string, string] }), ['library', t('notes'), 'library']]
  const cur = tab ?? 'm' + ym.m
  return <div ref={root} className={`desk ${s.left ? 'left' : ''}`} style={{ ...cssVars(th) }}>
    <div className={`sheet s-${eff} ${zoom !== 1 ? 'whole' : ''} mode-${mode} tool-${tool} f-${s.font} ${scroll ? 'scrolls' : ''}`} data-page={page} data-shape={eff} style={zoom !== 1 ? { width: 800, height: 1120, transform: `scale(${zoom})`, transformOrigin: 'top left', marginBottom: 1120 * (zoom - 1) } : undefined}
      onClickCapture={e => { if (mode === 'studio' || tool !== 'hand') return; const el = e.target as HTMLElement; if (el.closest('[data-entry],button,input,textarea,a,select')) return; const k = document.elementsFromPoint(e.clientX, e.clientY); void k; for (const st of root.current!.querySelectorAll<HTMLElement>('[data-act]')) { const r = st.getBoundingClientRect(); if (st.dataset.act && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) { e.stopPropagation(); e.preventDefault(); return runAction(st.dataset.act) } } }}>
      <Rail />
      <div className="body" ref={body}>
        <header className={'hd ' + (head ?? '')}><div className="ttl"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{s.clockFx && <Clock />}<div className="nav">
          <Links label={t('open')} value={tab === 'spaces' ? 'spaces' : page.startsWith('day:') && date !== today() ? '' : page.split(':')[0]} items={[['day', t('today')], ['week', t('week')], ['month', t('month')], ['year', t('year')], ['spaces', t('spaces')]]} onPick={k => go(k === 'spaces' ? k : `${k}/${k === 'day' ? today() : date}`)} />
          {links}<div className="arrows">{shape === 'phone' && <IBtn i="sheet" l={whole ? t('close') : t('overview')} on={whole} onClick={() => setWhole(!whole)} />}<IBtn i="mark" l={t('bookmark')} on={marked} onClick={() => set({ marks: marked ? s.marks.filter(m => m.r !== route) : [...s.marks, { r: route, n: name }] })} /><IBtn i="plus" l={t('command')} onClick={() => open({ k: 'command' })} />{prev && <><IBtn i="prev" flip l={t('prev')} onClick={prev} /><IBtn i="next" flip l={t('next')} onClick={next!} /></>}</div></div></header>
        <div className="content" ref={content}><Ctx.Provider value={eff}>{children}</Ctx.Provider></div>
        <StickerLayer page={page} body={body} anchors={anchors} />{ink && <InkLayer page={page} body={body} anchors={anchors} />}
        <footer className="ft"><button type="button" className="own" onClick={() => go('settings')}>{s.owner}</button><NowLine /><Links label={t('layout')} value={mode} items={[['live', t('live')], ['plan', t('plan')], ['studio', t('studio')]]} onPick={m => { setMode(m as any); if (m === 'studio') open({ k: 'stickers' }) }} /></footer>
      </div>
      <nav className="tabs" aria-label={t('tabs')}>{T.map(([k, l, r], i) => { const bg = tabs[i % tabs.length]; return <button type="button" key={k} style={{ background: bg, color: onColor(bg) }} aria-current={k === cur ? 'page' : undefined} aria-label={k === 'spaces' ? t('spaces') : k.startsWith('m') ? monthName({ y: ym.y, m: +k.slice(1) }, s.calsys, s.locale) : l} onClick={() => go(r)}><span>{l}</span></button> })}</nav>
      {s.rainFx && !s.motion && <Rain />}</div></div>
}
const TOOLS: [Tool, string, any][] = [['hand', 'hand', 'hand'], ['pen', 'pen', 'pen'], ['marker', 'marker', 'marker'], ['shape', 'shape', 'shapes'], ['eraser', 'eraser', 'eraser'], ['lasso', 'lasso', 'lasso']]
function Rail() {
  const { tool, setTool, s, set, open, mode, setMode } = useUI(), t = useT(), [pop, setPop] = useState(false), ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!pop) return; const h = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setPop(false) }; document.addEventListener('pointerdown', h); return () => document.removeEventListener('pointerdown', h) }, [pop])
  const cfg = tool === 'marker' ? s.mark : s.pen, put = (x: any) => set(tool === 'marker' ? { mark: { ...s.mark, ...x } } : { pen: { ...s.pen, ...x } }), cols = tool === 'marker' ? ['#E5C3C9', '#F0DFC4', '#CFDDCB', '#C8D8E5', '#D9CDE3', '#DADADA'] : ['#211D20', '#602334', '#9A1F33', '#49617D', '#5C6F45', '#8F9299']
  return <div className="rail" ref={ref} role="toolbar" aria-label={t('pen')} aria-orientation="vertical">{TOOLS.map(([k, i, l]) => <IBtn key={k} i={i} l={t(l)} on={tool === k} onClick={() => { if (tool === k && k !== 'hand') setPop(!pop); else { if (mode === 'studio') setMode('plan'); setTool(k); setPop(k === 'pen' && tool === 'pen') } }} />)}<IBtn i="sticker" l={t('stickers')} on={mode === 'studio'} onClick={() => { setMode('studio'); open({ k: 'stickers' }) }} /><span className="sp" /><IBtn i="undo" l={t('undo')} onClick={undo} /><IBtn i="redo" l={t('redo')} onClick={redo} /><IBtn i="search" l={t('search')} onClick={() => open({ k: 'search' })} /><IBtn i="mic" l={t('command')} onClick={() => open({ k: 'command' })} />
    {pop && ['pen', 'marker', 'shape'].includes(tool) && <div className="pop"><div className="sws">{cols.map(c => <button type="button" key={c} className={'sw' + (cfg.color === c ? ' on' : '')} style={{ background: c }} aria-label={c} onClick={() => put({ color: c })} />)}<input type="color" aria-label={t('accent')} value={cfg.color} onChange={e => put({ color: e.target.value })} /></div><label className="rg"><span>{t('size')}</span><input type="range" min={tool === 'marker' ? 6 : .8} max={tool === 'marker' ? 34 : 9} step=".2" value={cfg.size} onChange={e => put({ size: +e.target.value })} /></label>{tool === 'shape' && <Links label={t('shapes')} value={s.shape} items={[['line', t('line')], ['rect', t('rect')], ['ellipse', t('ellipse')]]} onPick={k => set({ shape: k as any })} />}<label className="tog"><input type="radio" name="att" checked={s.attach === 'page'} onChange={() => set({ attach: 'page' })} /><span>{t('attachPage')}</span></label><label className="tog"><input type="radio" name="att" checked={s.attach === 'item'} onChange={() => set({ attach: 'item' })} /><span>{t('attachItem')}</span></label><label className="tog"><input type="checkbox" checked={s.penOnly} onChange={e => set({ penOnly: e.target.checked })} /><span>{t('penOnly')}</span></label></div>}</div>
}
export const weekOf = (d: ISO, ws: number) => startOfWeek(d, ws)
export { addDays, commit }
