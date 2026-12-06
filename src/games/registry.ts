import { T, type Tri } from '../localization'
import type { GameId } from '../stores/useStore'
import type { GameFactory, TouchButton } from './common/types'

export interface LevelMeta {
  name: Tri
  goal: Tri
  /** fixed camera view for this level */
  viewLock?: 'first' | 'third'
}

export interface GameMeta {
  id: GameId
  name: Tri
  en: string
  ja: string
  pitch: Tri
  type: 'lobby.type.3d' | 'lobby.type.fly' | 'lobby.type.sim' | 'lobby.type.phys'
  color: string
  color2: string
  intro: Tri
  levels: LevelMeta[]
  /** keyboard help rows: [keys, description] */
  keys: { k: string; d: Tri }[]
  touch: TouchButton[]
  hasView: boolean
  /** uses the pointer (mouse / finger) directly, so no virtual pad is shown */
  pointerGame?: boolean
  load: () => Promise<{ default: GameFactory }>
}

const tb = (key: TouchButton['key'], icon: TouchButton['icon'], label: Tri, side: 'left' | 'right', big = false): TouchButton => ({ key, icon, label, side, big })

export const GAMES: GameMeta[] = [
  {
    id: 'driving',
    name: T('貢丸駕訓班', 'Meatball Driving School', '貢丸ドライビングスクール'),
    en: 'Meatball Driving School',
    ja: '貢丸ドライビングスクール',
    pitch: T('駕駛一顆會滾、會彈的巨大貢丸，考取風城貢丸駕照。', 'Drive a giant rolling, bouncing meatball and earn your Windy City licence.', '転がって弾む巨大貢丸を運転して、風の街の免許を取ろう。'),
    type: 'lobby.type.3d',
    color: '#E8A45F',
    color2: '#2EA4E0',
    intro: T(
      '貢丸是新竹具有代表性的特色美食之一。今天，讓我們用不一樣的方式認識新竹貢丸！駕訓班的路上也會遇到新竹有名的九降風，小心側風。',
      'Meatballs are one of Hsinchu’s signature foods. Today you will meet them in a whole new way! The driving-school course also faces Hsinchu’s famous Jiujiang wind — watch the crosswinds.',
      '貢丸は新竹を代表するグルメのひとつ。今日は一味違う方法で貢丸と出会いましょう！教習コースでは新竹名物の九降風にも注意してください。',
    ),
    levels: [
      { name: T('直線駕駛', 'Straight Drive', '直線ドライブ'), goal: T('在時限內通過 6 個檢查門並抵達終點，過減速丘要放慢或跳過。', 'Pass 6 gates and reach the finish in time. Slow down for (or jump over) the speed bumps.', '制限時間内に6つのゲートを通過してゴールへ。スピードバンプは減速かジャンプで。') },
      { name: T('S 型道路', 'S-Curve Road', 'S字コース'), goal: T('沿著 S 型彎道前進，盡量不要壓到路緣或撞倒三角錐。', 'Follow the S-curved road without touching the kerbs or knocking over cones.', 'S字カーブを縁石に触れず、コーンを倒さずに走ろう。') },
      { name: T('精準停車', 'Precision Parking', '正確な駐車'), goal: T('依序停進兩個車格：停得正、停得穩、不碰到其他車。', 'Park in two bays in order — straight, steady and without touching other cars.', '2つの駐車枠に順番に駐車。まっすぐ・静かに・接触せずに。'), viewLock: 'third' },
      { name: T('九降風道路挑戰', 'Jiujiang Wind Challenge', '九降風チャレンジ'), goal: T('海邊道路上的九降風會推著你走。順著風勢修正方向，收集米粉並抵達終點。', 'Gusts of the Jiujiang wind shove you sideways. Steer into them, collect noodle tokens and reach the end.', '海沿いの道で九降風が横から吹きつけます。風に合わせてハンドルを切り、ビーフンを集めてゴールへ。') },
      { name: T('風城城市道路巡遊', 'Windy City Tour', '風の街ドライブツアー'), goal: T('依序開過東門城、城隍廟、東門市場與火車站（虛構街景），完成巡遊。', 'Drive past the East Gate, City God Temple, Market and Station (fictional streets) to finish the tour.', '東門・城隍廟・市場・駅（架空の街並み）を順に巡ってツアー完走。') },
    ],
    keys: [
      { k: 'W / ↑', d: T('前進', 'Accelerate', 'アクセル') },
      { k: 'S / ↓', d: T('煞車／倒車', 'Brake / reverse', 'ブレーキ／後退') },
      { k: 'A D / ← →', d: T('轉向', 'Steer', 'ハンドル') },
      { k: 'Space', d: T('跳躍', 'Jump', 'ジャンプ') },
      { k: 'Shift', d: T('加速', 'Boost', 'ブースト') },
      { k: 'V', d: T('切換視角', 'Switch view', '視点切替') },
      { k: 'Esc', d: T('暫停', 'Pause', '一時停止') },
    ],
    touch: [
      tb('left', 'left', T('左轉', 'Left', '左'), 'left'),
      tb('right', 'right', T('右轉', 'Right', '右'), 'left'),
      tb('up', 'chev', T('油門', 'Gas', 'アクセル'), 'right', true),
      tb('down', 'stop', T('煞車', 'Brake', 'ブレーキ'), 'right'),
      tb('jump', 'jump', T('跳躍', 'Jump', 'ジャンプ'), 'right'),
      tb('boost', 'boost', T('加速', 'Boost', 'ブースト'), 'right'),
    ],
    hasView: true,
    load: () => import('./meatball-driving'),
  },
  {
    id: 'bus',
    name: T('米粉公車：風城城市巡遊', 'Rice Noodle Bus', 'ビーフンバス'),
    en: 'Rice Noodle Bus',
    ja: 'ビーフンバス',
    pitch: T('駕駛會越接越長的米粉公車，在城市街道精準停靠、接送乘客。', 'Drive a bus that grows longer with every passenger — park precisely, pick up, and watch your tail swing.', '乗客を乗せるたびに長くなるビーフンバスで、街を巡って正確に停車しよう。'),
    type: 'lobby.type.3d',
    color: '#F5B730',
    color2: '#FF7A2F',
    intro: T(
      '新竹米粉與在地風土及傳統製作技藝有著密切關係。準備好了嗎？一起搭上米粉公車！（遊戲中的城市與路線是虛構設計，並非真實公車路線。）',
      'Hsinchu rice noodles are closely tied to local climate and traditional craft. Ready? Hop on the Rice Noodle Bus! (The city and routes in the game are fictional, not real bus routes.)',
      '新竹ビーフンは地元の風土や伝統の製法と深く結びついています。準備はいい？ビーフンバスに乗ろう！（ゲーム内の街と路線は架空で、実在のバス路線ではありません。）',
    ),
    levels: [
      { name: T('短車身基礎駕駛', 'Short Bus Basics', 'ショートバス入門'), goal: T('接 2 位乘客：在站牌的黃色停靠區內停穩，車門對準站牌。', 'Pick up 2 passengers — stop inside the yellow bay with your door by the sign.', '乗客2人を迎えに行こう。黄色い停車ゾーンにドアを合わせて停車。') },
      { name: T('城市道路巡遊', 'City Cruise', 'シティクルーズ'), goal: T('接 3 位乘客，小心沿路繞行的機車。', 'Pick up 3 passengers and watch out for scooters circling the blocks.', '乗客3人。街を周回するスクーターに注意。') },
      { name: T('長車身轉彎挑戰', 'Long Bus Turning', 'ロングバス旋回'), goal: T('你已經有一台很長的公車！用大迴轉避免車尾掃到建築，接 3 位乘客。', 'You start with a long bus! Take wide turns so the tail does not clip buildings, and pick up 3 passengers.', '最初から長いバス！大回りで車体後部が建物に当たらないよう、乗客3人を乗せよう。') },
      { name: T('指定站點精準停靠', 'Precision Stops', '正確な停車ミッション'), goal: T('4 個站牌的停靠區更窄，每站還有城市問答加分。', 'Four stops with tighter bays — each one also has a city quiz for bonus points.', '停車ゾーンが狭い4つのバス停。各停留所に街クイズのボーナス付き。') },
      { name: T('風城全線巡遊', 'Windy City Full Loop', '風の街フルループ'), goal: T('依序造訪火車站、東門城、城隍廟、東門市場、新竹公園、南寮漁港，限時完成。', 'Visit the Station, East Gate, Temple, Market, Park and Harbour in order, against the clock.', '駅・東門・城隍廟・市場・公園・漁港を順に回り、時間内に完走しよう。') },
    ],
    keys: [
      { k: 'W / ↑', d: T('前進', 'Accelerate', 'アクセル') },
      { k: 'S / ↓', d: T('煞車／倒車', 'Brake / reverse', 'ブレーキ／後退') },
      { k: 'A D / ← →', d: T('轉向', 'Steer', 'ハンドル') },
      { k: 'Space', d: T('手煞車', 'Handbrake', 'ハンドブレーキ') },
      { k: 'Shift', d: T('加速', 'Boost', 'ブースト') },
      { k: 'H', d: T('按喇叭', 'Horn', 'クラクション') },
    ],
    touch: [
      tb('left', 'left', T('左轉', 'Left', '左'), 'left'),
      tb('right', 'right', T('右轉', 'Right', '右'), 'left'),
      tb('up', 'chev', T('油門', 'Gas', 'アクセル'), 'right', true),
      tb('down', 'stop', T('煞車', 'Brake', 'ブレーキ'), 'right'),
      tb('jump', 'stop', T('手煞', 'Hand brake', 'サイド'), 'right'),
    ],
    hasView: false,
    load: () => import('./rice-noodle-bus'),
  },
  {
    id: 'wind',
    name: T('九降風追風挑戰', 'Wind Adventure', '九降風チャレンジ'),
    en: 'Wind Adventure',
    ja: '九降風チャレンジ',
    pitch: T('操控風箏在南寮海岸乘風飛行，利用風向與上升氣流。', 'Fly a kite over the Nanliao coast and learn to use wind direction and updrafts.', '南寮の海岸で凧を操り、風向きと上昇気流を使って飛ぼう。'),
    type: 'lobby.type.fly',
    color: '#2EA4E0',
    color2: '#19B5A5',
    intro: T(
      '新竹素有風城之稱，季節性的東北季風也與當地生活及米粉文化有所關聯。一起感受新竹的風！',
      'Hsinchu is known as the Windy City, and the seasonal north-east monsoon is tied to local life and rice-noodle culture. Come and feel Hsinchu’s wind!',
      '新竹は「風の街」として知られ、季節風である北東モンスーンは暮らしやビーフン文化とも関わりがあります。新竹の風を感じよう！',
    ),
    levels: [
      { name: T('基礎起飛', 'First Lift-off', 'はじめての離陸'), goal: T('頂著強風起飛，升到 30 公尺，再穿過 3 個光環。', 'Lift off into the headwind, climb to 30 m and fly through 3 rings.', '向かい風で離陸し、高度30mまで上昇。3つのリングを通過しよう。') },
      { name: T('維持飛行高度', 'Hold Your Altitude', '高度キープ'), goal: T('在 20–40 公尺高度帶內累計飛滿 45 秒。陣風會干擾你。', 'Stay inside the 20–40 m altitude band for 45 seconds in total. Gusts will push you around.', '高度20〜40mの帯の中で合計45秒飛び続けよう。突風に注意。') },
      { name: T('順風加速', 'Ride the Tailwind', '追い風ブースト'), goal: T('穿過順風光帶加速，在時限內飛過 1,200 公尺。', 'Ride the tailwind lanes and cover 1,200 m before time runs out.', '追い風レーンで加速し、制限時間内に1,200m飛ぼう。') },
      { name: T('逆風控制', 'Fight the Headwind', '向かい風を突破'), goal: T('逆風飛行 700 公尺：俯衝換速度、找上升氣流補高度。', 'Fly 700 m upwind: dive to trade height for speed and use thermals to climb back.', '向かい風の中を700m前進。急降下で速度を稼ぎ、上昇気流で高度を回復。') },
      { name: T('南寮海岸遠距離飛行', 'Nanliao Long-Haul', '南寮ロングフライト'), goal: T('沿海岸飛行 3,000 公尺。陸地上有上升氣流，海面上有下沉氣流。', 'Fly 3,000 m along the coast. Thermals rise over land, sink hits over the sea.', '海岸沿いに3,000m飛行。陸上は上昇気流、海上は下降気流に注意。') },
    ],
    keys: [
      { k: 'W / ↑', d: T('壓低機頭（俯衝）', 'Pitch down (dive)', '機首を下げる') },
      { k: 'S / ↓', d: T('拉高機頭（爬升）', 'Pitch up (climb)', '機首を上げる') },
      { k: 'A D / ← →', d: T('傾斜轉向', 'Bank & turn', 'バンク・旋回') },
      { k: 'Shift', d: T('拉線加速（耗體力）', 'Pull the line (uses stamina)', '糸を引く（スタミナ消費）') },
      { k: 'Esc', d: T('暫停', 'Pause', '一時停止') },
    ],
    touch: [
      tb('left', 'left', T('左傾', 'Bank L', '左'), 'left'),
      tb('right', 'right', T('右傾', 'Bank R', '右'), 'left'),
      tb('up', 'down', T('俯衝', 'Dive', '降下'), 'right'),
      tb('down', 'up', T('爬升', 'Climb', '上昇'), 'right'),
      tb('boost', 'boost', T('拉線', 'Pull', '引く'), 'right', true),
    ],
    hasView: false,
    load: () => import('./wind-adventure'),
  },
  {
    id: 'food',
    name: T('城隍廟美食大師', 'Hsinchu Food Master', '新竹グルメマスター'),
    en: 'Hsinchu Food Master',
    ja: '新竹グルメマスター',
    pitch: T('在廚房裡切、煮、炒、調味、盛盤，滿足每一位客人。', 'Chop, boil, stir-fry, season and plate — keep every customer happy.', '切る・煮る・炒める・味付け・盛り付け。お客さんを満足させよう。'),
    type: 'lobby.type.sim',
    color: '#FF7A2F',
    color2: '#FFCB4F',
    intro: T(
      '新竹米粉與貢丸都是新竹知名的特色美食，也常出現在城隍廟周邊的小吃店。（小吃聚集的細節尚待官方資料確認。）換你當師傅囉！',
      'Rice noodles and meatballs are famous Hsinchu foods, often found in the eateries around the City God Temple (details still to be confirmed). Now it is your turn to be the chef!',
      'ビーフンと貢丸は新竹の名物で、城隍廟周辺の食堂でもよく見かけます（詳細は公式情報の確認待ち）。今度はあなたが料理人です！',
    ),
    levels: [
      { name: T('米粉湯入門', 'Noodle Soup 101', 'ビーフンスープ入門'), goal: T('照訂單完成 2 碗米粉湯：切芹菜 → 煮米粉 → 調味 → 盛碗。', 'Make 2 bowls of rice-noodle soup: chop celery → boil noodles → season → plate.', 'ビーフンスープを2杯。セロリを切る→ビーフンを茹でる→味付け→盛り付け。') },
      { name: T('貢丸湯', 'Meatball Soup', '貢丸スープ'), goal: T('貢丸浮起來就代表熟了！完成 3 碗貢丸湯。', 'Meatballs float when they are done! Make 3 bowls of meatball soup.', '貢丸が浮いたら茹で上がり！貢丸スープを3杯作ろう。') },
      { name: T('炒米粉', 'Fried Rice Noodles', '炒めビーフン'), goal: T('控制火候並用力翻炒，完成 3 盤炒米粉。', 'Control the heat and keep stirring — make 3 plates of fried rice noodles.', '火加減を調整しながら炒めて、炒めビーフンを3皿作ろう。') },
      { name: T('肉圓', 'Fried Meatball Bun', '肉圓（バーワン）'), goal: T('用低溫慢慢炸肉圓，再淋上醬汁，完成 3 份。', 'Fry the bawan slowly at low heat, add sauce, and serve 3 portions.', '低温でじっくり揚げ、タレをかけて3皿提供しよう。') },
      { name: T('尖峰時段套餐', 'Rush Hour Set', 'ピークタイムセット'), goal: T('客人同時點不同餐點。在耐心歸零前出餐，完成 5 份訂單。', 'Customers order different dishes at once. Serve 5 orders before patience runs out.', '異なる注文が同時に入ります。お客さんが帰る前に5件を提供しよう。') },
    ],
    keys: [
      { k: 'Mouse / Tap', d: T('點選料理台、拖曳與按住操作', 'Click stations; click / hold to act', 'コンロや台をクリックして操作') },
      { k: 'Space', d: T('加熱 / 翻炒 / 倒入（依工作台）', 'Heat / stir / pour (per station)', '加熱・炒め・注ぐ（作業台による）') },
    ],
    touch: [],
    hasView: false,
    pointerGame: true,
    load: () => import('./food-master'),
  },
  {
    id: 'bounce',
    name: T('貢丸彈跳大賽', 'Meatball Bounce', '貢丸ジャンプチャレンジ'),
    en: 'Meatball Bounce',
    ja: '貢丸ジャンプチャレンジ',
    pitch: T('挑選不同彈性的貢丸，算準角度與力道，彈過斜坡與障礙。', 'Pick a meatball, choose angle and power, and bounce over ramps and obstacles.', '弾力の違う貢丸を選び、角度と力を決めて坂や障害物を飛び越えよう。'),
    type: 'lobby.type.phys',
    color: '#E86A92',
    color2: '#FFCB4F',
    intro: T(
      '貢丸最迷人的就是彈牙的口感！今天它變成了運動員，看看誰能彈得最遠。',
      'The best thing about a meatball is its springy bite! Today it is an athlete — let’s see who bounces the farthest.',
      '貢丸の魅力はプリッとした弾力！今日は貢丸がアスリートに変身。どこまで弾めるか挑戦しよう。',
    ),
    levels: [
      { name: T('平地暖身', 'Warm-up Flat', 'ウォームアップ'), goal: T('發射貢丸，彈到 80 公尺以上。', 'Launch your meatball and bounce past 80 m.', '貢丸を発射して80m以上弾もう。') },
      { name: T('斜坡跳台', 'Ramp Jump', 'ジャンプ台'), goal: T('利用斜坡起跳，越過河道，抵達 120 公尺。', 'Use the ramp to jump the river and reach 120 m.', '坂を使って川を飛び越え、120mに到達しよう。') },
      { name: T('彈性地板', 'Bouncy Pads', 'トランポリンゾーン'), goal: T('踩到橘色彈跳墊會大力反彈，泥地會黏住你。到達 200 公尺。', 'Orange pads give a big rebound while mud makes you stick. Reach 200 m.', 'オレンジのパッドは大きく反発、泥はくっつきます。200mを目指そう。') },
      { name: T('障礙與移動平台', 'Obstacles & Platforms', '障害物と動く足場'), goal: T('避開石柱，利用移動平台，抵達 260 公尺。', 'Dodge the pillars, use the moving platform and reach 260 m.', '石柱を避け、動く足場を使って260mに到達しよう。') },
      { name: T('風城彈跳決賽', 'Windy City Finals', '風の街ファイナル'), goal: T('逆風、冰面與彈跳墊混合賽道，落進最後的米粉碗得額外分數。', 'A mixed course of headwind, ice and pads. Land in the final noodle bowl for a bonus.', '向かい風・氷・パッドの混合コース。最後のビーフンの器に入るとボーナス。') },
    ],
    keys: [
      { k: '↑ ↓ / W S', d: T('調整發射角度', 'Adjust launch angle', '発射角度を調整') },
      { k: 'Space', d: T('按住蓄力、放開發射；落地前按下可「彈力加成」', 'Hold to charge, release to launch; tap just before landing for a bounce boost', '長押しでチャージ、離して発射。着地直前に押すとバウンドブースト') },
      { k: 'A D / ← →', d: T('空中微調', 'Air control', '空中で微調整') },
      { k: '1 2 3', d: T('選擇貢丸', 'Choose meatball', '貢丸を選ぶ') },
    ],
    touch: [
      tb('up', 'up', T('角度＋', 'Angle +', '角度＋'), 'left'),
      tb('down', 'down', T('角度－', 'Angle −', '角度－'), 'left'),
      tb('left', 'left', T('左', 'Left', '左'), 'left'),
      tb('right', 'right', T('右', 'Right', '右'), 'left'),
      tb('extra', 'restart', T('換貢丸', 'Ball type', '貢丸変更'), 'right'),
      tb('jump', 'action', T('蓄力／彈', 'Charge / Bounce', 'チャージ／バウンド'), 'right', true),
    ],
    hasView: false,
    load: () => import('./meatball-bounce'),
  },
  {
    id: 'kite',
    name: T('南寮風箏飛行賽', 'Nanliao Kite Racing', '南寮凧あげレース'),
    en: 'Nanliao Kite Racing',
    ja: '南寮凧あげレース',
    pitch: T('和 3 位對手在南寮海岸競速：穿越關卡光環、善用風力。', 'Race 3 rivals along the Nanliao coast: fly the gates and use the wind.', '3人のライバルと南寮の海岸でレース。ゲートを通過し、風を味方に。'),
    type: 'lobby.type.fly',
    color: '#19B5A5',
    color2: '#2EA4E0',
    intro: T(
      '南寮漁港位於新竹市北區頭前溪出海口南側，西臨臺灣海峽，海風強勁，是新竹海線風光的起點。（賽道為遊戲虛構設計。）',
      'Nanliao Harbour lies south of the Touqian River mouth facing the Taiwan Strait, with strong sea breezes — the start of Hsinchu’s coastal scenery. (The race course is fictional.)',
      '南寮漁港は頭前渓河口の南側で台湾海峡に面し、海風が強い新竹の海岸線の起点です。（コースは架空です。）',
    ),
    levels: [
      { name: T('距離競賽', 'Sprint Race', 'スプリントレース'), goal: T('依序飛過 8 個光環，比對手先抵達終點。', 'Fly 8 rings in order and finish ahead of the rivals.', '8つのリングを順に通過し、ライバルより先にゴール。') },
      { name: T('指定高度挑戰', 'Altitude Slalom', '高度スラローム'), goal: T('光環高低錯落，必須精準控制高度。', 'Rings at alternating heights demand precise altitude control.', '高さが交互に変わるリングを正確な高度でくぐり抜けよう。') },
      { name: T('飛行穩定度', 'Smooth Flyer', 'なめらかフライト'), goal: T('在亂流中保持穩定，過關要求平穩度 70 分以上。', 'Stay smooth through turbulence — you need a smoothness score of 70+.', '乱気流の中で安定飛行。安定度70点以上が必要です。') },
      { name: T('風力利用', 'Wind Power', '風を使いこなせ'), goal: T('賽道穿過上升氣流柱與順風帶，善用它們才能贏。', 'The course passes through thermals and tailwind lanes — use them to win.', '上昇気流の柱と追い風レーンを通るコース。うまく使えば勝てる。') },
      { name: T('空中障礙決賽', 'Obstacle Finals', '空中障害ファイナル'), goal: T('氣球、風機與鳥群擋路，在決賽中拿下第 1 名。', 'Balloons, turbines and bird flocks block the way — win the finals.', '風船・風車・鳥の群れが行く手を阻みます。決勝で1位を獲ろう。') },
    ],
    keys: [
      { k: 'W / ↑', d: T('俯衝加速', 'Dive for speed', '降下して加速') },
      { k: 'S / ↓', d: T('拉高機頭', 'Pitch up', '機首を上げる') },
      { k: 'A D / ← →', d: T('傾斜轉向', 'Bank & turn', 'バンク・旋回') },
      { k: 'Shift', d: T('拉線衝刺', 'Pull-line dash', '糸を引いてダッシュ') },
    ],
    touch: [
      tb('left', 'left', T('左傾', 'Bank L', '左'), 'left'),
      tb('right', 'right', T('右傾', 'Bank R', '右'), 'left'),
      tb('up', 'down', T('俯衝', 'Dive', '降下'), 'right'),
      tb('down', 'up', T('爬升', 'Climb', '上昇'), 'right'),
      tb('boost', 'boost', T('衝刺', 'Dash', 'ダッシュ'), 'right', true),
    ],
    hasView: false,
    load: () => import('./kite-racing'),
  },
]

export const gameById = (id: string) => GAMES.find((g) => g.id === id)
export const gameName = (g: GameMeta, lang: 'zh' | 'en' | 'ja') => (lang === 'zh' ? g.name.zh : lang === 'en' ? g.en : g.ja)
