export interface Theme { name: string; paper: string; ink: string; accent: string; blush: string; silver: string; rule: string; rule2: string; desk: string; tabs: string; serif: 'bodoni' | 'playfair'; stickers?: string }
const t = (name: string, paper: string, ink: string, accent: string, blush: string, silver: string, rule: string, rule2: string, desk: string, tabs: string, serif: Theme['serif'] = 'bodoni'): Theme => ({ name, paper, ink, accent, blush, silver, rule, rule2, desk, tabs, serif })
export const THEMES: Record<string, Theme> = {
  burgundy: t('Burgundy', '#FAF8F4', '#211D20', '#602334', '#E5C3C9', '#B6B7BB', '#E4E1DD', '#A9A6A5', '#D9CBC4', 'burgundy'),
  gloomy: t('Gloomy', '#F6F5F3', '#1E1D1F', '#3B3A3D', '#CFCBCB', '#A9ABB0', '#DFDDDB', '#9B9A9A', '#3A393C', 'black'),
  dustyrose: t('Dusty Rose', '#FCF8F6', '#33262A', '#8E4F5D', '#EBCFD2', '#BDB8BA', '#EADFDD', '#B7A5A6', '#E3CDCB', 'blush'),
  midnight: t('Midnight', '#1C2030', '#ECE9E4', '#C7A9B4', '#4A3F55', '#8D93A6', '#30364A', '#59617A', '#10131F', 'powder'),
  vintage: t('Vintage', '#F7F0E2', '#33291E', '#7A4A2B', '#E3CDA9', '#B5AA98', '#E3D8C3', '#AF9F86', '#C9B594', 'teddy', 'playfair'),
  chrome: t('Liquid Chrome', '#F8F9FA', '#1B1D21', '#4B5460', '#D9DEE5', '#9AA3AF', '#E0E3E7', '#9DA4AD', '#C3C9D1', 'minimal'),
  academic: t('Academic', '#FBF9F3', '#1F2622', '#24483C', '#CFDCCF', '#AEB3AD', '#E1E1D8', '#A0A69D', '#C9CDBF', 'beige', 'playfair'),
  matcha: t('Matcha', '#FAFAF3', '#25291F', '#5C6F45', '#D9E2C6', '#B1B5A8', '#E3E5D9', '#A6AC98', '#CFD6BE', 'pastel'),
  cherry: t('Cherry', '#FFFAF8', '#2A1719', '#9A1F33', '#F4C7CB', '#BDB6B7', '#EDE0DE', '#B9A3A4', '#EBC9CA', 'burgundy'),
  paper: t('Paper', '#FFFFFF', '#222222', '#4A4A4A', '#E8E6E3', '#B9B9B9', '#E8E8E8', '#A8A8A8', '#ECEAE7', 'minimal'),
  seoul: t('Seoul', '#F9FAFB', '#22262D', '#49617D', '#D5E0EA', '#AEB6C0', '#E1E5E9', '#A1AAB4', '#CDD8E2', 'powder'),
  editorial: t('Editorial', '#FCFBF8', '#111111', '#B3261E', '#EFD8D2', '#A8A8A8', '#E2E0DC', '#8A8886', '#E4DFD8', 'black', 'playfair'),
}
export const TABS: Record<string, { name: string; c: string[] }> = {
  burgundy: { name: 'Burgundy', c: ['#602334', '#713545'] }, beige: { name: 'Beige', c: ['#D9C5B4', '#E0CFC0'] }, teddy: { name: 'Teddy', c: ['#A98568', '#B69579'] },
  pastel: { name: 'Pastel', c: ['#EBC6CB', '#F0DFC4', '#CFDDCB', '#C8D8E5', '#D9CDE3'] }, blush: { name: 'Blush', c: ['#E5C3C9', '#EBD0D4'] }, powder: { name: 'Powder blue', c: ['#BDD0DD', '#CADAE4'] },
  minimal: { name: 'Minimal', c: ['#F1F0EE', '#F7F6F4'] }, black: { name: 'Black', c: ['#2B2A2D', '#38373A'] },
}
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
export const lum = (h: string) => { const [r, g, b] = rgb(h).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) }
export const onColor = (bg: string) => contrast(bg, '#FFFFFF') >= contrast(bg, '#211D20') ? '#FFFFFF' : '#211D20'
export const isHex = (s?: string): s is string => !!s && /^#[0-9a-f]{6}$/i.test(s)
export interface Look { theme?: string; tabs?: string; tabColor?: string; paper?: string; accent?: string }
/** Page override wins over notebook; clearing a field falls back to the layer below. */
export function resolve(base: Look, over: Look | undefined, custom: Record<string, Theme>) {
  const m = { ...base }; for (const k of ['theme', 'tabs', 'tabColor', 'paper', 'accent'] as const) if (over?.[k]) m[k] = over[k]
  if (over?.theme && !over.paper) delete m.paper; if (over?.theme && !over.accent) delete m.accent
  const th = { ...(THEMES[m.theme!] ?? custom[m.theme!] ?? THEMES.burgundy) }
  if (isHex(m.paper)) { th.paper = m.paper; if (contrast(th.paper, th.ink) < 7) { const d = lum(th.paper) < .3; th.ink = d ? '#F2EFEA' : '#211D20'; th.rule = d ? '#ffffff22' : '#00000018'; th.rule2 = d ? '#ffffff55' : '#00000055' } }
  if (isHex(m.accent)) th.accent = m.accent
  const tabs = m.tabs === 'custom' && isHex(m.tabColor) ? [m.tabColor] : TABS[(over?.theme && !over.tabs ? th.tabs : m.tabs) || th.tabs]?.c ?? TABS.burgundy.c
  return { th, tabs }
}
export const cssVars = (th: Theme) => ({ '--paper': th.paper, '--ink': th.ink, '--wine': contrast(th.accent, th.paper) >= 4.5 ? th.accent : th.ink, '--accent': th.accent, '--blush': th.blush, '--silver': th.silver, '--rule': th.rule, '--rule2': th.rule2, '--desk': th.desk, '--evmix': lum(th.paper) < .3 ? '48%' : '0%', '--onaccent': onColor(th.accent), '--serif': th.serif === 'playfair' ? 'var(--f-playfair)' : 'var(--f-bodoni)' }) as React.CSSProperties
import type React from 'react'
