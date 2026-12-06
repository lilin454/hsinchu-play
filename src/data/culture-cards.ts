import { T, type Tri } from '../localization'
import type { GameId } from '../stores/useStore'
import { LANDMARKS, TOURISM_SITE, type SourceRef } from './hsinchu-landmarks'

export interface CultureCard {
  id: string
  kind: 'culture' | 'landmark'
  name: Tri
  body: Tri
  trivia: Tri
  sources: SourceRef[]
  /** Facts that still need official confirmation. */
  pending?: Tri
  image?: string
  imageCredit?: SourceRef
  /** Game levels that unlock this card (landmark cards also unlock by exploring on the map). */
  unlockBy: { game: GameId; level: number }[]
  landmarkId?: string
  color: string
}

const WP = (title: string): SourceRef => ({
  label: `維基百科：${title}`,
  url: `https://zh.wikipedia.org/wiki/${encodeURIComponent(title)}`,
})

const cultureCards: CultureCard[] = [
  {
    id: 'jiujiang-wind',
    kind: 'culture',
    color: '#2EA4E0',
    name: T('九降風', 'Jiujiang Wind (Nine-Descending Wind)', '九降風'),
    body: T(
      '九降風是新竹一帶特有的氣候現象：東北季風期間，約在農曆九月下旬霜降前後，從北方吹來特別強烈的季風。',
      'The “Jiujiang wind” is a climate phenomenon of the Hsinchu area: during the north-east monsoon, around late ninth lunar month (Frost’s Descent), a particularly strong wind blows from the north.',
      '九降風は新竹一帯の気象現象。北東モンスーンの時期、旧暦9月下旬（霜降の頃）に北から特に強い風が吹きます。',
    ),
    trivia: T(
      '「九降風」一詞最早見於清康熙三十三年的《臺灣府志》，已有三百多年歷史。新竹平原呈喇叭狀開口，加上與對岸最窄處僅約 150 公里，季風被約束後風速更強，可達每秒約 20 公尺。',
      'The term first appears in the Taiwan Prefecture Gazetteer of 1694 (Kangxi 33), so it is over 300 years old. Hsinchu’s plain opens like a funnel and the strait is only about 150 km wide here, so the monsoon is squeezed and speeds up — up to roughly 20 m/s.',
      '「九降風」という語は1694年（康熙33年）の『臺灣府志』に初めて登場し、300年以上の歴史があります。新竹平野はラッパ状に開き、海峡も最狭部で約150km。季節風が絞られて加速し、風速は秒速約20mに達します。',
    ),
    sources: [WP('九降風')],
    unlockBy: [{ game: 'wind', level: 1 }, { game: 'driving', level: 4 }],
  },
  {
    id: 'rice-noodle',
    kind: 'culture',
    color: '#F5B730',
    name: T('新竹米粉', 'Hsinchu Rice Noodles', '新竹ビーフン'),
    body: T(
      '米粉的製造技術從福建傳入。新竹地區經年強風，獨特的氣候環境非常適合製造米粉，逐漸發展成地方特產。',
      'Rice-noodle making came from Fujian. Hsinchu’s year-round winds suit the craft so well that rice noodles became a local speciality.',
      'ビーフンの製法は福建から伝わりました。一年を通して風が強い新竹の気候は製造にぴったりで、名産になりました。',
    ),
    trivia: T(
      '每年 10 到 12 月東北季風盛吹，降雨少、風勢強，正適合曬米粉，也是米粉品質最好的季節。米粉有「水粉」（較粗）與「炊粉」（較細，先蒸熟再風乾）兩種。',
      'From October to December the north-east monsoon blows hard with little rain — ideal for drying noodles, and the season of the best quality. There are two kinds: “water” noodles (thicker) and “steamed” noodles (thinner, steamed then air-dried).',
      '10〜12月は北東の季節風が強く雨も少ないため、ビーフンを干すのに最適で、品質も最高になる季節です。太めの「水粉」と、蒸してから風乾する細めの「炊粉」があります。',
    ),
    sources: [WP('新竹米粉')],
    unlockBy: [{ game: 'food', level: 1 }],
  },
  {
    id: 'gongwan',
    kind: 'culture',
    color: '#E8A45F',
    name: T('新竹貢丸', 'Hsinchu Meatballs (Gongwan)', '新竹貢丸'),
    body: T(
      '貢丸是以豬肉製成的肉丸，在臺灣以新竹出產的最為知名。',
      'Gongwan are pork meatballs, and the ones made in Hsinchu are the most famous in Taiwan.',
      '貢丸は豚肉で作る肉団子。台湾では新竹産が最も有名です。',
    ),
    trivia: T(
      '「貢丸」其實是俗寫，正字作「摃丸」（臺語 kòng-oân），「摃」有用力敲打的意思。常見吃法是煮成貢丸湯，或搭配米粉湯。',
      '“貢丸” is a popular spelling; the original character is “摃丸” (Taiwanese: kòng-oân), where 摃 means “to pound”. It is often served as meatball soup or with rice-noodle soup.',
      '「貢丸」は俗字で、本来は「摃丸」（台湾語 kòng-oân）。「摃」は強くたたくという意味です。貢丸スープや米粉湯と一緒に食べるのが定番です。',
    ),
    sources: [WP('貢丸')],
    unlockBy: [{ game: 'driving', level: 1 }, { game: 'bounce', level: 1 }],
  },
  {
    id: 'zhuqian-city',
    kind: 'culture',
    color: '#C8553D',
    name: T('竹塹城', 'Zhuqian City', '竹塹城'),
    body: T(
      '竹塹城又稱淡水廳城，創立於雍正元年（1723 年），是當時淡水廳廳治（北臺灣行政中心）所在，位於今日新竹市中心。',
      'Zhuqian City, also called Tamsui Subprefecture City, was founded in 1723 and served as the administrative centre of northern Taiwan, in today’s downtown Hsinchu.',
      '竹塹城（淡水庁城）は1723年に創設され、当時の北部台湾の行政の中心。現在の新竹市中心部にありました。',
    ),
    trivia: T(
      '現存的磚石城池完成於道光九年（1829 年），因此人們有時也用「竹塹城」來代稱新竹市。「塹」的讀音是ㄑㄧㄢˋ。',
      'The surviving brick-and-stone walls date from 1829, which is why “Zhuqian” is sometimes used as a nickname for Hsinchu itself. The character 塹 is pronounced “qiàn”.',
      '現存する煉瓦・石造の城壁は1829年の完成。そのため「竹塹」は新竹市の別称としても使われます。「塹」の読みは qiàn です。',
    ),
    sources: [WP('竹塹城')],
    unlockBy: [{ game: 'bus', level: 3 }],
  },
]

const landmarkUnlocks: Record<string, { game: GameId; level: number }[]> = {
  'yingxi-gate': [{ game: 'driving', level: 5 }],
  'hsinchu-station': [{ game: 'bus', level: 1 }],
  'city-god-temple': [{ game: 'bus', level: 5 }],
  'east-market': [{ game: 'food', level: 5 }],
  'nanliao-harbor': [{ game: 'kite', level: 1 }],
  'coast-17km': [{ game: 'wind', level: 5 }],
  'hsinchu-park': [{ game: 'bounce', level: 5 }],
  'hsinchu-zoo': [{ game: 'bounce', level: 3 }],
  'eighteen-peaks': [{ game: 'kite', level: 5 }],
}

const zoneColor: Record<string, string> = { history: '#C8553D', city: '#7B5EA7', coast: '#19A7B5', nature: '#4C9A52' }

const landmarkCards: CultureCard[] = LANDMARKS.map((l) => ({
  id: l.id,
  kind: 'landmark',
  landmarkId: l.id,
  color: zoneColor[l.zone],
  name: T(l.name, l.name_en, l.name_ja),
  body: T(l.description, l.description_en, l.description_ja),
  trivia: l.cultural_information,
  sources: [l.official_source, TOURISM_SITE],
  pending: l.cultural_information.zh.includes('尚待') || l.official_source.url.includes('openstreetmap')
    ? T('部分內容尚待官方資料確認', 'Some details are still to be confirmed', '一部の内容は公式情報の確認待ち')
    : undefined,
  image: l.image,
  imageCredit: l.imageCredit,
  unlockBy: landmarkUnlocks[l.id] ?? [],
}))

export const CARDS: CultureCard[] = [...cultureCards, ...landmarkCards]
export const cardById = (id: string) => CARDS.find((c) => c.id === id)

export const GAME_UNLOCK_MAP: Record<string, string[]> = (() => {
  const m: Record<string, string[]> = {}
  for (const c of CARDS) for (const u of c.unlockBy) (m[`${u.game}:${u.level}`] ??= []).push(c.id)
  return m
})()
