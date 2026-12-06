import { T, type Tri } from '../localization'

export type LandmarkCategory = 'history' | 'city' | 'leisure' | 'nature' | 'coast'
export type ZoneId = 'history' | 'city' | 'coast' | 'nature'

export interface SourceRef {
  label: string
  url: string
}

export interface Quiz {
  q: Tri
  options: Tri[]
  answer: number
}

export interface Landmark {
  id: string
  name: string
  name_en: string
  name_ja: string
  latitude: number
  longitude: number
  /** Category as listed in the project brief. */
  category: LandmarkCategory
  /** One of the four exploration zones. */
  zone: ZoneId
  description: string
  description_en: string
  description_ja: string
  image?: string
  imageCredit?: SourceRef
  cultural_information: Tri
  official_source: SourceRef
  external_map_url: string
  /** How the coordinate was verified. */
  coordSource: string
  quiz: Quiz
  cardId?: string
}

const osm = (lat: number, lon: number) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`

export const navUrl = (lat: number, lon: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`

const WP = (title: string): SourceRef => ({
  label: `維基百科：${title}`,
  url: `https://zh.wikipedia.org/wiki/${encodeURIComponent(title)}`,
})
const COMMONS_THUMB = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/'

export const TOURISM_SITE: SourceRef = { label: '新竹市觀光旅遊網', url: 'https://tourism.hccg.gov.tw/' }

export const ZONES: { id: ZoneId; ui: string; color: string; badgeId: string }[] = [
  { id: 'history', ui: 'explore.zone.history', color: '#C8553D', badgeId: 'zone-history' },
  { id: 'city', ui: 'explore.zone.city', color: '#7B5EA7', badgeId: 'zone-city' },
  { id: 'coast', ui: 'explore.zone.coast', color: '#19A7B5', badgeId: 'zone-coast' },
  { id: 'nature', ui: 'explore.zone.nature', color: '#4C9A52', badgeId: 'zone-nature' },
]

export const CATEGORY_UI: Record<LandmarkCategory, string> = {
  history: 'explore.cat.history',
  city: 'explore.cat.city',
  leisure: 'explore.cat.leisure',
  nature: 'explore.cat.nature',
  coast: 'explore.cat.coast',
}

export const LANDMARKS: Landmark[] = [
  {
    id: 'yingxi-gate',
    name: '東門城（迎曦門）',
    name_en: 'East Gate (Yingxi Gate)',
    name_ja: '東門（迎曦門）',
    latitude: 24.8042,
    longitude: 120.9704,
    category: 'history',
    zone: 'history',
    description: '迎曦門是竹塹城現今唯一留存的城門，也是國定古蹟，是新竹市最具代表性的歷史地標。',
    description_en: 'Yingxi Gate is the only surviving gate of the old Zhuqian city wall and a nationally designated monument — Hsinchu’s best-known historic landmark.',
    description_ja: '迎曦門は旧竹塹城に唯一残る城門で、国定古跡。新竹を象徴する歴史的ランドマークです。',
    image: `${COMMONS_THUMB}b/bd/%E7%AB%B9%E5%A1%B9%E5%9F%8E%E8%BF%8E%E6%9B%A6%E9%96%80_East_Gate_of_Hsinchu_City.jpg/960px-%E7%AB%B9%E5%A1%B9%E5%9F%8E%E8%BF%8E%E6%9B%A6%E9%96%80_East_Gate_of_Hsinchu_City.jpg`,
    imageCredit: WP('竹塹城迎曦門'),
    cultural_information: T(
      '竹塹城創立於雍正元年（1723 年），現存磚石城池完成於道光九年（1829 年）。城牆多已不存，迎曦門是少數仍矗立的歷史見證。',
      'The Zhuqian city was founded in 1723 (Yongzheng 1); the surviving brick-and-stone walls were completed in 1829 (Daoguang 9). Most of the walls are gone, and Yingxi Gate remains as a rare witness.',
      '竹塹城は1723年（雍正元年）に創設され、現存する煉瓦・石造の城壁は1829年（道光9年）に完成しました。城壁の多くは失われ、迎曦門は数少ない歴史の証人です。',
    ),
    official_source: WP('竹塹城迎曦門'),
    external_map_url: osm(24.8042, 120.9704),
    coordSource: 'OpenStreetMap Nominatim（竹塹城東門（迎曦門））＋維基百科座標，兩者相差 < 50 m',
    quiz: {
      q: T('竹塹城現今唯一留存的城門是哪一座？', 'Which gate is the only surviving gate of the old Zhuqian city?', '旧竹塹城で現存する唯一の城門はどれ？'),
      options: [T('迎曦門', 'Yingxi Gate', '迎曦門'), T('挹爽門', 'Yishuang Gate', '挹爽門'), T('歌薰門', 'Gexun Gate', '歌薰門')],
      answer: 0,
    },
    cardId: 'yingxi-gate',
  },
  {
    id: 'city-god-temple',
    name: '新竹城隍廟',
    name_en: 'Hsinchu City God Temple',
    name_ja: '新竹城隍廟',
    latitude: 24.80445,
    longitude: 120.96607,
    category: 'history',
    zone: 'history',
    description: '新竹都城隍廟位於北區中山路，廟身列為市定古蹟，主神為都城隍爺，一旁為法蓮寺。',
    description_en: 'The Hsinchu Metropolitan City God Temple stands on Zhongshan Road in North District. The temple is a municipally designated monument, dedicated to the Metropolitan City God, with Falian Temple beside it.',
    description_ja: '新竹都城隍廟は北区の中山路にあり、市定古跡。主神は都城隍爺で、隣には法蓮寺があります。',
    image: `${COMMONS_THUMB}5/57/COVID-19%E6%9C%9F%E9%96%93%E7%9A%84%E6%96%B0%E7%AB%B9%E9%83%BD%E5%9F%8E%E9%9A%8D%E5%BB%9F.jpg/960px-COVID-19%E6%9C%9F%E9%96%93%E7%9A%84%E6%96%B0%E7%AB%B9%E9%83%BD%E5%9F%8E%E9%9A%8D%E5%BB%9F.jpg`,
    imageCredit: WP('新竹都城隍廟'),
    cultural_information: T(
      '城隍信仰是庇佑城市的傳統信仰。新竹城隍廟周邊的小吃聚集說法廣為流傳，細節尚待官方資料確認。',
      'City God worship is a traditional belief in which the deity protects a city. The popularity of the snacks around the temple is widely reported; details are still to be confirmed against official sources.',
      '城隍信仰は街を守る伝統的な信仰です。周辺の軽食店が有名という話は広く知られていますが、詳細は公式情報の確認待ちです。',
    ),
    official_source: WP('新竹都城隍廟'),
    external_map_url: osm(24.80445, 120.96607),
    coordSource: 'OpenStreetMap Nominatim（新竹都城隍廟，中山路 75 號）＋維基百科座標，相差 < 20 m',
    quiz: {
      q: T('新竹都城隍廟的主神是誰？', 'Who is the main deity of the Hsinchu Metropolitan City God Temple?', '新竹都城隍廟の主神は？'),
      options: [T('都城隍爺', 'The Metropolitan City God', '都城隍爺'), T('媽祖', 'Mazu', '媽祖'), T('關聖帝君', 'Guan Yu', '関聖帝君')],
      answer: 0,
    },
    cardId: 'city-god-temple',
  },
  {
    id: 'hsinchu-station',
    name: '新竹火車站',
    name_en: 'Hsinchu Railway Station',
    name_ja: '新竹駅',
    latitude: 24.8016,
    longitude: 120.97161,
    category: 'city',
    zone: 'city',
    description: '新竹車站現今站體完工於 1913 年，結合巴洛克與德式哥德風格，是臺灣最古老的現役站房，也是國定古蹟。',
    description_en: 'The present Hsinchu Station building was completed in 1913, blending Baroque and German Gothic styles. It is Taiwan’s oldest station building still in service and a national monument.',
    description_ja: '現在の新竹駅舎は1913年に完成。バロックとドイツ・ゴシックを融合した様式で、台湾で現役最古の駅舎、国定古跡です。',
    image: `${COMMONS_THUMB}d/d9/%E6%96%B0%E7%AB%B9%E7%81%AB%E8%BB%8A%E7%AB%99%28%E5%B7%B4%E6%B4%9B%E5%85%8B%E9%A2%A8%E6%A0%BC%29.jpg/960px-%E6%96%B0%E7%AB%B9%E7%81%AB%E8%BB%8A%E7%AB%99%28%E5%B7%B4%E6%B4%9B%E5%85%8B%E9%A2%A8%E6%A0%BC%29.jpg`,
    imageCredit: WP('新竹車站'),
    cultural_information: T(
      '厚實的紅磚牆與陡斜屋頂，讓車站帶著異國情調。新竹車站也是劉銘傳鐵路的終點，內灣線與六家線都以此站為折返點。',
      'Thick red-brick walls and steep roofs give the station its exotic look. It was the terminus of the Liu Mingchuan railway, and the Neiwan and Liujia lines turn back here.',
      '厚い赤レンガの壁と急勾配の屋根が異国情緒を醸します。劉銘伝鉄道の終点で、内湾線・六家線の折り返し駅でもあります。',
    ),
    official_source: WP('新竹車站'),
    external_map_url: osm(24.8016, 120.97161),
    coordSource: '維基百科座標（24.801606, 120.97161）',
    quiz: {
      q: T('新竹車站現今站體約在哪一年完工？', 'In roughly which year was the present Hsinchu Station building completed?', '現在の新竹駅舎が完成したのは？'),
      options: [T('1913 年', '1913', '1913年'), T('1953 年', '1953', '1953年'), T('1983 年', '1983', '1983年')],
      answer: 0,
    },
    cardId: 'hsinchu-station',
  },
  {
    id: 'east-market',
    name: '東門市場',
    name_en: 'Dongmen Market',
    name_ja: '東門市場',
    latitude: 24.80514,
    longitude: 120.96893,
    category: 'city',
    zone: 'city',
    description: '東門市場位在迎曦門（東門城）步行可達的範圍，是感受新竹日常生活與飲食文化的傳統市場。',
    description_en: 'Dongmen Market is within walking distance of Yingxi Gate — a traditional market for tasting everyday Hsinchu life and food culture.',
    description_ja: '東門市場は迎曦門から歩いて行ける伝統市場で、新竹の日常と食文化にふれられる場所です。',
    cultural_information: T(
      '市場的歷史與攤商特色尚待官方資料確認，請現場走走看看。',
      'The market’s history and stall specialities are still to be confirmed against official sources — go and see for yourself.',
      '市場の歴史や名物は公式情報の確認待ちです。ぜひ現地で見て回ってください。',
    ),
    official_source: { label: 'OpenStreetMap：東門市場', url: 'https://www.openstreetmap.org/search?query=%E6%9D%B1%E9%96%80%E5%B8%82%E5%A0%B4%20%E6%96%B0%E7%AB%B9' },
    external_map_url: osm(24.80514, 120.96893),
    coordSource: 'OpenStreetMap Nominatim（東門市場，大同路 86 號，新竹市東區）',
    quiz: {
      q: T('東門市場位於哪個縣市？', 'Which city is Dongmen Market in?', '東門市場があるのはどの市？'),
      options: [T('新竹市', 'Hsinchu City', '新竹市'), T('新竹縣', 'Hsinchu County', '新竹県'), T('苗栗縣', 'Miaoli County', '苗栗県')],
      answer: 0,
    },
    cardId: 'east-market',
  },
  {
    id: 'hsinchu-park',
    name: '新竹公園',
    name_en: 'Hsinchu Park',
    name_ja: '新竹公園',
    latitude: 24.80097,
    longitude: 120.97732,
    category: 'leisure',
    zone: 'nature',
    description: '新竹公園位於名為「枕頭山」的山丘，1925 年完工開放，是新竹市內最大的公園。',
    description_en: 'Hsinchu Park sits on a hill called Zhentou Mountain (“Pillow Hill”). Opened in 1925, it is the largest park in the city.',
    description_ja: '新竹公園は「枕頭山」という丘にあり、1925年に開園。市内最大の公園です。',
    image: `${COMMONS_THUMB}1/1e/Hsinchu_Park_20180930.jpg/960px-Hsinchu_Park_20180930.jpg`,
    imageCredit: WP('新竹公園'),
    cultural_information: T(
      '公園一帶在日治時期改建，2017 年起進行再生工程，2018 年 9 月 29 日完工啟用。園內有動物園與玻璃工藝博物館。',
      'The area was redeveloped as a park in the Japanese period; a regeneration project began in 2017 and reopened on 29 Sept 2018. The zoo and glass museum are inside.',
      '日本統治時代に公園として整備され、2017年から再生工事、2018年9月29日に再オープン。園内には動物園とガラス工芸博物館があります。',
    ),
    official_source: WP('新竹公園'),
    external_map_url: osm(24.80097, 120.97732),
    coordSource: '維基百科座標（24.800974, 120.977323）＋OpenStreetMap Nominatim，相差 < 60 m',
    quiz: {
      q: T('新竹公園位在哪座山丘上？', 'Which hill is Hsinchu Park built on?', '新竹公園があるのはどの丘？'),
      options: [T('枕頭山', 'Zhentou Mountain', '枕頭山'), T('十八尖山', 'Eighteen Peaks', '十八尖山'), T('獅頭山', 'Shitou Mountain', '獅頭山')],
      answer: 0,
    },
    cardId: 'hsinchu-park',
  },
  {
    id: 'hsinchu-zoo',
    name: '新竹市立動物園',
    name_en: 'Hsinchu Zoo',
    name_ja: '新竹市立動物園',
    latitude: 24.8003,
    longitude: 120.9795,
    category: 'leisure',
    zone: 'nature',
    description: '新竹市立動物園創立於 1936 年，是臺灣原址現存最老的動物園，面積約 2.7 公頃。',
    description_en: 'Founded in 1936, Hsinchu Zoo is the oldest zoo in Taiwan still on its original site, covering about 2.7 hectares.',
    description_ja: '新竹市立動物園は1936年創設。元の場所に現存する台湾最古の動物園で、面積は約2.7ヘクタールです。',
    image: `${COMMONS_THUMB}0/06/Entrance_of_Hsinchu_Zoo_2019.jpg/960px-Entrance_of_Hsinchu_Zoo_2019.jpg`,
    imageCredit: WP('新竹市立動物園'),
    cultural_information: T(
      '舊大門、噴水池與黃魚鴞欄舍仍保留最初興建時的樣貌。2017 年休園進行再生計畫，2019 年 12 月 28 日重新開園。',
      'The old gate, fountain and Blakiston’s fish owl enclosure still look as originally built. The zoo closed in 2017 for a regeneration project and reopened on 28 Dec 2019.',
      '旧正門・噴水・シマフクロウの獣舎は創設当時のまま。2017年に再生計画で休園し、2019年12月28日に再開園しました。',
    ),
    official_source: WP('新竹市立動物園'),
    external_map_url: osm(24.8003, 120.9795),
    coordSource: '維基百科座標（24.800194, 120.9795）＋OpenStreetMap Nominatim（食品路 66 號）',
    quiz: {
      q: T('新竹市立動物園創立於哪一年？', 'In which year was Hsinchu Zoo founded?', '新竹市立動物園の創設年は？'),
      options: [T('1936 年', '1936', '1936年'), T('1966 年', '1966', '1966年'), T('1996 年', '1996', '1996年')],
      answer: 0,
    },
    cardId: 'hsinchu-zoo',
  },
  {
    id: 'glass-museum',
    name: '新竹市玻璃工藝博物館',
    name_en: 'Hsinchu Glass Museum',
    name_ja: '新竹市ガラス工芸博物館',
    latitude: 24.80133,
    longitude: 120.97803,
    category: 'city',
    zone: 'city',
    description: '玻璃工藝博物館位於新竹公園內，原為 1936 年興建的新竹州自治會館，後改為展示玻璃產業史與玻璃藝術的博物館。',
    description_en: 'Inside Hsinchu Park, the Glass Museum occupies the former Hsinchu Prefecture Self-Government Hall (1936) and showcases Hsinchu’s glass industry and glass art.',
    description_ja: '新竹公園内にあるガラス工芸博物館は、1936年建設の旧新竹州自治会館を利用し、ガラス産業史とガラスアートを紹介しています。',
    image: `${COMMONS_THUMB}1/1c/%E6%96%B0%E7%AB%B9%E5%B8%82%E7%AB%8B%E7%8E%BB%E7%92%83%E5%B7%A5%E8%97%9D%E5%8D%9A%E7%89%A9%E9%A4%A8.jpg/960px-%E6%96%B0%E7%AB%B9%E5%B8%82%E7%AB%8B%E7%8E%BB%E7%92%83%E5%B7%A5%E8%97%9D%E5%8D%9A%E7%89%A9%E9%A4%A8.jpg`,
    imageCredit: WP('新竹市立玻璃工藝博物館'),
    cultural_information: T(
      '1995 年竹塹國際玻璃藝術節之後，這棟建築改作玻璃工藝博物館，用來彰顯新竹的玻璃產業史並推廣玻璃工藝。',
      'After the 1995 Zhuqian International Glass Art Festival the building became the Glass Museum, highlighting Hsinchu’s glass-industry history and promoting glass craft.',
      '1995年の竹塹国際ガラスアート祭の後、この建物はガラス工芸博物館となり、新竹のガラス産業史の紹介と工芸の普及を担っています。',
    ),
    official_source: WP('新竹市立玻璃工藝博物館'),
    external_map_url: osm(24.80133, 120.97803),
    coordSource: '維基百科座標（24.801329, 120.978026）＋OpenStreetMap Nominatim',
    quiz: {
      q: T('玻璃工藝博物館的原始建築是什麼？', 'What was the museum building originally?', '博物館の建物はもともと何？'),
      options: [T('新竹州自治會館', 'Hsinchu Prefecture Self-Government Hall', '新竹州自治会館'), T('火車站倉庫', 'A railway warehouse', '駅の倉庫'), T('米粉工廠', 'A rice-noodle factory', 'ビーフン工場')],
      answer: 0,
    },
    cardId: 'glass-museum',
  },
  {
    id: 'eighteen-peaks',
    name: '十八尖山',
    name_en: 'Eighteen Peaks Mountain',
    name_ja: '十八尖山',
    latitude: 24.7921,
    longitude: 120.9829,
    category: 'nature',
    zone: 'nature',
    description: '十八尖山是新竹市東區的都會型自然森林公園，主峰海拔約 130 公尺，被選為臺灣小百岳。',
    description_en: 'Eighteen Peaks is an urban forest park in East District. Its main peak is about 130 m above sea level, and it is listed among Taiwan’s “Little Hundred Peaks”.',
    description_ja: '十八尖山は東区にある都市型の森林公園。主峰は標高約130mで、台湾の「小百岳」に選ばれています。',
    cultural_information: T(
      '最高處 131.79 公尺、最低處 50 公尺，是市區最大的郊區森林公園，登山步道適合日常散步。',
      'Its highest point is 131.79 m and its lowest 50 m. It is the largest suburban forest park in the city, with trails for everyday walks.',
      '最高地点は131.79m、最低地点は50m。市内最大の郊外森林公園で、散歩にぴったりの遊歩道があります。',
    ),
    official_source: WP('十八尖山'),
    external_map_url: osm(24.7921, 120.9829),
    coordSource: 'OpenStreetMap Nominatim（十八尖山公園，新竹市東區光明里）',
    quiz: {
      q: T('十八尖山被選為臺灣的什麼？', 'What is Eighteen Peaks listed as?', '十八尖山は台湾の何に選ばれている？'),
      options: [T('小百岳', 'Little Hundred Peaks', '小百岳'), T('世界遺產', 'World Heritage Site', '世界遺産'), T('國家公園', 'National Park', '国立公園')],
      answer: 0,
    },
    cardId: 'eighteen-peaks',
  },
  {
    id: 'nanliao-harbor',
    name: '南寮漁港',
    name_en: 'Nanliao Fishing Harbor (Hsinchu Harbor)',
    name_ja: '南寮漁港（新竹漁港）',
    latitude: 24.84694,
    longitude: 120.9225,
    category: 'coast',
    zone: 'coast',
    description: '南寮漁港又稱新竹漁港，位於北區頭前溪出海口南側、西臨臺灣海峽，是臺灣西海岸遠洋漁業的重要港口。',
    description_en: 'Nanliao Harbor, also called Hsinchu Fishing Harbor, lies south of the Touqian River mouth facing the Taiwan Strait — an important distant-water fishing port on Taiwan’s west coast.',
    description_ja: '南寮漁港（新竹漁港）は頭前渓の河口南側にあり、台湾海峡に面しています。台湾西海岸の遠洋漁業の重要な港です。',
    image: `${COMMONS_THUMB}6/6a/%E6%96%B0%E7%AB%B9%E6%BC%81%E6%B8%AF%E4%B9%8B%E4%B8%80%E6%99%AF.jpg/960px-%E6%96%B0%E7%AB%B9%E6%BC%81%E6%B8%AF%E4%B9%8B%E4%B8%80%E6%99%AF.jpg`,
    imageCredit: WP('新竹漁港'),
    cultural_information: T(
      '漁港屬第一類漁港，海風強勁，是新竹海線風光的起點，也是 17 公里海岸線的重要據點。',
      'A “Class 1” fishing harbour with strong sea breezes, it is the start of Hsinchu’s coastal scenery and a key point on the 17 km coastline.',
      '第一種漁港に分類され、海風が強いのが特徴。新竹の海岸風景の起点で、17km海岸線の重要拠点です。',
    ),
    official_source: WP('新竹漁港'),
    external_map_url: osm(24.84694, 120.9225),
    coordSource: '維基百科「新竹漁港」座標（24.846944, 120.9225）＋OpenStreetMap Nominatim（新竹漁港，南寮里）。注意：「南寮漁港」字串另有綠島等同名地點，已排除。',
    quiz: {
      q: T('南寮漁港西邊面對哪片海？', 'Which sea does Nanliao Harbor face to the west?', '南寮漁港の西に広がる海は？'),
      options: [T('臺灣海峽', 'Taiwan Strait', '台湾海峡'), T('太平洋', 'Pacific Ocean', '太平洋'), T('南海', 'South China Sea', '南シナ海')],
      answer: 0,
    },
    cardId: 'nanliao-harbor',
  },
  {
    id: 'coast-17km',
    name: '十七公里海岸線',
    name_en: '17 km Coastline',
    name_ja: '17km海岸線',
    latitude: 24.8328,
    longitude: 120.9154,
    category: 'coast',
    zone: 'coast',
    description: '十七公里海岸線沿著新竹市西側海岸延伸，設有自行車道與看海區；標記點為其中的「海天一線」看海區。',
    description_en: 'The 17 km Coastline runs along Hsinchu’s west coast with a cycle path and sea-viewing areas. The marker shows the “Horizon Line” viewing area.',
    description_ja: '17km海岸線は新竹市の西海岸に沿って続き、自転車道や海の展望エリアがあります。マーカーは「海天一線」展望エリアです。',
    cultural_information: T(
      '這條海岸線的詳細歷史與設施資料尚待官方資料確認；OpenStreetMap 上可查到「十七公里海岸線自行車道」。',
      'Detailed history and facilities of the coastline are still to be confirmed against official sources; OpenStreetMap lists the “17 km Coastline Cycle Path”.',
      '海岸線の詳しい歴史や施設情報は公式情報の確認待ちです。OpenStreetMapには「十七公里海岸線自行車道」が登録されています。',
    ),
    official_source: { label: 'OpenStreetMap：海天一線看海區', url: 'https://www.openstreetmap.org/search?query=%E6%B5%B7%E5%A4%A9%E4%B8%80%E7%B7%9A%E7%9C%8B%E6%B5%B7%E5%8D%80' },
    external_map_url: osm(24.8328, 120.9154),
    coordSource: 'OpenStreetMap Nominatim（海天一線看海區，港北里，北區，新竹市）',
    quiz: {
      q: T('這個探索點為什麼叫「十七公里」海岸線？', 'What does “17 km” in the name refer to?', '「17km」は何を表している？'),
      options: [T('海岸線的長度', 'The length of the coastline', '海岸線の長さ'), T('到市區的距離', 'Distance to downtown', '市街地までの距離'), T('海拔高度', 'Altitude', '標高')],
      answer: 0,
    },
    cardId: 'coast-17km',
  },
  {
    id: 'siangshan-wetland',
    name: '香山濕地',
    name_en: 'Siangshan Wetland',
    name_ja: '香山湿地',
    latitude: 24.78118,
    longitude: 120.9039,
    category: 'nature',
    zone: 'nature',
    description: '香山濕地是新竹市的海岸濕地，2001 年公告為新竹市濱海野生動物保護區，是招潮蟹與遷徙鳥類的重要棲地。',
    description_en: 'Siangshan Wetland is Hsinchu’s coastal wetland, declared a coastal wildlife refuge in 2001 and an important habitat for fiddler crabs and migratory birds.',
    description_ja: '香山湿地は新竹市の海岸湿地で、2001年に沿岸野生動物保護区に指定。シオマネキや渡り鳥の大切な生息地です。',
    image: `${COMMONS_THUMB}f/fe/2022_Siangshan_Wetland_ii.jpg/960px-2022_Siangshan_Wetland_ii.jpg`,
    imageCredit: WP('香山濕地'),
    cultural_information: T(
      '海岸溼地全長約 15 公里、面積約 1,700 公頃，是北臺灣最大的蚵場，也是臺灣沿海招潮蟹族群最繁盛的細泥灘濕地。',
      'The wetland is about 15 km long and 1,700 ha, hosts northern Taiwan’s largest oyster beds, and has Taiwan’s most flourishing fiddler-crab population on fine mudflats.',
      '湿地は全長約15km、面積約1,700ヘクタール。北部台湾最大の牡蠣養殖場があり、シオマネキの生息数も台湾沿岸で最大級です。',
    ),
    official_source: WP('香山濕地'),
    external_map_url: osm(24.78118, 120.9039),
    coordSource: '維基百科座標（24.78118, 120.9039）＋OpenStreetMap Nominatim（香山濕地，新竹市）',
    quiz: {
      q: T('香山濕地是哪一種小動物最繁盛的棲地？', 'Which small animal thrives especially at Siangshan Wetland?', '香山湿地で特に多く見られる小さな生き物は？'),
      options: [T('招潮蟹', 'Fiddler crabs', 'シオマネキ'), T('企鵝', 'Penguins', 'ペンギン'), T('螢火蟲', 'Fireflies', 'ホタル')],
      answer: 0,
    },
    cardId: 'siangshan-wetland',
  },
  {
    id: 'green-grass-lake',
    name: '青草湖',
    name_en: 'Qingcao Lake (Green Grass Lake)',
    name_ja: '青草湖',
    latitude: 24.77473,
    longitude: 120.97115,
    category: 'leisure',
    zone: 'nature',
    description: '青草湖原名青草湖山水庫，位於新竹市東區，1953 年興建、1956 年完工，現為新竹八景與風景特定區。',
    description_en: 'Originally the Qingcao Lake Reservoir in East District, built 1953–1956. It is now one of the “Eight Scenes of Hsinchu” and a scenic area.',
    description_ja: '青草湖はもともと青草湖ダム。東区にあり、1953年着工・1956年完成。現在は「新竹八景」の一つで風景特定区です。',
    image: `${COMMONS_THUMB}f/ff/2022_Green_Grass_Lake_in_East_District%2C_Hsinchu_City_i.jpg/960px-2022_Green_Grass_Lake_in_East_District%2C_Hsinchu_City_i.jpg`,
    imageCredit: WP('青草湖_(台灣湖泊)'),
    cultural_information: T(
      '湖水水源來自客雅溪。2007 年起推動「青草湖重生計畫」，以杭州西湖為藍圖整治景觀，湖畔還有靈隱寺。',
      'The lake is fed by the Keya River. From 2007 the “Qingcao Lake Rebirth Plan” reshaped the landscape with Hangzhou’s West Lake as a model; Lingyin Temple stands beside it.',
      '水源は客雅渓。2007年から「青草湖再生計画」で杭州の西湖をモデルに景観を整備。湖畔には霊隠寺があります。',
    ),
    official_source: WP('青草湖_(台灣湖泊)'),
    external_map_url: osm(24.77473, 120.97115),
    coordSource: '維基百科座標（24.774733, 120.971147）＝OpenStreetMap Nominatim（青草湖，明湖里）',
    quiz: {
      q: T('青草湖的水源來自哪條溪？', 'Which river feeds Qingcao Lake?', '青草湖の水源となっている川は？'),
      options: [T('客雅溪', 'Keya River', '客雅渓'), T('頭前溪', 'Touqian River', '頭前渓'), T('大甲溪', 'Dajia River', '大甲渓')],
      answer: 0,
    },
    cardId: 'green-grass-lake',
  },
]

export const landmarkById = (id: string) => LANDMARKS.find((l) => l.id === id)

export const landmarkName = (l: Landmark, lang: 'zh' | 'en' | 'ja') =>
  lang === 'zh' ? l.name : lang === 'en' ? l.name_en : l.name_ja
export const landmarkDesc = (l: Landmark, lang: 'zh' | 'en' | 'ja') =>
  lang === 'zh' ? l.description : lang === 'en' ? l.description_en : l.description_ja
