'use client'
import { create } from 'zustand'
import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, setCommitErrorHandler, undoLast, redoLast, type Change, type Item, type Sticker, type TableName } from '@/lib/db'
import { digits, fmtTime, fullDate, today, type CalSys, type ISO, type Locale, type Numerals } from '@/lib/dates'
import { makeT, type Key } from '@/lib/i18n'
import type { Theme } from '@/lib/theme'

export const WEEKS = ['vertical', 'horizontal', 'schedule', 'overview', 'admin', 'block'] as const
export const DAYS = ['classic', 'selflove', 'focus', 'journal'] as const
export interface Settings {
  owner: string; appName: string; assistant: string; locale: Locale; speech: string; calsys: CalSys; dual: boolean; numerals: Numerals; ws: number; h12: boolean
  theme: string; tabs?: string; tabColor?: string; paper?: string; accent?: string; custom: Record<string, Theme>; font: 'hand' | 'clean'; decor: boolean; motion: boolean; rainFx: boolean; clockFx: boolean; left: boolean; two: boolean
  cover: string; coverOpen: boolean; photo?: string; wk: string; fav: string[]; dy: string; daily: boolean; mo: 'classic' | 'decorated'; currency: string; quiet: [number, number]; guard: boolean; penOnly: boolean; attach: 'page' | 'item'
  pen: { color: string; size: number }; mark: { color: string; size: number }; shape: 'line' | 'rect' | 'ellipse'; favArt: string[]; books: { id: string; name: string }[]; book: string; marks: { r: string; n: string }[]; recent: { r: string; n: string }[]; pass?: string; wheelLow?: boolean; dayStart: number; dayEnd: number
}
export const DEFAULTS: Settings = { owner: 'Elena', appName: 'Planner', assistant: 'Assistant', locale: 'en', speech: 'en-US', calsys: 'gregorian', dual: false, numerals: 'latn', ws: 1, h12: false, theme: 'burgundy', custom: {}, font: 'hand', decor: true, motion: false, rainFx: false, clockFx: false, left: false, two: false, cover: 'wine', coverOpen: false, wk: 'admin', fav: ['admin', 'vertical', 'horizontal', 'schedule'], dy: 'classic', daily: true, mo: 'classic', currency: 'IRT', quiet: [22 * 60, 7 * 60], guard: true, penOnly: false, attach: 'page', pen: { color: '#211D20', size: 2.4 }, mark: { color: '#E5C3C9', size: 16 }, shape: 'line', favArt: [], books: [{ id: 'main', name: 'Planner' }], book: 'main', marks: [], recent: [], dayStart: 7 * 60, dayEnd: 23 * 60 }
const KEY = 'planner:settings'
export const loadSettings = (): Settings => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return DEFAULTS } }
export type Tool = 'hand' | 'pen' | 'marker' | 'shape' | 'eraser' | 'lasso'
export type Mode = 'live' | 'plan' | 'studio'
export interface PropRow { t: TableName; before: any | null; after: any | null; on: boolean; why?: string; warn?: string[]; label: string; extra?: Change[] }
export interface Proposal { title: string; rows: PropRow[]; notes?: string[]; src: 'import' | 'assistant'; after?: string }
export type Panel = null | { k: 'command'; text?: string } | { k: 'item'; id: string; date?: ISO } | { k: 'change'; p: Proposal } | { k: 'import'; text?: string } | { k: 'elastic'; late?: number; keep?: string[] } | { k: 'history'; from?: number; to?: number } | { k: 'plans' } | { k: 'search' } | { k: 'stickers' } | { k: 'look' } | { k: 'cardmaker'; from?: number; to?: number; fl?: string; bl?: string } | { k: 'moment'; date?: ISO; id?: string } | { k: 'finish'; id: string } | { k: 'day'; date: ISO } | { k: 'log' } | { k: 'record'; type: string; id?: string } | { k: 'tracker'; id?: string; draft?: any[] }
interface UI { s: Settings; set: (p: Partial<Settings>) => void; tool: Tool; setTool: (t: Tool) => void; mode: Mode; setMode: (m: Mode) => void; panel: Panel; open: (p: Panel) => void; toast: { m: string; undo?: boolean; k: number } | null; say: (m: string, undo?: boolean) => void; sel: string | null; pick: (id: string | null) => void; page: string; setPage: (p: string) => void; clip: Sticker | null }
export const useUI = create<UI>((set, get) => ({
  s: typeof window === 'undefined' ? DEFAULTS : loadSettings(),
  set: p => { const s = { ...loadSettings(), ...p }; try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { get().say(makeT(s.locale, s.numerals)('saveFail')) } set({ s }) },
  tool: 'hand', setTool: tool => set({ tool, sel: null }), mode: 'plan', setMode: mode => set({ mode, sel: null, tool: 'hand' }), panel: null, open: panel => set({ panel }),
  toast: null, say: (m, undo) => { const k = Date.now(); set({ toast: { m, undo, k } }); setTimeout(() => get().toast?.k === k && set({ toast: null }), 6000) }, sel: null, pick: sel => set({ sel }), page: '', setPage: page => get().page !== page && set({ page }), clip: null,
}))
/* Another open tab changed a preference: take it over instead of overwriting it later. */
if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === KEY) useUI.setState({ s: loadSettings() }) })
setCommitErrorHandler(e => { console.error(e); const { s, say } = useUI.getState(); say(makeT(s.locale, s.numerals)('saveFail')) })
export const S = () => useUI.getState().s
export function useT() { const l = useUI(u => u.s.locale), n = useUI(u => u.s.numerals); return useMemo(() => makeT(l, n), [l, n]) }
export const tr = (k: Key, v?: Record<string, string | number>) => makeT(S().locale, S().numerals)(k, v)
export function useFmt() { const s = useUI(u => u.s); return useMemo(() => ({ n: (x: string | number) => digits(x, s.numerals), time: (m: number) => digits(fmtTime(m, s.h12), s.numerals), date: (d: ISO) => digits(fullDate(d, s.calsys, s.locale), s.numerals), money: (x: number, c = s.currency) => { const v = digits(new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(x), s.numerals); return `${v} ${c === 'IRT' ? (s.locale === 'fa' ? 'تومان' : 'toman') : c === 'IRR' ? (s.locale === 'fa' ? 'ریال' : 'rial') : c}` } }), [s]) }
export const go = (r: string) => { location.hash = '/' + r }
export const useItems = () => useLiveQuery(() => db().items.toArray(), []) ?? EMPTY
const EMPTY: Item[] = []
export const useCals = () => useLiveQuery(() => db().cals.orderBy('order').toArray(), []) ?? []
export async function undo() { const r = await undoLast(); useUI.getState().say(r ? `${tr('undone', { n: labelTr(r.batch.label) })}${r.kept.length ? '. ' + tr('keptLater', { n: r.kept.length }) : ''}` : tr('nothingUndo')) }
export async function redo() { const b = await redoLast(); if (b) useUI.getState().say(`${tr('redo')}: ${labelTr(b.label)}`) }
const LBL: Record<string, Key> = { add: 'add', edit: 'edit', write: 'write', delete: 'del', complete: 'done', reopen: 'reopen', ink: 'pen', sticker: 'stickers', import: 'import', tracker: 'tracker', move: 'moved' }
export const labelTr = (l: string) => LBL[l] ? tr(LBL[l]) : l
export const useToday = () => { const d = useUI(() => today()); return d }
