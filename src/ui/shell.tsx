'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { openDB } from '@/lib/db'
import { addDays, monthEnd, today, ymOf } from '@/lib/dates'
import { isRTL } from '@/lib/i18n'
import { cssVars, resolve } from '@/lib/theme'
import { seedSample } from '@/lib/sample'
import { coll, L } from '@/lib/collections'
import { go, redo, undo, useT, useUI } from './store'
import { Sheet } from './sheet'
import { DayPage, MonthPage, WeekPage, YearPage } from './pages'
import { CustomPage } from './blocks'
import { CollTable, RecordDrawer } from './collections'
import { TrackerDrawer, TrackerPage } from './trackers'
import { Memories, MomentDrawer } from './memories'
import { FinishDrawer, FocusRoom, LogDrawer } from './focus'
import { ChangeSheet, CommandDrawer, ElasticDrawer, HistoryDrawer, ImportDrawer, PlansDrawer } from './command'
import { CardMaker, CardsPage, StudyHome } from './study'
import { WheelPage } from './wheel'
import { Reports, ResetPage, Simulator } from './reports'
import { Library, LookDrawer, SearchDrawer, SettingsPage, SpacesIndex, StickersDrawer } from './spaces'
import { DayList, ItemDrawer } from './entry'
import { UndatedPage } from './undated'
import { Guard, Reminders } from './now'
import { Cover } from './art'
import { useAsset } from './common'
const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, noop = () => () => {}
export const useRoute = () => useSyncExternalStore(sub, () => location.hash.replace(/^#\/?/, ''), () => '')
const isD = (s?: string): s is string => !!s && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(+new Date(s))
function View({ r }: { r: string }) {
  const t = useT(), loc = useUI(u => u.s.locale), [k, a, b] = r.split('/'), d = isD(a) ? a : today()
  if (k === 'day') return <DayPage date={d} />
  if (k === 'month') return <MonthPage date={d} sec={b} />
  if (k === 'year') return <YearPage date={d} sec={b} />
  if (k === 'page' && a) return <CustomPage id={a} />
  if (k === 'undated' && a) return <UndatedPage lay={a} />
  const P: Record<string, [string, React.ReactNode, boolean?]> = { spaces: [t('spaces'), <SpacesIndex key="s" />], library: [t('library'), <Library key="l" />], settings: [t('settings'), <SettingsPage key="e" />], memories: [t('memories'), <Memories key="m" tab={a} />], study: [t('study'), <StudyHome key="y" />], cards: [t('decks'), <CardsPage key="c" />], wheel: [t('wheel'), <WheelPage key="w" id={a} />], reports: [t('reports'), <Reports key="r" />], reset: [t('reset2'), <ResetPage key="x" />], simulator: [t('simulator'), <Simulator key="i" />], trackers: [t('trackers'), <TrackerPage key="t" />], ...(k === 'list' && a && coll(a) ? { list: [L(coll(a).name, loc), <CollTable key={a} type={a} />] as [string, React.ReactNode] } : {}) }
  const p = P[k]; if (p) return <Sheet page={k === 'list' ? 'list:' + a : k} route={r} name={p[0]} title={p[0]} date={today()} tab={k === 'library' ? 'library' : 'spaces'} scroll ink={false}>{p[1]}</Sheet>
  return <WeekPage date={d} />
}
const after = (r: string, cs: any) => { const [k, a, b] = r.split('/'), d = isD(a) ? a : today(); return k === 'day' ? 'day/' + addDays(d, 1) : k === 'month' ? `month/${addDays(monthEnd(ymOf(d, cs), cs), 1)}/${b ?? 'calendar'}` : k === 'week' || !k ? 'week/' + addDays(d, 7) : null }
function Panels() {
  const p = useUI(u => u.panel); if (!p) return null
  switch (p.k) { case 'command': return <CommandDrawer text={p.text} />; case 'item': return <ItemDrawer key={p.id} id={p.id} date={p.date} />; case 'change': return <ChangeSheet key={p.p.title + p.p.rows.length} p={p.p} />; case 'import': return <ImportDrawer text={p.text} />; case 'elastic': return <ElasticDrawer late={p.late} keep={p.keep} />; case 'history': return <HistoryDrawer from={p.from} to={p.to} />; case 'plans': return <PlansDrawer />; case 'search': return <SearchDrawer />; case 'stickers': return <StickersDrawer />; case 'look': return <LookDrawer />; case 'cardmaker': return <CardMaker from={p.from} to={p.to} fl={p.fl} bl={p.bl} />; case 'moment': return <MomentDrawer key={p.id ?? 'new'} id={p.id} date={p.date} />; case 'finish': return <FinishDrawer id={p.id} />; case 'day': return <DayList date={p.date} />; case 'log': return <LogDrawer />; case 'record': return <RecordDrawer key={p.id ?? p.type} type={p.type} id={p.id} />; case 'tracker': return <TrackerDrawer key={p.id ?? 'new'} id={p.id} draft={p.draft} /> }
}
export default function Shell() { const on = useSyncExternalStore(noop, () => true, () => false); return on ? <App /> : <div className="boot" /> }
function App() {
  const s = useUI(u => u.s), set = useUI(u => u.set), r = useRoute(), t = useT(), toast = useUI(u => u.toast), [ready, setReady] = useState(false), [upd, setUpd] = useState<ServiceWorker | null>(null), [cov, setCov] = useState(s.coverOpen ? 1 : 0), [wide, setWide] = useState(innerWidth >= 1280), page = useUI(u => u.page)
  useEffect(() => { openDB('planner-' + s.book); (s.book === 'sample' ? seedSample(s.ws) : Promise.resolve()).finally(() => setReady(true)); if (!location.hash) { const last = localStorage.getItem('planner:last'); go(last && last !== 'focus' ? last : 'week/' + today()) } }, [])
  useEffect(() => { document.documentElement.lang = s.locale; document.documentElement.dir = isRTL(s.locale) ? 'rtl' : 'ltr'; document.documentElement.classList.toggle('still', s.motion); document.title = s.appName }, [s.locale, s.motion, s.appName])
  useEffect(() => { if (r) try { localStorage.setItem('planner:last', r) } catch { /* optional */ } }, [r])
  useEffect(() => { if (!r || !ready) return; const id = setTimeout(() => { const n = document.querySelector('.hd h1')?.textContent?.trim(); if (n) set({ recent: [{ r, n }, ...useUI.getState().s.recent.filter(x => x.r !== r)].slice(0, 12) }) }, 900); return () => clearTimeout(id) }, [r, ready, set])
  useEffect(() => { const f = () => setWide(innerWidth >= 1280); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  useEffect(() => { if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return; const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('/sw.js').then(g => { const see = (w: ServiceWorker | null) => { if (w && had) { if (w.state === 'installed') setUpd(w); w.addEventListener('statechange', () => w.state === 'installed' && setUpd(w)) } }; see(g.waiting); g.addEventListener('updatefound', () => see(g.installing)) }).catch(e => console.warn('offline cache unavailable', e)) }, [])
  useEffect(() => { const h = (e: KeyboardEvent) => { const ty = (e.target as HTMLElement).closest('input,textarea,select,[role=dialog]'), m = e.ctrlKey || e.metaKey, u = useUI.getState(); if (m && e.key.toLowerCase() === 'k') { e.preventDefault(); return u.open({ k: 'command' }) } if (m && e.key.toLowerCase() === 'f' && e.shiftKey) { e.preventDefault(); return u.open({ k: 'search' }) } if (ty) return
    if (m && e.key.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo() } if (m && e.key.toLowerCase() === 'y') { e.preventDefault(); return redo() } if (m || e.altKey) return; const d = today(), q = location.hash.split('/')[2], at = isD(q) ? q : d, K: Record<string, () => void> = { t: () => go('week/' + d), d: () => go('day/' + at), w: () => go('week/' + at), m: () => go('month/' + at), y: () => go('year/' + at), '/': () => u.open({ k: 'search' }), p: () => u.setTool('pen'), v: () => u.setTool('hand'), Escape: () => { u.setTool('hand'); u.pick(null) } }; if (K[e.key]) { e.preventDefault(); K[e.key]() } }; addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [])
  const vars = cssVars(resolve(s, undefined, s.custom).th), photo = useAsset(ready ? s.photo : undefined), two = s.two && wide ? after(r, s.calsys) : null
  return <div className="app" style={vars} data-ready={ready || undefined} data-cur={page}>{!ready ? <div className="boot" /> : r.startsWith('focus') ? <FocusRoom /> : two ? <div className="spread"><View key={r} r={r} /><View key={two} r={two} /></div> : <View r={r} />}{ready && <><Panels /><Guard /><Reminders /></>}
    {toast && <div className="toast" role="status"><span dir="auto">{toast.m}</span>{toast.undo && <button type="button" onClick={undo}>{t('undo')}</button>}</div>}
    {upd && <div className="toast up" role="status"><span>{t('update')}</span><button type="button" onClick={() => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); upd.postMessage('skip') }}>{t('reload')}</button></div>}
    {cov > 0 && <button type="button" className={'covero' + (cov === 2 ? ' go' : '')} aria-label={t('open')} onClick={() => { setCov(2); setTimeout(() => setCov(0), s.motion ? 0 : 750) }}><Cover id={s.cover} year={today().slice(0, 4)} owner={s.owner} photo={photo} /></button>}</div>
}
