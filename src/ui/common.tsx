'use client'
import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { commit, db, fieldId, setField, uid } from '@/lib/db'
import { useT, useUI } from './store'
import type { Key } from '@/lib/i18n'
const P: Record<string, string> = {
  hand: 'M4 4h5M4 4v5M20 4h-5M20 4v5M4 20h5M4 20v-5M20 20h-5M20 20v-5', pen: 'm4 20 1.2-4.6L16.6 4a2.1 2.1 0 0 1 3 3L8.4 18.6 4 20ZM14.5 6l3.4 3.4', marker: 'm8 15 8.5-10.5 4 3.2L12 18.2 8 15Zm0 0-2 4.6 6-1.4M4 21h9', shape: 'M3 17 17 3l4 4L7 21l-4-4Zm4.5-4.5 2 2M11 9l2 2M14.500 5.500l2 2', eraser: 'm4 14 9-9 6 6-9 9H7l-3-3v-3ZM9 9l6 6M12 20h8', lasso: 'M12 4c5 0 9 2.600 9 6s-4 6-9 6-9-2.600-9-6 4-6 9-6ZM7 15c-2 2-1 5 2 5', sticker: 'M4 4h16v9l-7 7H4V4Zm9 16v-7h7M8 9h.01M14 9h.01M8 13c1 1.300 2.500 1.600 4 1', undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-4', redo: 'm16 5 4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h4', mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM6 11a6 6 0 0 0 12 0M12 17v4', search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM15.500 15.500 21 21', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', plus: 'M12 5v14M5 12h14', prev: 'm14.500 5-7 7 7 7', next: 'm9.500 5 7 7-7 7', dot: 'M12 11.500v1', x: 'm6 6 12 12M18 6 6 18', more: 'M5.500 12h.01M12 12h.01M18.500 12h.01', mark: 'M7 4h10v16l-5-4-5 4V4Z', sheet: 'M5 3h14v18H5V3Zm3 5h8M8 12h8M8 16h5', lock: 'M6 11h12v9H6v-9Zm2.500 0V8a3.500 3.500 0 0 1 7 0v3', play: 'M8 5v14l11-7L8 5Z', spark: 'M12 3c.700 5.500 3 8 9 9-6 1-8.300 3.500-9 9-.700-5.500-3-8-9-9 6-1 8.300-3.500 9-9Z', sound: 'M4 9v6h4l5 4V5L8 9H4Zm12-1c2 2 2 6 0 8', up: 'M12 19V5m-6 6 6-6 6 6', full: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5' }
export const Icon = ({ n, flip }: { n: keyof typeof P | string; flip?: boolean }) => <svg viewBox="0 0 24 24" className={'ico' + (flip ? ' flip' : '')} aria-hidden><path d={P[n]} /></svg>
export function IBtn({ i, l, on, off, onClick, flip, className = '' }: { i: string; l: string; on?: boolean; off?: boolean; onClick: (e: React.MouseEvent) => void; flip?: boolean; className?: string }) { return <button type="button" className={`ib ${on ? 'on' : ''} ${className}`} aria-label={l} title={l} aria-pressed={on === undefined ? undefined : on} disabled={off} onClick={onClick}><Icon n={i} flip={flip} /></button> }
export const Label = ({ children, right }: { children: ReactNode; right?: ReactNode }) => <div className="lab"><span>{children}</span>{right}</div>
export const Links = ({ items, value, onPick, label }: { items: [string, string][]; value?: string; onPick: (k: string) => void; label: string }) => <nav className="links" aria-label={label}>{items.map(([k, l]) => <button type="button" key={k} aria-current={k === value ? 'page' : undefined} onClick={() => onPick(k)}>{l}</button>)}</nav>
export function useField<V = string>(page: string, slot: string, init: V): [V, (v: V) => void] { const r = useLiveQuery(() => db().fields.get(fieldId(page, slot)), [page, slot]); return [(r?.v ?? init) as V, v => { setField(page, slot, v) }] }
/** Autosaving ruled text area. A failed save leaves the draft on screen. */
export function Field({ page, slot, label, lines, className = '', bare, region = true, ph }: { page: string; slot: string; label?: string; lines?: number; className?: string; bare?: boolean; region?: boolean; ph?: string }) {
  const r = useLiveQuery(async () => (await db().fields.get(fieldId(page, slot)))?.v as string ?? '', [page, slot]), [v, setV] = useState<string | null>(null), tm = useRef<any>(0), last = useRef<string | null>(null)
  const flush = () => { clearTimeout(tm.current); if (last.current != null) { const x = last.current; last.current = null; setField(page, slot, x).then(() => { if (last.current == null) setTimeout(() => last.current == null && setV(null), 60) }, () => { last.current = x }) } }
  useEffect(() => { const f = () => flush(); window.addEventListener('pagehide', f); document.addEventListener('visibilitychange', f); return () => { f(); window.removeEventListener('pagehide', f); document.removeEventListener('visibilitychange', f) } }, [page, slot])
  return <textarea className={`fld ${bare ? 'bare' : ''} ${className}`} data-region={region ? `f:${slot}` : undefined} aria-label={label ?? slot} placeholder={ph} dir="auto" rows={lines ?? 1} style={lines ? { minHeight: `calc(var(--ln) * ${lines})` } : undefined} value={v ?? r ?? ''} onChange={e => { setV(e.target.value); last.current = e.target.value; clearTimeout(tm.current); tm.current = setTimeout(flush, 350) }} onBlur={flush} />
}
export interface Li { id: string; t: string; d?: boolean; i?: number }
export function CheckList({ page, slot, n = 5, label }: { page: string; slot: string; n?: number; label: string }) {
  const [xs, set] = useField<Li[]>(page, slot, []), t = useT()
  return <div className="cl" data-region={`f:${slot}`}>{xs.map((x, i) => <div className="ln" key={x.id} style={{ paddingInlineStart: (x.i ?? 0) * 18 }}><button type="button" role="checkbox" aria-checked={!!x.d} aria-label={x.t} className={'mk ' + (x.d ? 'done' : 'open')} onClick={() => set(xs.map(y => y.id === x.id ? { ...y, d: !y.d } : y))} />
    <Inline value={x.t} label={label} onSave={v => set(v ? xs.map(y => y.id === x.id ? { ...y, t: v } : y) : xs.filter(y => y.id !== x.id))} onTab={d => set(xs.map((y, j) => j === i ? { ...y, i: Math.max(0, Math.min(3, (y.i ?? 0) + d)) } : y))} /></div>)}
    <div className="ln"><span className="mk ghost" /><Inline value="" label={`${label}: ${t('add')}`} clear onSave={v => v && set([...xs, { id: uid(), t: v }])} /></div>{Array.from({ length: Math.max(0, n - xs.length - 1) }, (_, i) => <div className="ln" key={i} />)}</div>
}
export function Inline({ value, onSave, label, clear, ph, auto, onTab, type = 'text' }: { value: string; onSave: (v: string) => void; label: string; clear?: boolean; ph?: string; auto?: boolean; onTab?: (d: number) => void; type?: string }) {
  const [v, set] = useState(value), prev = useRef(value); useEffect(() => { if (value !== prev.current) { prev.current = value; set(value) } }, [value])
  const save = () => { if (v !== value) onSave(v.trim()); if (clear) set('') }
  return <input className="inl" type={type} dir="auto" aria-label={label} placeholder={ph} autoFocus={auto} value={v} onChange={e => set(e.target.value)} onBlur={save} onKeyDown={e => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); save(); if (!clear) e.currentTarget.blur() } if (e.key === 'Escape') { set(value); e.stopPropagation() } if (e.key === 'Tab' && onTab && v) { e.preventDefault(); onTab(e.shiftKey ? -1 : 1) } }} />
}
/** Side sheet over the page. The page underneath never unmounts or scrolls, so its exact position is kept. */
export function Drawer({ title, children, wide, foot, onClose }: { title: string; children: ReactNode; wide?: boolean; foot?: ReactNode; onClose?: () => void }) {
  const open = useUI(u => u.open), t = useT(), ref = useRef<HTMLDivElement>(null), close = onClose ?? (() => open(null))
  useEffect(() => { const was = document.activeElement as HTMLElement | null; const f = ref.current?.querySelector<HTMLElement>('[autofocus],[data-auto],.dbody input,.dbody textarea,.dbody button'); (f ?? ref.current)?.focus({ preventScroll: true }); return () => was?.focus?.({ preventScroll: true }) }, [])
  return <div className="scrim" onPointerDown={e => e.target === e.currentTarget && close()}><div className={'drawer' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close() } if (e.key === 'Tab') { const q = [...ref.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,a[href]')].filter(x => x.offsetParent); if (!q.length) return; const a = q[0], z = q[q.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } } }}>
    <header><h2>{title}</h2><IBtn i="x" l={t('close')} onClick={close} /></header><div className="dbody">{children}</div>{foot && <footer>{foot}</footer>}</div></div>
}
export const Row = ({ l, children, wide }: { l: string; children: ReactNode; wide?: boolean }) => <label className={'row' + (wide ? ' wide' : '')}><span>{l}</span>{children}</label>
export const Toggle = ({ l, v, on }: { l: string; v: boolean; on: (v: boolean) => void }) => <label className="tog"><input type="checkbox" checked={v} onChange={e => on(e.target.checked)} /><span>{l}</span></label>
export function Select({ v, on, o, label }: { v: string; on: (v: string) => void; o: [string, string][]; label: string }) { return <select value={v} onChange={e => on(e.target.value)} aria-label={label}>{o.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select> }
export function useAsset(id?: string) { const [u, set] = useState<string>(); useEffect(() => { let url: string | undefined, dead = false; if (!id) { set(undefined); return } db().assets.get(id).then(a => { if (a && !dead) set(url = URL.createObjectURL(a.blob)) }); return () => { dead = true; if (url) URL.revokeObjectURL(url) } }, [id]); return u }
export const Img = ({ id, alt = '', style }: { id?: string; alt?: string; style?: CSSProperties }) => { const u = useAsset(id); return u ? <img src={u} alt={alt} style={style} draggable={false} /> : null }
/** Images are re-encoded, which also removes embedded location and camera metadata. */
export async function addImage(f: Blob & { name?: string }, max = 1600) {
  const bmp = await createImageBitmap(f), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = bmp.width * k; c.height = bmp.height * k; c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const png = f.type === 'image/png' || f.type === 'image/webp', blob = await new Promise<Blob>((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('image')), png ? 'image/png' : 'image/jpeg', .86)), id = uid()
  await commit('add', [{ t: 'assets', put: { id, name: f.name ?? 'image', mime: blob.type, blob, at: Date.now() } }], { src: 'log' }); return id
}
export function FileBtn({ l, accept, on, multiple }: { l: string; accept: string; on: (f: File[]) => void; multiple?: boolean }) { return <label className="btn file">{l}<input type="file" accept={accept} multiple={multiple} onChange={e => { const f = [...e.target.files ?? []]; e.target.value = ''; if (f.length) on(f) }} /></label> }
export const useK = () => useT() as (k: Key, v?: any) => string
export function useMic(onText: (s: string) => void) {
  const [on, set] = useState(false), rec = useRef<any>(null), t = useT()
  const toggle = () => { const { say, s } = useUI.getState(); if (on) { rec.current?.stop(); return }
    const R = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition; if (!R) return say(t('micNo'))
    const r = rec.current = new R(); r.lang = s.speech; r.interimResults = false; r.onresult = (e: any) => onText([...e.results].map((x: any) => x[0].transcript).join(' ')); r.onerror = () => { say(t('micNo')); set(false) }; r.onend = () => set(false)
    try { r.start(); set(true); say(t('micCloud')) } catch { say(t('micNo')) } }
  useEffect(() => () => rec.current?.abort?.(), []); return { on, toggle }
}
