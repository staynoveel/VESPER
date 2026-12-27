import type { Locale } from './dates'
import type { Item, Tracker } from './db'
import { contrast, type Theme } from './theme'
type R = [string, string, string, string, string, string]
const at = (r: R, l: Locale) => r[['en', 'fa', 'ar', 'zh', 'ja', 'ru'].indexOf(l)] ?? r[0]
/** Starting points only. Every field stays editable before saving; private ones start private. */
const TR: [R, Tracker['type'], Partial<Tracker>?][] = [
  [['Mood', 'حال', 'المزاج', '心情', '気分', 'Настроение'], 'emoji'], [['Sleep', 'خواب', 'النوم', '睡眠', '睡眠', 'Сон'], 'duration'], [['Water', 'آب', 'الماء', '喝水', '水', 'Вода'], 'count'], [['Energy', 'انرژی', 'الطاقة', '精力', '元気', 'Энергия'], 'scale'],
  [['Focus', 'تمرکز', 'التركيز', '专注', '集中', 'Фокус'], 'scale'], [['Study time', 'زمان مطالعه', 'وقت الدراسة', '学习时间', '勉強時間', 'Время учёбы'], 'duration'], [['Tests', 'تست', 'اختبارات', '练习题', '問題数', 'Тесты'], 'count'], [['Reading', 'مطالعهٔ آزاد', 'القراءة', '阅读', '読書', 'Чтение'], 'yesno'],
  [['Screen time', 'زمان صفحه', 'وقت الشاشة', '屏幕时间', '画面時間', 'Экранное время'], 'duration'], [['Movement', 'تحرک', 'الحركة', '运动', '運動', 'Движение'], 'yesno'], [['Skin care', 'مراقبت پوست', 'العناية بالبشرة', '护肤', 'スキンケア', 'Уход за кожей'], 'yesno'], [['Hair care', 'مراقبت مو', 'العناية بالشعر', '护发', 'ヘアケア', 'Уход за волосами'], 'yesno'],
  [['Language practice', 'تمرین زبان', 'تدريب اللغة', '语言练习', '語学', 'Язык'], 'duration'], [['Spending', 'خرج', 'الإنفاق', '支出', '支出', 'Траты'], 'count', { private: true }], [['Savings', 'پس‌انداز', 'الادخار', '储蓄', '貯金', 'Накопления'], 'count', { private: true }], [['Meditation', 'مدیتیشن', 'التأمل', '冥想', '瞑想', 'Медитация'], 'duration'],
  [['Social media', 'شبکهٔ اجتماعی', 'وسائل التواصل', '社交媒体', 'SNS', 'Соцсети'], 'duration'], [['Period', 'پریود', 'الدورة', '经期', '生理', 'Цикл'], 'yesno', { private: true, hidden: true }], [['Stress', 'استرس', 'التوتر', '压力', 'ストレス', 'Стресс'], 'scale', { private: true }]]
export const trackerPresets = (l: Locale) => TR.map(([n, type, x]) => ({ name: at(n, l), type, ...x }))

type Slot = [R, number, Item['protect']?, Item['win']?]
const S: Record<string, R> = {
  water: ['Water and light', 'آب و نور', 'ماء وضوء', '喝水和见光', '水と光', 'Вода и свет'], bed: ['Make the bed', 'مرتب کردن تخت', 'ترتيب السرير', '整理床铺', 'ベッドを整える', 'Заправить кровать'], one: ['Pick one main task', 'انتخاب یک کار اصلی', 'اختيار مهمة رئيسية', '选一件要事', '大事な一つを選ぶ', 'Выбрать главное дело'], bag: ['Pack for tomorrow', 'آماده کردن وسایل فردا', 'تجهيز أغراض الغد', '准备明天的东西', '明日の準備', 'Собрать вещи на завтра'], skin: ['Skin care', 'مراقبت پوست', 'العناية بالبشرة', '护肤', 'スキンケア', 'Уход за кожей'], down: ['Screens away', 'کنار گذاشتن صفحه‌ها', 'إبعاد الشاشات', '放下屏幕', '画面を離れる', 'Убрать экраны'],
  form: ['Formula sheet once', 'یک بار مرور فرمول‌ها', 'مراجعة القوانين مرة', '过一遍公式', '公式を一度見直す', 'Один просмотр формул'], err: ['Error notebook', 'دفتر خطا', 'دفتر الأخطاء', '错题本', '間違いノート', 'Тетрадь ошибок'], rest: ['Rest', 'استراحت', 'راحة', '休息', '休憩', 'Отдых'], small: ['Smallest useful step', 'کوچک‌ترین قدم مفید', 'أصغر خطوة مفيدة', '最小的有用一步', '小さな一歩', 'Самый маленький шаг'], walk: ['Short walk', 'پیاده‌روی کوتاه', 'مشي قصير', '散步', '散歩', 'Короткая прогулка'],
  miss: ['One missed block', 'یک بخش عقب‌مانده', 'جزء فائت واحد', '补一项', '遅れを一つ', 'Один пропуск'], sort: ['Sort what is overdue', 'مرتب کردن عقب‌افتاده‌ها', 'فرز المتأخر', '整理逾期事项', '遅れを整理', 'Разобрать просроченное'], deep: ['Deep work', 'کار عمیق', 'عمل عميق', '深度学习', '集中作業', 'Глубокая работа'], rev: ['Review', 'مرور', 'مراجعة', '复习', '復習', 'Повторение'], hob: ['Something you enjoy', 'یک کار دوست‌داشتنی', 'شيء تحبه', '喜欢的事', '好きなこと', 'Что-то приятное'], room: ['Room reset', 'مرتب کردن اتاق', 'ترتيب الغرفة', '整理房间', '部屋を整える', 'Порядок в комнате'] }
const DP: Record<string, [R, Slot[]]> = {
  morning: [['Morning routine', 'روتین صبح', 'روتين الصباح', '晨间流程', '朝の流れ', 'Утро'], [[S.water, 5, , 'morning'], [S.bed, 5, , 'morning'], [S.one, 5, , 'morning']]],
  evening: [['Evening routine', 'روتین شب', 'روتين المساء', '晚间流程', '夜の流れ', 'Вечер'], [[S.bag, 10, , 'evening'], [S.skin, 10, , 'evening'], [S.down, 5, , 'evening']]],
  exam: [['Exam day', 'روز امتحان', 'يوم الامتحان', '考试日', '試験日', 'День экзамена'], [[S.form, 20, , 'morning'], [S.err, 20, , 'morning'], [S.rest, 60, 'rest', 'afternoon']]],
  low: [['Low-energy day', 'روز کم‌انرژی', 'يوم منخفض الطاقة', '低能量日', '低エネルギーの日', 'День без сил'], [[S.small, 10], [S.walk, 15], [S.rest, 45, 'rest']]],
  catchup: [['Catch-up day', 'روز جبرانی', 'يوم التعويض', '补进度日', '取り戻す日', 'День навёрстывания'], [[S.sort, 10], [S.miss, 45], [S.rest, 20, 'rest'], [S.miss, 45]]],
  ideal: [['Ideal day', 'روز ایده‌آل', 'اليوم المثالي', '理想的一天', '理想の日', 'Идеальный день'], [[S.deep, 50, , 'morning'], [S.rest, 15, 'rest', 'morning'], [S.rev, 30, , 'afternoon'], [S.hob, 40, , 'evening']]],
  weekend: [['Weekend', 'آخر هفته', 'عطلة الأسبوع', '周末', '週末', 'Выходной'], [[S.room, 20, , 'morning'], [S.hob, 60, , 'afternoon'], [S.one, 5, , 'evening']]] }
export const dayPresets = (l: Locale) => Object.entries(DP).map(([k, [n, xs]]) => ({ k, name: at(n, l), rows: xs.map(([r, dur, protect, win]) => ({ title: at(r, l), dur, protect, win })) }))

const WORDS: [RegExp, string, string?][] = [
  [/forest|green|matcha|جنگل|سبز|ماچا|森|绿|лес|зел|أخضر|غابة/i, '#3F5F45'], [/ocean|sea|blue|sky|دریا|آبی|آسمان|海|蓝|青|мор|син|бحر|أزرق/i, '#2F5878'], [/cherry|red|گیلاس|قرمز|آلبالو|红|赤|вишн|красн|أحمر|كرز/i, '#96203A'], [/rose|pink|blush|رز|صورتی|粉|ピンク|роз|وردي/i, '#A04C67'], [/lavender|purple|violet|بنفش|یاس|紫|лаванд|фиолет|بنفسجي/i, '#66508A'],
  [/coffee|brown|autumn|teddy|قهوه|پاییز|咖啡|秋|茶|коф|осен|бурый|коричн|بني|خريف/i, '#75492D'], [/gold|sun|honey|طلا|خورشید|عسل|金|солн|мёд|ذهب|شمس/i, '#86601A'], [/fog|rain|grey|gray|gloomy|silver|chrome|مه|باران|خاکستری|نقره|雾|雨|灰|银|туман|дожд|сер|ضباب|مطر|رمادي/i, '#4C535C'], [/wine|burgundy|زرشکی|شراب|酒红|бордо|عنابي/i, '#602334']]
const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')
/** Turns a description into colours by matching known words. Returns null when nothing is recognised, so nothing is guessed. */
export function themeFromWords(s: string): Theme | null {
  const hex = s.match(/#[0-9a-f]{6}\b/i)?.[0], hits = WORDS.map(w => ({ c: w[1], i: s.search(w[0]) })).filter(x => x.i >= 0).sort((a, b) => a.i - b.i), dark = /dark|night|midnight|تاریک|شب|تیره|夜|暗|тёмн|темн|ноч|ليل|داكن/i.test(s)
  if (!hex && !hits.length && !dark) return null
  let ac = hex ?? hits[0]?.c ?? '#8D7FA6'; const second = hits[1]?.c ?? ac, paper = dark ? mix(second, '#14151b', .86) : mix(second, '#ffffff', .955)
  for (let i = 0; i < 14 && contrast(ac, paper) < 4.8; i++) ac = mix(ac, dark ? '#ffffff' : '#151214', .14)
  const ink = dark ? '#ECE9E4' : mix(ac, '#1b191b', .85)
  return { name: s.trim().slice(0, 18), paper, ink, accent: ac, blush: mix(second, paper, .72), silver: '#A9ABB0', rule: mix(paper, ink, .13), rule2: mix(paper, ink, .42), desk: dark ? mix(paper, '#000000', .45) : mix(second, '#ffffff', .7), tabs: 'minimal', serif: /vintage|old|academic|قدیمی|کلاسیک|复古|винтаж/i.test(s) ? 'playfair' : 'bodoni' }
}
