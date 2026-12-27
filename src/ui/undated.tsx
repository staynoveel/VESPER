'use client'
import { today } from '@/lib/dates'
import { useT, WEEKS, DAYS, go } from './store'
import { CheckList, Field, Label } from './common'
import { TablePart } from './blocks'
import { Sheet } from './sheet'
/** Reusable copy of a dated layout. It is bound to its own fields only, so it can never create calendar entries. */
export function UndatedPage({ lay }: { lay: string }) {
  const t = useT(), page = 'undated:' + lay, wk = (WEEKS as readonly string[]).includes(lay), F = (s: string, l: string, n = 4) => <div key={s}><Label>{l}</Label><Field page={page} slot={s} label={l} lines={n} /></div>, D = Array.from({ length: 7 }, (_, i) => F('d' + i, '____', lay === 'vertical' ? 7 : 4)), H = Array.from({ length: lay === 'schedule' ? 17 : 0 }, (_, i) => i)
  const L3 = <><Label>{t('priorities')}</Label><CheckList page={page} slot="p" label={t('priorities')} n={3} /><Label>{t('todo')}</Label><CheckList page={page} slot="t" label={t('todo')} n={7} /></>
  const body = !wk ? lay === 'journal' ? <Field page={page} slot="j" label={t('journal')} className="pp grid full" bare /> : <div className="gr3"><div>{lay === 'focus' ? (['morning', 'afternoon', 'evening'] as const).map(k => F(k, t(k), 6)) : F('s', t('schedule'), 18)}</div><div>{lay !== 'classic' && F('f', t(lay === 'focus' ? 'todayFocus' : 'today'), 2)}{L3}</div><div>{lay === 'selflove' ? [F('g', t('gratitude'), 3), F('m', t('meals'), 4), F('c', t('selfcare'), 3)] : lay === 'focus' ? F('tm', t('tomorrow'), 4) : null}{F('n', t('notes'), 7)}</div></div>
    : lay === 'schedule' ? <><TablePart page={page} slot="g" cols={['1', '2', '3', '4', '5', '6', '7']} n={H.length} /><div className="gr2"><div>{L3}</div>{F('n', t('notes'), 8)}</div></> : lay === 'block' ? <TablePart page={page} slot="b" cols={[t('day'), t('morning'), t('afternoon'), t('evening')]} n={7} /> : <div className={lay === 'vertical' ? 'gr3' : 'gr2'}>{lay === 'horizontal' ? <><div>{D}</div><div>{L3}{F('n', t('notes'), 9)}</div></> : <>{D}<div>{L3}</div>{lay === 'overview' && F('c', t('checkin'), 6)}{lay === 'overview' && F('r', t('reflection'), 6)}{F('n', t('notes'), 7)}</>}</div>
  return <Sheet page={page} route={'undated/' + lay} name={`${t('undated')}: ${t(lay as any)}`} title={t(lay as any)} sub={t('undated')} date={today()} tab="library" scroll={lay !== 'journal'} links={<div className="links"><button type="button" onClick={() => go('library')}>{t('library')}</button></div>}><span hidden>{DAYS.length}</span>{body}</Sheet>
}
