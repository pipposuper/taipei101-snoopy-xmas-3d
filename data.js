// Taipei 101 Outdoor "Snoopy《夢想樂章》" Christmas Lights 3D Guide
// Strictly 3 Official Outdoor Scenes (1F Sidewalks) + 2 Walking Routes

export const CATEGORIES = [
  { key: 'all', label: '全部場景', color: '#db6a41' },
  { key: '信義路側', label: '1F 信義路側', color: '#e85d3f' },
  { key: '松智路側', label: '1F 松智路側', color: '#f59e0b' },
];

export const ISLANDS = [
  {
    id: 'snoopy-piano',
    num: '01',
    name: '史努比與明日之星',
    subtitle: '中央白色三角鋼琴 × 金色五線譜燈光 × 四手聯彈互動席',
    district: '1F 戶外人行道・信義路側',
    category: '信義路側',
    q: -1,
    r: 0,
    accentColor: '#e85d3f',
    deckColor: '#fff1e6',
    transit: '台北 101 購物中心 1F 信義路側人行道（免費參觀）',
    summary:
      '以中央純白色三角鋼琴搭配金色五線譜燈光為設計核心，打造優雅浪漫的冬日樂章。現場特別保留一張空琴椅，讓你可以直接坐上去，與史努比拍出夢幻的「四手聯彈」互動合照！',
    items: [
      {
        title: '空琴椅「四手聯彈」互動合照',
        tag: '必拍亮點',
        desc: '現場貼心預留白色鋼琴前的空琴椅，坐下即可與史努比並肩合奏，輕鬆拍出互動感滿分的美照。',
      },
      {
        title: '中央白色三角鋼琴 × 金色五線譜',
        tag: '主視覺燈飾',
        desc: '立體發光金色五線譜自純白鋼琴後方優雅延伸，夜幕降臨後金光流轉，典雅又耀眼。',
      },
      {
        title: '1F 信義路側絕佳同框角度',
        tag: '取景建議',
        desc: '從信義路側微低角度拍攝，能將純白三角鋼琴、史努比與身後的台北 101 夜景一次收錄。',
      },
    ],
  },
  {
    id: 'snoopy-disco',
    num: '02',
    name: '史努比的炫光派對',
    subtitle: '復古迪斯可鏡球 × 彩色燈光舞池 × 街頭潮流派對',
    district: '1F 戶外人行道・信義路側',
    category: '信義路側',
    q: 0,
    r: 0,
    accentColor: '#ec4899',
    deckColor: '#fde8f3',
    transit: '台北 101 購物中心 1F 信義路側人行道（免費參觀）',
    summary:
      '史努比與糊塗塌客（Woodstock）化身成派對主角！結合閃耀旋轉的復古迪斯可（Disco）鏡球、繽紛彩色燈光舞池與美式街頭潮流元素，整體風格最活潑動感，夜晚點燈後嗨翻信義街頭。',
    items: [
      {
        title: '史努比 × 糊塗塌客派對雙主角',
        tag: '潮流萌主',
        desc: '史努比戴上耳機變身派對 DJ，搭配活力十足的糊塗塌客（Woodstock），展現滿滿美式街頭魅力。',
      },
      {
        title: '復古迪斯可鏡球 × 彩色燈光舞池',
        tag: '動感燈效',
        desc: '上方旋轉迪斯可鏡球搭配發光彩色格紋舞池與霓虹弧線，是三座場景中最活潑耀眼的一站。',
      },
      {
        title: '巨型手提音響與黑膠潮流背景',
        tag: '街頭風格',
        desc: '復古手提音響與經典黑膠唱片元素點綴舞台，隨手一拍都充滿復古派對大片氛圍。',
      },
    ],
  },
  {
    id: 'snoopy-ball',
    num: '03',
    name: '史努比舞會',
    subtitle: '花生漫畫好友舞台共舞 × 巨型彩色五線譜翅膀燈飾',
    district: '1F 戶外人行道・松智路側（近 Apple Store／威秀方向）',
    category: '松智路側',
    q: 1,
    r: -1,
    accentColor: '#f59e0b',
    deckColor: '#fef3c7',
    transit: '台北 101 購物中心 1F 松智路側（靠近 Apple Store 與威秀方向）',
    summary:
      '史努比與查理布朗等《花生漫畫》好友們一起站在舞台中央歡樂起舞，背景兩側展開巨大的彩色五線譜翅膀燈飾，夜晚點燈後氣勢華麗壯觀，是松智路側最耀眼的節慶壓軸！',
    items: [
      {
        title: '巨型彩色五線譜翅膀燈飾',
        tag: '華麗夜景',
        desc: '舞台兩側對稱展開的巨大七彩五線譜如羽翼般綻放光芒，入夜點燈後視覺效果最華麗震撼。',
      },
      {
        title: '史努比與查理布朗等好友共舞',
        tag: '經典齊聚',
        desc: '《花生漫畫》人氣角色齊聚中央舞台隨節奏起舞，重現溫馨歡樂的美式耶誕舞會。',
      },
      {
        title: '松智路側順遊商圈動線',
        tag: '位置亮點',
        desc: '位於松智路側靠近 Apple Store 與信義威秀方向，拍完可直接順遊信義商圈耶誕燈海。',
      },
    ],
  },
];

export const FLOWS = [
  {
    id: 'F1',
    title: '信義路側賞燈：明日之星 → 炫光派對',
    from: 'snoopy-piano',
    to: 'snoopy-disco',
    color: '#e85d3f',
    resource: '信義路側步行 1 分鐘',
    desc: '從「史努比與明日之星」純白三角鋼琴拍完四手聯彈合照後，沿 1F 信義路人行道往東漫步，馬上進入動感繽紛的「史努比的炫光派對」。',
  },
  {
    id: 'F2',
    title: '轉入松智路側：炫光派對 → 史努比舞會',
    from: 'snoopy-disco',
    to: 'snoopy-ball',
    color: '#f59e0b',
    resource: '轉角往 Apple Store／威秀方向',
    desc: '由信義路與松智路轉角向北步入松智路側人行道，迎接《花生漫畫》好友共舞與巨大彩色五線譜翅膀燈飾的「史努比舞會」。',
  },
];
