import { db, TABLES, type TableName } from './db'
const b64 = async (b: Blob) => { const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s) }
export async function exportAll(settings: any) {
  const data: Record<string, any[]> = {}
  for (const t of [...Object.keys(TABLES), 'history']) data[t] = await db().table(t).toArray()
  data.assets = await Promise.all(data.assets.map(async a => ({ ...a, blob: await b64(a.blob) })))
  return JSON.stringify({ format: 'planner-backup', version: 1, at: new Date().toISOString(), settings, data })
}
export interface Preview { version: number; at: string; counts: [string, number][]; settings: any; data: any }
export function readBackup(text: string): Preview {
  const j = JSON.parse(text); if (j?.format !== 'planner-backup' || typeof j.version !== 'number' || !j.data) throw new Error('badBackup'); if (j.version > 1) throw new Error('newerBackup')
  for (const t of Object.keys(j.data)) if (!Array.isArray(j.data[t]) || (t !== 'history' && !(t in TABLES)) || j.data[t].some((r: any) => typeof r?.id !== 'string')) throw new Error('badBackup')
  return { ...j, counts: Object.entries(j.data).map(([k, v]) => [k, (v as any[]).length] as [string, number]).filter(x => x[1]) }
}
/** Merge keeps whichever copy was edited last. Replace swaps the whole notebook in one transaction. */
export async function restore(p: Preview, mode: 'merge' | 'replace') {
  const d = db(), data = { ...p.data }
  data.assets = (data.assets ?? []).map((a: any) => ({ ...a, blob: new Blob([Uint8Array.from(atob(a.blob), c => c.charCodeAt(0))], { type: a.mime }) }))
  let n = 0
  await d.transaction('rw', d.tables, async () => { for (const t of [...Object.keys(TABLES), 'history'] as (TableName | 'history')[]) { const tb = d.table(t); if (mode === 'replace') await tb.clear()
    for (const r of data[t] ?? []) { const cur = mode === 'merge' ? await tb.get(r.id) : null; if (cur && (cur.updatedAt ?? cur.at ?? 0) >= (r.updatedAt ?? r.at ?? 0)) continue; await tb.put(r); n++ } } })
  return n
}
export const csv = (rows: (string | number | null | undefined)[][]) => '\ufeff' + rows.map(r => r.map(c => { let s = String(c ?? ''); if (/^[=+\-@\t]/.test(s) && isNaN(+s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }).join(',')).join('\r\n')
export function download(name: string, body: string | Blob, mime = 'text/plain') { const u = URL.createObjectURL(body instanceof Blob ? body : new Blob([body], { type: mime })); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000) }
