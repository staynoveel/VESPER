/** Text layer only. Pages without one are reported so the learner can type or correct them. */
export async function pdfPages(data: ArrayBuffer, on?: (n: number, of: number) => boolean | void) {
  const lib = await import('pdfjs-dist'); lib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
  const doc = await lib.getDocument({ data, isEvalSupported: false } as any).promise, out: { n: number; text: string; low?: boolean }[] = []
  for (let n = 1; n <= doc.numPages; n++) { const c = await (await doc.getPage(n)).getTextContent(); let y: number | null = null, s = ''; for (const it of c.items as any[]) { if (it.str == null) continue; const ny = it.transform[5]; if (y != null && Math.abs(ny - y) > 3) s += Math.abs(ny - y) > (it.height || 10) * 1.9 ? '\n\n' : '\n'; s += it.str; if (it.hasEOL) { s += '\n'; y = null } else y = ny } s = s.replace(/\n{3,}/g, '\n\n').trim(); out.push({ n, text: s, low: s.replace(/\s/g, '').length < 12 }); if (on?.(n, doc.numPages) === false) break }
  return out
}
