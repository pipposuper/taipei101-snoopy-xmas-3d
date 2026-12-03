// Taipei 101 Outdoor "Snoopy《夢想樂章》" Christmas Lights 3D Guide
// Faithfully modeled after the 3 official 1F outdoor installations (2026/12/2 – 2027/3/2)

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
    subtitle: '金色圓頂涼亭 × 白色三角鋼琴 × 金色噴泉與豎琴',
    district: '1F 戶外人行道・信義路側',
    category: '信義路側',
    q: -1,
    r: 0,
    accentColor: '#eab308',
    deckColor: '#f6ebd4',
    transit: '台北 101 購物中心 1F 信義路側人行道（免費參觀）',
    summary:
      '以中央白色三角鋼琴向音樂神童謝勒德致敬！整座造景打造如歐風皇家音樂會般的「金色雕花圓頂涼亭」，史努比坐在鋼琴上吹奏金色薩克斯風、糊塗塌客在旁伴舞，琴前特別預留空琴椅讓你坐下與史努比拍出「四手聯彈」互動合照；一旁更串聯金色噴泉池與音符環繞的金色豎琴造景！',
    items: [
      {
        title: '走進金色涼亭 × 空琴椅互動合照',
        tag: '必拍亮點',
        desc: '坐上純白三角鋼琴前的琴椅，就能與鋼琴上吹薩克斯風的史努比、糊塗塌客化身音樂會主角。',
      },
      {
        title: '金色雕花圓頂 × 流動五線譜燈海',
        tag: '香檳金夜景',
        desc: '細緻金色圓頂與花紋立柱纏繞滿滿暖金燈串，穹頂內懸浮流動金色五線譜，華麗度破表。',
      },
      {
        title: '金色噴泉池與音符環繞豎琴',
        tag: '延伸造景',
        desc: '沿金色階梯與欄杆延伸至右側平台，設有層疊金色噴泉與音符環繞的發光豎琴。',
      },
    ],
  },
  {
    id: 'snoopy-disco',
    num: '02',
    name: '史努比的炫光派對',
    subtitle: '銀色鏡面菱形舞台 × 巨型復古音響 × 四顆迪斯可鏡球',
    district: '1F 戶外人行道・信義路側',
    category: '信義路側',
    q: 0,
    r: 0,
    accentColor: '#ec4899',
    deckColor: '#261f36',
    transit: '台北 101 購物中心 1F 信義路側人行道（免費參觀）',
    summary:
      '以復古迪斯可與美式街頭文化為靈感！銀色鏡面菱形舞台鑲嵌耀眼桃紅霓虹燈條，後方矗立巨型銀色復古手提音響（粉藍雙霓虹喇叭、彩虹等化器、閃電與黑膠唱片霓虹），左右擺放四顆閃耀迪斯可鏡球；戴耳機、腳踩紅黑溜冰鞋的史努比與糊塗塌客在舞台中央活力起舞！',
    items: [
      {
        title: '巨型銀色復古手提音響 × 彩虹等化器',
        tag: '街頭潮流',
        desc: '粉紅與冰藍霓虹喇叭環搭配彩虹頻譜燈條，背後延伸出大黑膠唱片、黃藍閃電與放射霓虹管。',
      },
      {
        title: '耳機溜冰史努比 × 糊塗塌客雙主角',
        tag: '動感萌主',
        desc: '史努比戴黑黃耳機、踩紅黑黃輪溜冰鞋俏皮滑行，與身旁的糊塗塌客一起炒熱信義街頭。',
      },
      {
        title: '粉紅霓虹鏡面菱形舞台 × 四顆鏡球',
        tag: '復古迪斯可',
        desc: '銀色鏡面地板倒映滿地霓虹光彩，左右各兩顆大小迪斯可鏡球搭配彩虹小拱門超好拍。',
      },
    ],
  },
  {
    id: 'snoopy-ball',
    num: '03',
    name: '史努比舞會',
    subtitle: '金色愛心光芒拱門 × 花生五位好友 × 彩色五線譜翅膀',
    district: '1F 戶外人行道・松智路側（靠近 Apple Store 與威秀方向）',
    category: '松智路側',
    q: 1,
    r: -1,
    accentColor: '#f59e0b',
    deckColor: '#f7ecd8',
    transit: '台北 101 購物中心 1F 松智路側（靠近 Apple Store 與威秀方向）',
    summary:
      '以「Snoopy’s Happy Dance」為主題的華麗開闊舞台！史努比站在中央圓形金台快樂起舞，與彈奏紅鋼琴的謝勒德、綠洋裝露西、查理布朗與奈勒斯齊聚同樂；背後綻放金色台北 101 輪廓、金色愛心與星辰光芒拱門，兩側展開巨大的五彩五線譜翅膀與金色高音譜號！',
    items: [
      {
        title: '金色愛心 × 台北 101 光芒星辰拱門',
        tag: '松智路地標',
        desc: '舞台中央背景結合發光台北 101 輪廓、大型金色愛心與放射星辰光束，夜晚氣勢非凡。',
      },
      {
        title: '花生漫畫五位經典角色齊聚',
        tag: 'Snoopy’s Happy Dance',
        desc: '由左至右集結紅鋼琴謝勒德、綠洋裝露西、中央起舞的史努比、查理布朗與奈勒斯。',
      },
      {
        title: '巨型五彩五線譜雙翼 × 高音譜號',
        tag: '360° 絕美燈飾',
        desc: '藍、綠、黃、橘、紅五色彩光五線譜如翅膀向左右延展並點綴高音譜號，怎麼拍都華麗。',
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
    desc: '從「史努比與明日之星」金色涼亭鋼琴與噴泉豎琴出發，沿 1F 信義路人行道往東漫步，立即進入霓虹閃耀的「史努比的炫光派對」。',
  },
  {
    id: 'F2',
    title: '轉入松智路側：炫光派對 → 史努比舞會',
    from: 'snoopy-disco',
    to: 'snoopy-ball',
    color: '#f59e0b',
    resource: '轉角往 Apple Store／威秀方向',
    desc: '由信義路與松智路轉角向北步入松智路側人行道，欣賞「史努比舞會」金色愛心光芒拱門與五彩五線譜大翅膀。',
  },
];
