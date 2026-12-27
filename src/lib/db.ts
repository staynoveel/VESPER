import Dexie, { type Table } from 'dexie'
import type { ISO } from './dates'

export interface Base { id: string; rev?: number; updatedAt?: number }
export type Status = 'open' | 'done' | 'partial' | 'dropped'
export type Win = 'morning' | 'afternoon' | 'evening'
export interface Rec { freq: 'daily' | 'weekly' | 'monthly' | 'yearly'; interval: number; days?: number[]; until?: ISO }
/** One record per plan entry. Every view is a projection of this table. */
export interface Item extends Base {
  kind: 'task' | 'event' | 'note'; title: string; cal: string; slot: 'day' | 'priority' | 'todo'
  /** precision is about when; dur is about how long. They are deliberately independent. */
  precision: 'exact' | 'window' | 'day' | 'week' | 'range' | 'none'
  date: ISO | null; endDate?: ISO; start?: number; win?: Win; dur?: number
  status: Status; order: number; parent?: string; deadline?: ISO
  locked?: boolean; protect?: 'sleep' | 'meal' | 'rest' | 'school' | 'class'
  rec?: Rec; ex?: ISO[]; occ?: Record<ISO, Status>; series?: string; orig?: ISO
  subject?: string; qty?: number; unit?: string; qtyDone?: number; enough?: string; lastPos?: string
  after?: string[]; note?: string; remind?: number; originKey?: string; importId?: string; link?: string; goal?: string; project?: string
  ref?: { t: string; id: string }; delay?: number; createdAt: number
}
export interface Field extends Base { page: string; slot: string; v: any }
export interface Stroke extends Base { page: string; anchor: string; w: number; h: number; pts: number[][]; tool: 'pen' | 'marker' | 'line' | 'rect' | 'ellipse'; color: string; size: number }
export interface Sticker extends Base { page: string; anchor: string; fx: number; fy: number; w: number; rot: number; op: number; z: number; art?: string; asset?: string; label?: string; locked?: boolean; action?: string; anim?: boolean; group?: string }
export interface Asset extends Base { name: string; mime: string; blob: Blob; at: number }
export interface Session extends Base { item?: string; date: ISO; title: string; activity: string; segs: [number, number | null][]; est?: number; away?: number; state: 'running' | 'paused' | 'done'; attempted?: number; correct?: number; wrong?: number; pages?: number; video?: number; reason?: string; pos?: string; parked?: string[]; enough?: string; target?: number; distract?: number }
export interface Tracker extends Base { name: string; type: 'yesno' | 'count' | 'time' | 'duration' | 'percent' | 'scale' | 'emoji' | 'text' | 'choice'; unit?: string; target?: number; choices?: string[]; order: number; hidden?: boolean; private?: boolean; link?: string }
export interface Obs extends Base { tracker: string; date: ISO; v: any; src?: string }
export interface Cal extends Base { name: string; color: string; hidden?: boolean; private?: boolean; order: number }
export interface Block { id: string; k: string; t?: string; cols?: string[]; bind?: string; n?: number; w?: 1 | 2 | 3; opt?: any }
export interface Page extends Base { title: string; section: string; tpl: string; blocks: Block[]; paper?: string; order: number; locked?: boolean; trashed?: number; bookmark?: boolean }
export interface Rcd extends Base { type: string; d: Record<string, any>; at: number; trashed?: number }
export interface ImportRow { key: string; line: number; raw: string; title: string; date: ISO | null; start?: number; dur?: number; qty?: number; unit?: string; flags: string[] }
export interface PlanImport extends Base { name: string; at: number; raw: string; asset?: string; rows: ImportRow[]; strict: boolean }
export interface Source extends Base { name: string; at: number; pages: { n: number; text: string; low?: boolean }[]; asset?: string; kind: 'text' | 'pdf'; removed?: boolean }
export interface Card extends Base { deck: string; type: 'basic' | 'reverse' | 'cloze' | 'mcq' | 'tf' | 'formula' | 'vocab'; front: string; back: string; pinyin?: string; example?: string; choices?: string[]; steps?: string; fl?: string; bl?: string; src?: string; page?: number; para?: number; span?: string; own?: boolean; hard?: boolean; fsrs?: any; at: number; img?: string }
export interface Review extends Base { card: string; at: number; grade: number; date: ISO }
export interface Moment extends Base { date: ISO; at: number; text: string; mood?: string; photos: string[]; audio?: string; charm?: string; jar?: boolean; tags: string[]; col?: string; openOn?: ISO; kind: 'entry' | 'letter' }
export interface Wheel extends Base { name: string; mode: string; entries: { id: string; label: string; w: number; qty?: string; off?: boolean }[]; next?: string; hist: { at: number; label: string }[] }
export interface Scenario extends Base { name: string; at: number; date: ISO; items: Item[]; note?: string }
export interface Style extends Base { theme?: string; tabs?: string; tabColor?: string; paper?: string; accent?: string; pattern?: string }
export interface Op { t: TableName; id: string; before: any | null; after: any | null }
export interface Batch { id: string; at: number; label: string; src: 'user' | 'import' | 'assistant' | 'log'; ops: Op[]; undone?: number }

export const TABLES = { items: 'id,date,series,parent,importId,originKey,cal', fields: 'id,page', strokes: 'id,page,anchor', stickers: 'id,page', assets: 'id', sessions: 'id,date,item,state', trackers: 'id,order', obs: 'id,tracker,date', cals: 'id,order', pages: 'id,section', records: 'id,type', imports: 'id', sources: 'id', cards: 'id,deck', reviews: 'id,card,date', moments: 'id,date', wheels: 'id', scenarios: 'id,date', styles: 'id' } as const
export type TableName = keyof typeof TABLES

export class PlannerDB extends Dexie {
  items!: Table<Item, string>; fields!: Table<Field, string>; strokes!: Table<Stroke, string>; stickers!: Table<Sticker, string>
  assets!: Table<Asset, string>; sessions!: Table<Session, string>; trackers!: Table<Tracker, string>; obs!: Table<Obs, string>
  cals!: Table<Cal, string>; pages!: Table<Page, string>; records!: Table<Rcd, string>; imports!: Table<PlanImport, string>
  sources!: Table<Source, string>; cards!: Table<Card, string>; reviews!: Table<Review, string>; moments!: Table<Moment, string>
  wheels!: Table<Wheel, string>; scenarios!: Table<Scenario, string>; styles!: Table<Style, string>; history!: Table<Batch, string>
  constructor(name: string) {
    super(name)
    this.version(1).stores({ ...TABLES, history: 'id,at' })
    this.on('populate', tx => { tx.table('cals').bulkAdd([
      { id: 'study', name: 'Study', color: '#602334', order: 0, rev: 1, updatedAt: 0 },
      { id: 'personal', name: 'Personal', color: '#B98A93', order: 1, rev: 1, updatedAt: 0 },
      { id: 'work', name: 'Work', color: '#6E7B8B', order: 2, hidden: true, rev: 1, updatedAt: 0 }]) })
  }
}
let current: PlannerDB | null = null
export const openDB = (name: string) => { current?.close(); return current = new PlannerDB(name) }
export const db = () => { if (!current) throw new Error('Database is not open'); return current }
let seq = 0
export const uid = () => Date.now().toString(36) + (seq++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 8)

export type Change = { t: TableName; put?: any; del?: string }
export class StaleError extends Error { constructor(public ids: string[]) { super('stale') } }
let clock = 0
const tick = () => clock = Math.max(clock + 1, Date.now())
let onError: (e: unknown) => void = () => {}
export const setCommitErrorHandler = (f: typeof onError) => { onError = f }
/**
 * The only write path. Applies every change atomically, stamps a revision, and stores before/after images,
 * which gives batch undo, visible history and a base for later sync.
 * `expect` holds revisions seen in a preview; a mismatch rejects the whole batch.
 */
export async function commit(label: string, changes: Change[], o: { src?: Batch['src']; expect?: Record<string, number | undefined>; merge?: string } = {}): Promise<Batch | null> {
  if (!changes.length) return null
  const d = db()
  try {
    return await d.transaction('rw', d.tables, async () => {
      if (o.expect) {
        const stale: string[] = []
        for (const c of changes) { const id = c.del ?? c.put.id; if (id in o.expect) { const cur = await d.table(c.t).get(id); if (cur?.rev !== o.expect[id]) stale.push(id) } }
        if (stale.length) throw new StaleError(stale)
      }
      const ops: Op[] = [], at = tick()
      for (const c of changes) {
        const id = c.del ?? c.put.id, tb = d.table(c.t), before = (await tb.get(id)) ?? null
        if (c.del) { if (!before) continue; await tb.delete(id); ops.push({ t: c.t, id, before, after: null }) }
        else { const after = { ...c.put, rev: (before?.rev ?? 0) + 1, updatedAt: at }; await tb.put(after); ops.push({ t: c.t, id, before, after }) }
      }
      if (!ops.length) return null
      if (o.merge) { // continuous typing collapses into one undo step
        const last = await d.history.orderBy('at').last()
        if (last && !last.undone && last.label === label && last.ops.length === 1 && ops.length === 1 && last.ops[0].id === ops[0].id && at - last.at < 8000) {
          const b = { ...last, at, ops: [{ ...ops[0], before: last.ops[0].before }] }; await d.history.put(b); return b
        }
      }
      const b: Batch = { id: uid(), at, label, src: o.src ?? 'user', ops }
      await d.history.put(b); return b
    })
  } catch (e) { if (!(e instanceof StaleError)) onError(e); throw e }
}
export const same = (a: any, b: any) => (a?.rev ?? null) === (b?.rev ?? null) && (a?.updatedAt ?? null) === (b?.updatedAt ?? null)
/** Restores a batch. Records edited after it are protected and reported, never overwritten. */
export async function undoBatch(id: string): Promise<{ restored: number; kept: Op[] }> {
  const d = db()
  return d.transaction('rw', d.tables, async () => {
    const b = await d.history.get(id); if (!b || b.undone) return { restored: 0, kept: [] }
    const kept: Op[] = []; let restored = 0
    for (const op of [...b.ops].reverse()) {
      const cur = (await d.table(op.t).get(op.id)) ?? null
      if (!same(cur, op.after)) { kept.push(op); continue }
      if (op.before) await d.table(op.t).put(op.before); else await d.table(op.t).delete(op.id)
      restored++
    }
    await d.history.put({ ...b, undone: tick() }); return { restored, kept }
  })
}
export async function redoBatch(id: string) {
  const d = db()
  return d.transaction('rw', d.tables, async () => {
    const b = await d.history.get(id); if (!b?.undone) return 0
    let n = 0
    for (const op of b.ops) { const cur = (await d.table(op.t).get(op.id)) ?? null; if (!same(cur, op.before)) continue; if (op.after) await d.table(op.t).put(op.after); else await d.table(op.t).delete(op.id); n++ }
    const { undone: _, ...rest } = b; await d.history.put(rest as Batch); return n
  })
}
/** Study sessions ('log') are facts, so plain undo skips over them. */
export async function undoLast() { const b = await db().history.orderBy('at').reverse().filter(x => !x.undone && x.src !== 'log').first(); return b ? { batch: b, ...(await undoBatch(b.id)) } : null }
export async function redoLast() { const all = await db().history.filter(x => !!x.undone).toArray(); const b = all.sort((a, z) => z.undone! - a.undone!)[0]; if (!b) return null
  const newer = await db().history.where('at').above(b.undone!).filter(x => !x.undone && x.src !== 'log').first(); if (newer) return null
  await redoBatch(b.id); return b }

export const newItem = (p: Partial<Item>): Item => ({ id: uid(), kind: 'task', title: '', cal: 'study', slot: 'day', precision: p.date ? 'day' : 'none', date: null, status: 'open', order: Date.now(), createdAt: Date.now(), ...p })
export const saveItem = (it: Item, label = 'edit') => commit(label, [{ t: 'items', put: it }])
export const fieldId = (page: string, slot: string) => `${page}|${slot}`
export const setField = (page: string, slot: string, v: any) => commit('write', [{ t: 'fields', put: { id: fieldId(page, slot), page, slot, v } }], { merge: 'y' })
