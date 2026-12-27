import { describe, expect, it } from 'vitest'
import { DICT, makeT } from '@/lib/i18n'
import { COLLS, PLANNING, TPLS, VOCAB } from '@/lib/collections'
import { cssVars, contrast, onColor, resolve, TABS, THEMES } from '@/lib/theme'
describe('translations', () => {
  it('every string has six non-empty forms with the same placeholders', () => { for (const [k, r] of Object.entries(DICT)) { expect(r, k).toHaveLength(6); for (const s of r) { expect(s.trim(), k).not.toBe(''); expect([...s.matchAll(/\{\w\}/g)].map(m => m[0]).sort(), k).toEqual([...r[0].matchAll(/\{\w\}/g)].map(m => m[0]).sort()) } } })
  it('collection and template words are covered', () => { const miss = new Set<string>(); const need = (s?: string) => { if (s && !VOCAB[s]) miss.add(s) }
    for (const c of COLLS) { need(c.name); need(c.group); for (const f of c.fields) { need(f.l); f.o?.forEach(need) } } for (const t of TPLS) { if (t.group !== 'Papers' && t.group !== 'Custom') need(t.group); need(t.name); for (const b of t.blocks) { need(b.t); b.cols?.forEach(need) } }
    for (const x of ['English', '中文', 'Русский', '日本語', 'Film', 'Series', 'Anime', 'K-drama', 'C-drama', 'Bug', 'Feature', 'Release']) miss.delete(x); expect([...miss]).toEqual([]) })
  it('digits follow the numeral setting', () => expect(makeT('fa', 'arabext')('weekN', { n: 12 })).toBe('هفتهٔ ۱۲'))
  it('thirty planning templates', () => { expect(PLANNING).toHaveLength(30); expect(new Set(TPLS.map(t => t.id)).size).toBe(TPLS.length) })
})
describe('themes', () => {
  it('ink and accents are readable on every paper, tab text on every tab', () => { for (const t of Object.values(THEMES)) { expect(contrast(t.ink, t.paper), t.name).toBeGreaterThan(7); expect(contrast((cssVars(t) as any)['--wine'], t.paper), t.name).toBeGreaterThanOrEqual(4.5) } for (const t of Object.values(TABS)) for (const c of t.c) expect(contrast(onColor(c), c), t.name + c).toBeGreaterThanOrEqual(3) })
  it('page override survives a notebook change', () => { expect(resolve({ theme: 'gloomy' }, { theme: 'cherry' }, {}).th.name).toBe('Cherry'); expect(resolve({ theme: 'matcha' }, { theme: 'cherry' }, {}).th.name).toBe('Cherry'); expect(resolve({ theme: 'matcha' }, {}, {}).th.name).toBe('Matcha') })
})

import { dayPresets, themeFromWords, trackerPresets } from '../src/lib/presets'
describe('presets', () => {
  it('exist in all six languages without empty names', () => { for (const l of ['en', 'fa', 'ar', 'zh', 'ja', 'ru'] as const) { expect(trackerPresets(l).every(x => x.name)).toBe(true); expect(dayPresets(l).every(d => d.name && d.rows.every(r => r.title && r.dur > 0))).toBe(true) } })
  it('keeps sensitive trackers private', () => { expect(trackerPresets('en').find(x => x.name === 'Period')).toMatchObject({ private: true, hidden: true }) })
  it('reads theme words with readable contrast and refuses to guess', () => { for (const w of ['dark forest', 'باران', 'cherry', '#ffee00', 'ночь', '海']) { const t = themeFromWords(w)!; expect(contrast(t.ink, t.paper)).toBeGreaterThan(7); expect(contrast(t.accent, t.paper)).toBeGreaterThan(4.5) } expect(themeFromWords('zzz')).toBeNull() })
})
