'use client'
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { commit, db } from '@/lib/db'
import { addDays, nowMin, today } from '@/lib/dates'
import { expand, type Occ } from '@/lib/occur'
import { go, tr, useFmt, useItems, useT, useUI } from './store'
import { startSession } from './focus'
export function nextOcc(items: any[], now = new Date()): Occ | null {
  const d = today(now), m = nowMin(now), os = expand(items, d, d).filter(o => o.item.kind !== 'note' && !o.item.parent && (o.status === 'open' || o.status === 'partial') && (o.item.kind === 'task' || (o.item.start ?? 0) + (o.item.dur ?? 30) > m))
  return os.find(o => o.item.start != null && o.item.start <= m && o.item.start + (o.item.dur ?? 30) > m) ?? os.find(o => o.item.slot === 'priority') ?? os.find(o => o.item.start != null && o.item.start > m) ?? os[0] ?? null
}
export function NowLine() {
  const items = useItems(), t = useT(), f = useFmt(), mode = useUI(u => u.mode), open = useUI(u => u.open), off = useOffline(), smp = useUI(u => u.s.book === 'sample')
  const run = useLiveQuery(() => db().sessions.where('state').anyOf('running', 'paused').first(), []), n = nextOcc(items), left = items.find(i => i.status === 'partial' && i.lastPos)
  if (run) return <button type="button" className="now" onClick={() => go('focus')}>{run.title}: {t(run.state === 'running' ? 'active' : 'pause')}</button>
  if (mode === 'live' && left) return <span className="now"><span dir="auto">{t('leftOff', { n: `${left.title}, ${left.lastPos}` })}</span> <button type="button" onClick={() => startSession({ key: left.id, item: left, date: today(), status: 'partial', virtual: false }, 5)}>{t('restart')}</button> <button type="button" onClick={() => open({ k: 'item', id: left.id })}>{t('later')}</button> <button type="button" onClick={() => commit('edit', [{ t: 'items', put: { ...left, lastPos: undefined } }])}>{t('restNow')}</button></span>
  if (mode === 'live') return <span className="now">{n ? <><span dir="auto">{t('nextAct')}: {n.item.start != null ? f.time(n.item.start) + ' ' : ''}{n.item.title}</span> <button type="button" onClick={() => startSession(n)}>{t('startFocus')}</button> <button type="button" onClick={() => open({ k: 'elastic' })}>{t('elasticT')}</button></> : t('noNext')}</span>
  return <span className="now">{off ? t('offline') : smp ? t('sampleOn') : null}</span>
}
export const useOffline = () => { const [o, set] = useState(false); useEffect(() => { const f = () => set(!navigator.onLine); f(); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }, []); return o }
/** Counts only active planning in Live mode: a second counts when there was input in the last ten seconds. */
export const GUARD = { limit: 180 }
export function Guard() {
  const mode = useUI(u => u.mode), on = useUI(u => u.s.guard), [n, setN] = useState(0), last = useRef(0), t = useT(), items = useItems(), nx = nextOcc(items), setMode = useUI(u => u.setMode), f = useFmt()
  useEffect(() => { const h = () => { last.current = Date.now() }; addEventListener('input', h, true); addEventListener('drop', h, true); return () => { removeEventListener('input', h, true); removeEventListener('drop', h, true) } }, [])
  useEffect(() => { if (mode !== 'live' || !on) { setN(0); return } const i = setInterval(() => { if (Date.now() - last.current < 10000 && !document.hidden && !location.hash.startsWith('#/focus')) setN(x => x + 1) }, 1000); return () => clearInterval(i) }, [mode, on])
  const lim = (globalThis as any).__guardLimit ?? GUARD.limit; if (n < lim) return null
  return <div className="guard" role="dialog" aria-label={t('nextAct')}><p>{t('guard')}</p>{nx ? <><h2 dir="auto">{nx.item.title}</h2>{nx.item.start != null && <p>{f.time(nx.item.start)}</p>}{nx.item.enough && <p dir="auto">{nx.item.enough}</p>}<button type="button" className="btn main" onClick={() => { setN(0); startSession(nx) }}>{t('startFocus')}</button></> : <h2>{t('noNext')}</h2>}<button type="button" className="btn" onClick={() => { setN(0); setMode('plan') }}>{t('reopenPlan')}</button></div>
}
export function Reminders() {
  const items = useItems(), seen = useRef(new Set<string>()), quiet = useUI(u => u.s.quiet)
  useEffect(() => { const run = () => { const m = nowMin(), d = today(), [a, b] = quiet, q = a > b ? m >= a || m < b : m >= a && m < b; if (q) return
    for (const o of [...expand(items, d, d), ...expand(items, addDays(d, 1), addDays(d, 1))]) { const i = o.item; if (i.remind == null || i.start == null || o.status !== 'open') continue; const left = i.start - m + (o.date === d ? 0 : 1440); if (left <= i.remind && left >= 0 && !seen.current.has(o.key + o.date)) { seen.current.add(o.key + o.date); useUI.getState().say(`${i.title} · ${left} ${tr('minutes')}`); if ('Notification' in window && Notification.permission === 'granted') new Notification(i.title) } } }
    run(); const i = setInterval(run, 30000); return () => clearInterval(i) }, [items, quiet]); return null
}
