import { createEmptyCard, fsrs, Rating, type Card as F, type Grade } from 'ts-fsrs'
import { uid, type Card, type Source } from './db'
import { norm } from './parse'
const S = fsrs({ enable_fuzz: false })
const revive = (f: any): F => ({ ...f, due: new Date(f.due), last_review: f.last_review ? new Date(f.last_review) : undefined })
export const grade = (c: Card, g: 1 | 2 | 3 | 4, now = new Date()): Card => { const r = S.next(c.fsrs ? revive(c.fsrs) : createEmptyCard(new Date(c.at)), now, g as Grade); return { ...c, fsrs: { ...r.card, due: r.card.due.getTime(), last_review: now.getTime() } } }
export const nextDue = (c: Card, now = new Date()) => ([Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]).map(g => S.next(c.fsrs ? revive(c.fsrs) : createEmptyCard(new Date(c.at)), now, g).card.due.getTime())
export const isDue = (c: Card, now = Date.now()) => !c.fsrs || c.fsrs.due <= now
const flat = (s: string) => norm(s).toLowerCase().replace(/[\s.,،؛;:!?؟"'«»()]+/g, ' ').trim()
/** A card is grounded only when its answer really appears in the quoted span and the span really appears in the source. */
export function grounded(c: Pick<Card, 'back' | 'span' | 'page' | 'para'>, src?: Source | null): boolean {
  if (!src || !c.span) return false
  const pg = src.pages.find(p => p.n === c.page) ?? src.pages[0]; return !!pg && flat(pg.text).includes(flat(c.span)) && !!flat(c.back) && flat(c.span).includes(flat(c.back))
}
const DEF: [RegExp, (m: RegExpMatchArray) => [string, string]][] = [
  [/^(?:Q|س|سؤال|سوال)\s*[:：]\s*(.+?)\s*(?:A|ج|جواب|پاسخ)\s*[:：]\s*(.+)$/is, m => [m[1], m[2]]],
  [/^([^:：.]{2,60})\s*[:：]\s+(.{4,})$/s, m => [m[1], m[2]]],
  [/^(?:(?:the|an?) )?(.{2,70}?) (?:is defined as|is called|refers to|means|is|are) ((?:the|an?|when|any|one|to|all) .{6,})$/is, m => [m[1], m[2]]],
  [/^(?:به )(.{6,}?)،? (.{2,40}?) (?:می ?گویند|می‌گویند|گفته می ?شود|گفته می‌شود)$/s, m => [m[2], m[1]]],
  [/^(.{2,40}?) (?:عبارت است از|یعنی) (.{5,})$/s, m => [m[1], m[2]]],
  [/^(.{2,30}?)(?:是指|是)(.{4,})$/s, m => [m[1], m[2]]]]
/** Rule-based extraction from the learner's own text. It never writes facts that are not in the source. */
export function draftCards(src: Source, o: { from?: number; to?: number; deck: string; max?: number; fl?: string; bl?: string; cloze?: boolean; existing?: Card[] }): { cards: Card[]; low: number[]; asked: number } {
  const cards: Card[] = [], low: number[] = [], have = new Set((o.existing ?? []).map(c => flat(c.front))), max = o.max ?? 20
  for (const p of src.pages) {
    if (p.n < (o.from ?? 1) || p.n > (o.to || 1e9)) continue
    if (p.text.replace(/\s/g, '').length < 12) { low.push(p.n); continue }
    p.text.split(/\n\s*\n|\n(?=[-•\d])/).forEach((para, pi) => {
      for (const sn of para.replace(/\n/g, ' ').split(/(?<=[.!?؟。])\s*(?=\S)/).map(x => x.trim()).filter(x => x.length > 8)) {
        const body = sn.replace(/[.。]$/, '').replace(/^[-•*]\s*/, '')
        let hit = false
        for (const [r, f] of DEF) { const m = body.match(r); if (!m) continue; const [q, a] = f(m).map(x => x.trim()); if (have.has(flat(q))) { hit = true; break } have.add(flat(q)); hit = true
          cards.push({ id: uid(), deck: o.deck, type: 'basic', front: q, back: a, span: sn, src: src.id, page: p.n, para: pi + 1, at: Date.now(), fl: o.fl, bl: o.bl }); break }
        if (!hit && o.cloze !== false) { const n = body.match(/(\d[\d.,/]*\s*(?:%|[A-Za-z]{1,4}\b)?)/) ?? body.match(/["«“](.{2,40}?)["»”]/); if (n && body.length < 220) { const f = body.replace(n[1], '[…]'); if (!have.has(flat(f))) { have.add(flat(f)); cards.push({ id: uid(), deck: o.deck, type: 'cloze', front: f, back: n[1].trim(), span: sn, src: src.id, page: p.n, para: pi + 1, at: Date.now(), fl: o.fl, bl: o.bl }) } } }
      }
    })
  }
  return { cards: cards.slice(0, max), low, asked: max }
}
const esc = (s: string) => s.replace(/\t/g, ' ').replace(/\n/g, '<br>')
/** Plain Anki text import: front, back, tags. Scheduling and media are not carried over. */
export const toAnki = (cs: Card[]) => ['#separator:tab', '#html:true', '#tags column:3', ...cs.map(c => `${esc(c.front)}\t${esc([c.back, c.pinyin, c.example].filter(Boolean).join('\n'))}\t${c.deck.replace(/\s/g, '_')}`)].join('\n')
export const fromAnki = (t: string, deck: string): Card[] => t.split(/\r?\n/).filter(l => l && !l.startsWith('#')).map(l => l.split('\t')).filter(x => x[0] && x[1]).map(x => ({ id: uid(), deck, type: 'basic', front: x[0].replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ''), back: x[1].replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ''), own: true, at: Date.now() }))
