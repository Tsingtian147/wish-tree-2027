/*
 * 新年祝福树 · 2D 场景构建
 * - buildBackgroundSVG(): 全屏手绘风背景（夜空、日出、雪山、村落、灯笼）
 * - buildTreeSVG():      祝福树主体（SVG 矢量），挂件由 share.js 动态挂载
 * - SLOTS / FILL_ORDER:  与后端 server.py 的 44 个槽位一一对应
 */
(function (global) {
  'use strict';

  const f = (n) => Math.round(n * 10) / 10;
  const INK = '#2c2338';

  /* ------------------------------------------------------------------ */
  /* 槽位与树冠几何                                                      */
  /* ------------------------------------------------------------------ */
  // 2D 树冠比例：比最初收窄了 20%，整体更修长；挂件位置与尺寸同步微调
  const TIERS = [
    { id: 0, top: 112, bottom: 250, hw: 90, lobes: 5, bands: [{ y: 204, size: 43, xs: [-29, 29] }] },
    { id: 1, top: 200, bottom: 372, hw: 142, lobes: 6, bands: [{ y: 284, size: 41, xs: [-35, 35] }, { y: 334, size: 48, xs: [-83, -29, 29, 83] }] },
    { id: 2, top: 315, bottom: 492, hw: 192, lobes: 6, bands: [{ y: 396, size: 45, xs: [-70, -24, 24, 70] }, { y: 456, size: 52, xs: [-123, -74, -25, 25, 74, 123] }] },
    { id: 3, top: 436, bottom: 610, hw: 232, lobes: 7, bands: [{ y: 508, size: 50, xs: [-93, -46, 0, 46, 93] }, { y: 572, size: 58, xs: [-157, -112, -67, -22, 22, 67, 112, 157] }] },
    { id: 4, top: 550, bottom: 696, hw: 251, lobes: 7, bands: [{ y: 618, size: 54, xs: [-106, -53, 0, 53, 106] }, { y: 662, size: 61, xs: [-179, -128, -77, -26, 26, 77, 128, 179] }] },
  ];

  const SLOTS = [];
  TIERS.forEach((tier) => {
    tier.bands.forEach((band, bandIndex) => {
      band.xs.forEach((dx, i) => {
        const id = SLOTS.length;
        const rot = (((id * 37 + 11) % 13) - 6) * 0.85;
        SLOTS.push({
          id,
          tier: tier.id,
          band: bandIndex,
          x: 300 + dx,
          y: band.y,
          size: band.size,
          rot,
          phase: ((id * 1.37) % 6.283),
          anchorY: band.y - band.size * 0.48,
        });
      });
    });
  });

  const FILL_ORDER = [
    13, 27, 5, 39, 0, 21, 16, 6, 34, 25, 10, 3,
    37, 30, 18, 41, 14, 8, 32, 2, 28, 43, 23, 9,
    40, 20, 1, 7, 15, 24, 35, 12, 31, 26, 42, 17,
    4, 29, 33, 19, 36, 22, 38, 11,
  ];

  function nextFreeSlot(usedSlots) {
    const used = new Set(usedSlots || []);
    for (const s of FILL_ORDER) {
      if (!used.has(s)) return s;
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* 通用图形小工具                                                      */
  /* ------------------------------------------------------------------ */
  function starPath(cx, cy, R, r, points = 5, rotDeg = -90) {
    const pts = [];
    for (let i = 0; i < points * 2; i++) {
      const rad = (rotDeg + (i * 180) / points) * Math.PI / 180;
      const rr = i % 2 === 0 ? R : r;
      pts.push(`${f(cx + Math.cos(rad) * rr)} ${f(cy + Math.sin(rad) * rr)}`);
    }
    return `M${pts.join(' L')} Z`;
  }

  function sparklePath(x, y, s, fill = '#ffe28a', opacity = 1, cls = '') {
    const k = s * 0.2;
    return `<path class="${cls}" d="M${f(x)} ${f(y - s)} Q${f(x + k)} ${f(y - k)} ${f(x + s)} ${f(y)} Q${f(x + k)} ${f(y + k)} ${f(x)} ${f(y + s)} Q${f(x - k)} ${f(y + k)} ${f(x - s)} ${f(y)} Q${f(x - k)} ${f(y - k)} ${f(x)} ${f(y - s)} Z" fill="${fill}" opacity="${opacity}"/>`;
  }

  function seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function cloud(x, y, s, fill, opacity) {
    return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${opacity}">
      <path d="M-104 22 C-126 22 -128 -4 -104 -8 C-100 -34 -64 -42 -44 -24 C-30 -56 18 -60 36 -28 C58 -44 94 -30 94 -6 C120 -8 128 22 102 24 Z" fill="${fill}"/>
      <path d="M-92 24 C-50 30 50 30 92 24" fill="none" stroke="#8fa7d9" stroke-width="3" stroke-linecap="round" opacity=".38"/>
    </g>`;
  }

  function bgFirework(cx, cy, r, opacity, delay) {
    const colors = ['#ffd76a', '#ff927e', '#82e2d5', '#fff1c9'];
    let out = '';
    for (let i = 0; i < 14; i++) {
      const a = (i * 360 / 14 + (i % 2 ? 5 : -3)) * Math.PI / 180;
      const len = r * (i % 3 === 0 ? 1 : 0.72);
      const r0 = r * 0.2;
      const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0;
      const x1 = cx + Math.cos(a) * len, y1 = cy + Math.sin(a) * len;
      const xt = cx + Math.cos(a) * (len + r * 0.09), yt = cy + Math.sin(a) * (len + r * 0.09);
      const col = colors[i % colors.length];
      out += `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke="${col}" stroke-width="${f(r * 0.028 + 1)}" stroke-linecap="round"/>`;
      out += `<circle cx="${f(xt)}" cy="${f(yt)}" r="${f(r * 0.052)}" fill="${col}"/>`;
    }
    out += `<circle cx="${cx}" cy="${cy}" r="${f(r * 0.085)}" fill="#fff1c9"/>`;
    return `<g class="bg-fw" style="animation-delay:${delay}s" opacity="${opacity}">${out}</g>`;
  }

  function pine(x, y, s, opacity = 1) {
    return `<g transform="translate(${x} ${y}) scale(${s})" opacity="${opacity}">
      <rect x="-6" y="-24" width="12" height="26" rx="3" fill="#5b3b2b" stroke="${INK}" stroke-width="3"/>
      <path d="M0 -138 L36 -82 L19 -82 L48 -36 L25 -36 L56 0 L-56 0 L-25 -36 L-48 -36 L-19 -82 L-36 -82 Z" fill="#1a5868" stroke="#102c42" stroke-width="4" stroke-linejoin="round"/>
      <path d="M0 -132 L24 -96 C13 -89 2 -91 -4 -97 C-10 -91 -17 -91 -24 -96 Z" fill="#f4f9ff" opacity=".95"/>
      <path d="M-36 -68 L-13 -48 C-4 -55 6 -55 14 -48 L36 -68 C25 -63 18 -65 12 -70 C2 -63 -10 -63 -20 -70 C-27 -65 -31 -66 -36 -68 Z" fill="#f4f9ff" opacity=".92"/>
      <path d="M-50 -22 L-24 -8 C-12 -14 12 -14 24 -8 L50 -22 C36 -16 26 -18 18 -24 C6 -16 -8 -16 -20 -24 C-28 -18 -38 -16 -50 -22 Z" fill="#f4f9ff" opacity=".9"/>
    </g>`;
  }

  function house(x, y, s, flip = 1) {
    return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
      <ellipse cx="0" cy="2" rx="96" ry="12" fill="#0e2148" opacity=".22"/>
      <!-- chimney smoke -->
      <path d="M46 -112 C36 -124 56 -132 46 -146 C42 -152 46 -156 50 -158" fill="none" stroke="#fff7e8" stroke-width="5" stroke-linecap="round" opacity=".55"/>
      <!-- body -->
      <rect x="-58" y="-64" width="116" height="66" rx="4" fill="#f2dfc2" stroke="${INK}" stroke-width="4.2"/>
      <rect x="-58" y="-64" width="116" height="10" fill="#c68657" stroke="${INK}" stroke-width="3"/>
      <path d="M-42 -8 V-30 M42 -8 V-30" stroke="#d9bd97" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      <!-- door -->
      <path d="M-14 -2 V-34 C-14 -47 14 -47 14 -34 V-2 Z" fill="#93402f" stroke="${INK}" stroke-width="3.6"/>
      <path d="M0 -2 V-40" stroke="#6c2c21" stroke-width="2.4"/>
      <circle cx="7" cy="-20" r="2.6" fill="#ffd36b"/>
      <!-- windows -->
      <rect x="-48" y="-48" width="24" height="23" rx="4" fill="#ffd47d" stroke="${INK}" stroke-width="3.4"/>
      <path d="M-36 -48 V-25 M-48 -36.5 H-24" stroke="${INK}" stroke-width="2.4" opacity=".75"/>
      <rect x="24" y="-48" width="24" height="23" rx="4" fill="#ffd47d" stroke="${INK}" stroke-width="3.4"/>
      <path d="M36 -48 V-25 M24 -36.5 H48" stroke="${INK}" stroke-width="2.4" opacity=".75"/>
      <!-- roof -->
      <path d="M-88 -60 C-66 -68 -48 -88 -36 -116 L36 -116 C48 -88 66 -68 88 -60 C70 -50 54 -52 42 -58 C20 -50 -20 -50 -42 -58 C-54 -52 -70 -50 -88 -60 Z" fill="#3d4d86" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/>
      <!-- snow on roof -->
      <path d="M-74 -66 C-56 -76 -44 -92 -34 -116 L-20 -124 C-14 -116 -8 -116 0 -124 C8 -116 14 -116 20 -124 L34 -116 C44 -92 56 -76 74 -66 C58 -61 48 -64 38 -70 C18 -62 -18 -62 -38 -70 C-48 -64 -58 -61 -74 -66 Z" fill="#f7fbff" stroke="#a9c4ea" stroke-width="2.2" stroke-linejoin="round"/>
      <!-- lantern under eave -->
      <path d="M-60 -59 V-50" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="-60" cy="-39" rx="9.5" ry="12" fill="#e94a3d" stroke="${INK}" stroke-width="3"/>
      <rect x="-65.5" y="-52" width="11" height="4.5" rx="2" fill="#ffd36b" stroke="${INK}" stroke-width="2"/>
      <rect x="-65.5" y="-31" width="11" height="4.5" rx="2" fill="#ffd36b" stroke="${INK}" stroke-width="2"/>
      <path d="M-60 -26 V-14 M-63 -26 L-65 -15 M-57 -26 L-55 -15" stroke="#ffd36b" stroke-width="2.4" stroke-linecap="round"/>
      <!-- snow pile at base -->
      <path d="M-70 4 C-48 -4 -22 -4 0 2 C24 -4 50 -4 72 4 C48 9 -48 9 -70 4 Z" fill="#f5faff" opacity=".95"/>
    </g>`;
  }

  function lanternPost(x, y, s) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
      <ellipse cx="0" cy="4" rx="34" ry="7" fill="#0e2148" opacity=".2"/>
      <rect x="-7" y="-150" width="14" height="154" rx="5" fill="#7a4d33" stroke="${INK}" stroke-width="3.8"/>
      <path d="M-7 -132 C-24 -132 -30 -140 -34 -150 L-34 -158" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
      <path d="M-7 -132 C-24 -132 -30 -140 -34 -150 L-34 -158" fill="none" stroke="#7a4d33" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M-36 -158 V-150" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <!-- snow on top -->
      <path d="M-12 -150 C-12 -162 12 -162 12 -150 C6 -145 -6 -145 -12 -150 Z" fill="#f5faff" stroke="#a9c4ea" stroke-width="2"/>
      <!-- lantern -->
      <ellipse cx="-34" cy="-124" rx="17" ry="21" fill="#e94a3d" stroke="${INK}" stroke-width="3.8"/>
      <path d="M-44 -134 C-49 -127 -49 -118 -44 -112 M-24 -134 C-19 -127 -19 -118 -24 -112" fill="none" stroke="#a51c26" stroke-width="2.2" opacity=".6"/>
      <rect x="-44" y="-148" width="20" height="7" rx="3.5" fill="#ffd36b" stroke="${INK}" stroke-width="2.8"/>
      <rect x="-44" y="-106" width="20" height="7" rx="3.5" fill="#ffd36b" stroke="${INK}" stroke-width="2.8"/>
      <path d="M-34 -99 V-82 M-39 -99 L-43 -82 M-29 -99 L-25 -82" stroke="#ffd36b" stroke-width="3.4" stroke-linecap="round"/>
      <ellipse cx="-34" cy="-124" rx="10" ry="10" fill="#ffd36b" opacity=".22"/>
    </g>`;
  }

  function fence(x1, x2, y, s = 1) {
    let out = `<g transform="translate(0 ${y}) scale(${s})">`;
    out += `<path d="M${x1} -14 H${x2} M${x1} -34 H${x2}" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`;
    out += `<path d="M${x1} -14 H${x2} M${x1} -34 H${x2}" stroke="#9a6a45" stroke-width="4.4" stroke-linecap="round"/>`;
    for (let x = x1 + 20; x <= x2 - 10; x += 62) {
      out += `<rect x="${x - 7}" y="-58" width="14" height="64" rx="5" fill="#8a5c3c" stroke="${INK}" stroke-width="3.6"/>`;
      out += `<path d="M${x - 12} -58 C${x - 12} -72 ${x + 12} -72 ${x + 12} -58 C${x + 6} -52 ${x - 6} -52 ${x - 12} -58 Z" fill="#f5faff" stroke="#a9c4ea" stroke-width="2"/>`;
    }
    out += '</g>';
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* 背景                                                                */
  /* ------------------------------------------------------------------ */
  function buildBackgroundSVG() {
    const rnd = seeded(20270101);
    let stars = '';
    for (let i = 0; i < 120; i++) {
      const x = rnd() * 1600;
      const y = rnd() * 660;
      const r = 0.8 + rnd() * 2.0;
      const o = 0.25 + rnd() * 0.65;
      stars += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#fff6dc" opacity="${f(o)}"/>`;
    }
    const bigStars = [[210, 120, 7], [470, 86, 5], [1130, 96, 6], [1400, 150, 8], [760, 150, 5], [960, 70, 4], [1280, 420, 4.5], [560, 250, 4]];
    bigStars.forEach(([x, y, s], i) => {
      stars += sparklePath(x, y, s, '#ffe9a8', 0.9, `twinkle tw${i % 3}`);
    });

    const snowSparkles = [];
    for (let i = 0; i < 46; i++) {
      const x = rnd() * 1600;
      const y = 900 + rnd() * 280;
      const s = 1.6 + rnd() * 2.2;
      snowSparkles.push(sparklePath(x, y, s, '#ffffff', 0.35 + rnd() * 0.4));
    }

    const farPeaks = [
      [300, 700, 318, 720, 306, 727, 300, 716, 288, 731, 276, 716],
      [470, 748, 486, 764, 476, 769, 470, 760, 460, 771, 451, 762],
      [660, 730, 680, 750, 668, 756, 660, 745, 648, 758, 638, 748],
      [860, 720, 880, 740, 868, 747, 860, 735, 848, 749, 838, 738],
      [1080, 690, 1102, 714, 1088, 721, 1080, 708, 1066, 723, 1054, 712],
      [1290, 710, 1310, 731, 1298, 738, 1290, 726, 1278, 740, 1266, 728],
      [1500, 740, 1516, 756, 1506, 762, 1500, 752, 1490, 764, 1481, 754],
    ].map((p) => `<path d="M${p[0]} ${p[1]} L${p[2]} ${p[3]} L${p[4]} ${p[5]} L${p[6]} ${p[7]} L${p[8]} ${p[9]} L${p[10]} ${p[11]} Z" fill="#eef5ff" opacity=".92"/>`).join('');

    const midPeaks = [
      [350, 842, 368, 862, 354, 868, 350, 856, 336, 870, 326, 860],
      [880, 862, 900, 882, 886, 888, 880, 876, 866, 890, 856, 880],
      [1160, 850, 1180, 870, 1166, 876, 1160, 864, 1146, 878, 1136, 868],
      [1440, 862, 1456, 878, 1446, 884, 1440, 874, 1430, 886, 1421, 876],
    ].map((p) => `<path d="M${p[0]} ${p[1]} L${p[2]} ${p[3]} L${p[4]} ${p[5]} L${p[6]} ${p[7]} L${p[8]} ${p[9]} L${p[10]} ${p[11]} Z" fill="#e3eeff" opacity=".8"/>`).join('');

    return `
<svg class="bg-svg" viewBox="0 0 1600 1200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bg-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#06122c"/>
      <stop offset="22%" stop-color="#0e1f49"/>
      <stop offset="45%" stop-color="#22336e"/>
      <stop offset="62%" stop-color="#454b8b"/>
      <stop offset="76%" stop-color="#8c669c"/>
      <stop offset="86%" stop-color="#d58f92"/>
      <stop offset="93%" stop-color="#f7b98c"/>
      <stop offset="100%" stop-color="#ffd7a1"/>
    </linearGradient>
    <radialGradient id="bg-sun-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fff0bd" stop-opacity=".95"/>
      <stop offset="28%" stop-color="#ffc97a" stop-opacity=".55"/>
      <stop offset="62%" stop-color="#ff9f7a" stop-opacity=".2"/>
      <stop offset="100%" stop-color="#ff9f7a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="bg-sun-disc" cx="45%" cy="42%" r="60%">
      <stop offset="0%" stop-color="#fffbe6"/>
      <stop offset="65%" stop-color="#ffe39a"/>
      <stop offset="100%" stop-color="#ffc26b"/>
    </radialGradient>
    <linearGradient id="bg-mtn-far" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#6e76b4"/>
      <stop offset="100%" stop-color="#454f8b"/>
    </linearGradient>
    <linearGradient id="bg-mtn-mid" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3d4c88"/>
      <stop offset="100%" stop-color="#28386d"/>
    </linearGradient>
    <linearGradient id="bg-ground" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#d6e4fb"/>
      <stop offset="45%" stop-color="#b7cdf0"/>
      <stop offset="100%" stop-color="#8aa6da"/>
    </linearGradient>
    <linearGradient id="bg-horizon-haze" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffd7a1" stop-opacity="0"/>
      <stop offset="70%" stop-color="#ffd7a1" stop-opacity=".38"/>
      <stop offset="100%" stop-color="#ffd7a1" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="bg-vignette" cx="50%" cy="46%" r="72%">
      <stop offset="55%" stop-color="#040b1e" stop-opacity="0"/>
      <stop offset="100%" stop-color="#040b1e" stop-opacity=".5"/>
    </radialGradient>
  </defs>

  <rect width="1600" height="1200" fill="url(#bg-sky)"/>
  <ellipse cx="590" cy="700" rx="460" ry="360" fill="url(#bg-sun-glow)"/>
  ${stars}

  <!-- 月亮 -->
  <g opacity=".92">
    <circle cx="1280" cy="188" r="62" fill="#ffe7a8" opacity=".14"/>
    <path d="M1298 142 C1268 150 1252 180 1262 208 C1272 236 1302 246 1326 232 C1296 234 1272 212 1270 186 C1268 168 1280 152 1298 142 Z" fill="#fff0c4"/>
    <circle cx="1246" cy="168" r="3" fill="#fff0c4" opacity=".8"/><circle cx="1310" cy="214" r="2.2" fill="#fff0c4" opacity=".7"/>
  </g>

  ${bgFirework(300, 286, 98, 0.62, 0)}
  ${bgFirework(1330, 270, 108, 0.62, -1.4)}
  ${bgFirework(560, 342, 56, 0.5, -2.2)}
  ${bgFirework(1040, 332, 62, 0.52, -0.7)}

  <!-- 云朵 -->
  ${cloud(250, 320, 1.18, '#d8e5ff', 0.5)}
  ${cloud(1340, 250, 1.25, '#d8e5ff', 0.45)}
  ${cloud(610, 396, 0.82, '#f1e7ff', 0.4)}
  ${cloud(1010, 444, 0.94, '#d8e5ff', 0.46)}
  ${cloud(120, 540, 0.95, '#f1e7ff', 0.32)}
  ${cloud(1480, 548, 0.95, '#d8e5ff', 0.38)}
  ${cloud(850, 330, 0.62, '#f6ecff', 0.3)}

  <!-- 日出 -->
  <g>
    <circle cx="590" cy="700" r="104" fill="#ffe7a6" opacity=".14"/>
    <circle cx="590" cy="700" r="82" fill="#ffe7a6" opacity=".16"/>
    <circle cx="590" cy="700" r="58" fill="url(#bg-sun-disc)"/>
    <circle cx="590" cy="700" r="58" fill="none" stroke="#fff6d8" stroke-width="3" opacity=".7"/>
  </g>

  <!-- 远山 -->
  <path d="M-20 930 L90 820 L170 860 L300 700 L390 800 L470 750 L560 832 L660 730 L760 820 L860 720 L950 800 L1080 690 L1180 790 L1290 710 L1390 800 L1500 740 L1620 840 L1620 1010 L-20 1010 Z" fill="url(#bg-mtn-far)"/>
  ${farPeaks}
  <rect x="-20" y="760" width="1640" height="210" fill="url(#bg-horizon-haze)"/>

  <!-- 中景山 -->
  <path d="M-20 966 L120 886 L220 924 L350 842 L480 912 L600 872 L730 932 L880 862 L1020 926 L1160 850 L1300 916 L1440 862 L1620 922 L1620 1020 L-20 1020 Z" fill="url(#bg-mtn-mid)"/>
  ${midPeaks}

  <!-- 雪地 -->
  <path d="M-20 918 C160 882 320 900 480 916 C640 932 760 896 900 901 C1060 906 1220 880 1380 896 C1480 905 1560 913 1620 918 L1620 1220 L-20 1220 Z" fill="url(#bg-ground)"/>
  <path d="M-20 986 C200 944 360 966 560 994 C760 1022 900 982 1080 986 C1280 990 1440 962 1620 986 L1620 1220 L-20 1220 Z" fill="#e7f0ff" opacity=".34"/>
  <path d="M-20 1094 C200 1052 420 1082 620 1102 C840 1122 1040 1072 1240 1082 C1400 1090 1520 1102 1620 1112 L1620 1220 L-20 1220 Z" fill="#6f8fca" opacity=".3"/>
  <path d="M-20 1040 C120 1024 260 1032 380 1048" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".32"/>
  <path d="M1220 1048 C1340 1034 1480 1038 1620 1052" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".28"/>
  ${snowSparkles.join('')}

  <!-- 两侧松树 -->
  ${pine(210, 936, 1.05)}
  ${pine(310, 964, 0.7)}
  ${pine(1420, 944, 1.05)}
  ${pine(1510, 972, 0.72)}
  ${pine(960, 934, 0.58)}
  ${pine(690, 946, 0.5)}

  <!-- 村落 -->
  ${house(1120, 920, 1.06, 1)}
  ${house(430, 932, 0.8, -1)}
  <!-- 灯笼柱 -->
  ${lanternPost(540, 952, 0.78)}
  ${lanternPost(1070, 952, 0.78)}
  ${lanternPost(140, 966, 1.0)}
  ${lanternPost(1478, 972, 1.0)}
  ${fence(150, 380, 984, 0.92)}
  ${fence(1230, 1460, 990, 0.92)}

  <rect width="1600" height="1200" fill="url(#bg-vignette)"/>
</svg>`;
  }

  /* ------------------------------------------------------------------ */
  /* 祝福树                                                              */
  /* ------------------------------------------------------------------ */
  function tierPaths(tier) {
    const { top, bottom, hw, lobes, id } = tier;
    const edgeY = bottom - 10;
    const xR = 300 + hw;
    const step = (2 * hw) / lobes;
    let path = `M300 ${top} C${f(300 + hw * 0.16)} ${top + 24} ${f(300 + hw * 0.7)} ${f(bottom - 52)} ${f(xR)} ${edgeY}`;
    const snowParts = [];
    const dollops = [];
    let curX = xR;
    let curY = edgeY;
    for (let i = 0; i < lobes; i++) {
      const nx = xR - step * (i + 1);
      const ny = edgeY + Math.sin((i + 1) * 1.9 + id) * 2.2 + (i === lobes - 1 ? 3 : 0);
      const midX = (curX + nx) / 2;
      const dip = bottom + 15 + Math.sin(i * 2.1 + id * 0.7) * 3.2;
      path += ` C${f(curX - step * 0.2)} ${f(dip)} ${f(nx + step * 0.2)} ${f(dip)} ${f(nx)} ${f(ny)}`;
      const sTop = bottom - 9 + Math.sin(i * 1.7 + id) * 2;
      snowParts.push(
        `M${f(curX + 1)} ${f(curY - 2)} ` +
        `C${f(curX - step * 0.12)} ${f(sTop - 5)} ${f(curX - step * 0.34)} ${f(sTop - 8)} ${f(midX + step * 0.16)} ${f(sTop - 2)} ` +
        `C${f(midX + step * 0.02)} ${f(sTop - 8)} ${f(midX - step * 0.16)} ${f(sTop - 8)} ${f(midX - step * 0.28)} ${f(sTop - 3)} ` +
        `C${f(nx + step * 0.34)} ${f(sTop - 7)} ${f(nx + step * 0.12)} ${f(sTop - 4)} ${f(nx - 1)} ${f(ny - 2)} ` +
        `L${f(nx - 1)} ${f(ny + 4)} ` +
        `C${f(nx + step * 0.24)} ${f(bottom + 16)} ${f(curX - step * 0.24)} ${f(bottom + 16)} ${f(curX + 1)} ${f(curY + 4)} Z`
      );
      // 雪团子：每隔一个叶瓣挂一小团雪
      if (i % 2 === (id % 2)) {
        const rr = step * 0.145;
        dollops.push(`<ellipse cx="${f(midX)}" cy="${f(bottom + 9 + Math.sin(i + id) * 2)}" rx="${f(rr)}" ry="${f(rr * 0.46)}" fill="#f8fbff" stroke="#9db9e2" stroke-width="1.8"/>`);
      }
      curX = nx;
      curY = ny;
    }
    path += ` C${f(300 - hw * 0.7)} ${f(bottom - 52)} ${f(300 - hw * 0.16)} ${top + 24} 300 ${top} Z`;
    return { path, snow: snowParts.join(' '), dollops: dollops.join(''), step, lobes };
  }

  function tierInnerBranches(tier) {
    const { top, bottom, hw, id } = tier;
    const h = bottom - top;
    const lines = [];
    // 三条手绘枝脉
    lines.push(`<path d="M300 ${f(top + h * 0.34)} C${f(300 - hw * 0.2)} ${f(top + h * 0.56)} ${f(300 - hw * 0.46)} ${f(top + h * 0.74)} ${f(300 - hw * 0.74)} ${f(bottom - 26)}" fill="none" stroke="#7ce6d2" stroke-width="3.2" stroke-linecap="round" opacity=".2"/>`);
    lines.push(`<path d="M300 ${f(top + h * 0.34)} C${f(300 + hw * 0.2)} ${f(top + h * 0.56)} ${f(300 + hw * 0.46)} ${f(top + h * 0.74)} ${f(300 + hw * 0.74)} ${f(bottom - 26)}" fill="none" stroke="#063347" stroke-width="3.4" stroke-linecap="round" opacity=".3"/>`);
    lines.push(`<path d="M${f(300 - hw * 0.28)} ${f(top + h * 0.66)} C${f(300 - hw * 0.36)} ${f(top + h * 0.78)} ${f(300 - hw * 0.42)} ${f(bottom - 38)} ${f(300 - hw * 0.46)} ${f(bottom - 22)}" fill="none" stroke="#063347" stroke-width="2.8" stroke-linecap="round" opacity=".26"/>`);
    lines.push(`<path d="M${f(300 + hw * 0.3)} ${f(top + h * 0.68)} C${f(300 + hw * 0.38)} ${f(top + h * 0.8)} ${f(300 + hw * 0.44)} ${f(bottom - 38)} ${f(300 + hw * 0.5)} ${f(bottom - 22)}" fill="none" stroke="#7ce6d2" stroke-width="2.8" stroke-linecap="round" opacity=".18"/>`);
    return lines.join('');
  }

  function tierLights(tier) {
    const { top, bottom, hw, id } = tier;
    const h = bottom - top;
    const rnd = seeded(900 + id * 31);
    const out = [];
    const count = 5 + id;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.4 + rnd() * 0.4) / count;
      const x = 300 - hw * 0.82 + u * hw * 1.64;
      const y = top + h * (0.42 + rnd() * 0.42);
      const delay = -(rnd() * 4).toFixed(2);
      const r = 2.2 + rnd() * 1.2;
      out.push(`<g class="twinkle" style="animation-delay:${delay}s"><circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 3.2)}" fill="url(#tree-light-glow)" opacity=".55"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#fff3b8"/></g>`);
    }
    return out.join('');
  }

  function buildTreeSVG() {
    const tiersSvg = TIERS.slice().reverse().map((tier, idx) => {
      const { path, snow, dollops } = tierPaths(tier);
      return `
      <g class="tree-tier">
        <path d="${path}" transform="translate(0 13)" fill="#052a40" opacity=".5"/>
        <path d="${path}" fill="url(#tree-fol-${tier.id % 3})" stroke="#072d43" stroke-width="4.6" stroke-linejoin="round"/>
        ${tierInnerBranches(tier)}
        <path d="${snow}" fill="url(#tree-snow)" stroke="#375b84" stroke-width="1.7" stroke-linejoin="round" opacity=".98"/>
        ${dollops}
        ${tierLights(tier)}
      </g>`;
    }).join('');

    const topper = starPath(300, 80, 28, 13);
    const topperSmall = starPath(300, 80, 19, 9);
    const rnd = seeded(77);
    let sparkles = '';
    const sp = [[238, 86, 6], [366, 106, 5], [214, 158, 4], [390, 176, 4.5], [258, 44, 4], [342, 40, 3.6]];
    sp.forEach(([x, y, s], i) => {
      sparkles += sparklePath(x, y, s, '#ffe9a8', 0.9, `twinkle tw${i % 3}`);
    });

    let lights = '';
    for (let i = 0; i < 16; i++) {
      const x = 90 + rnd() * 420;
      const y = 150 + rnd() * 480;
      const s = 2.6 + rnd() * 2.4;
      const delay = -(rnd() * 4).toFixed(2);
      lights += `<g class="twinkle" style="animation-delay:${delay}s" opacity="${f(0.55 + rnd() * 0.35)}">${sparklePath(x, y, s, '#fff0b8', 1)}</g>`;
    }

    return `
<svg id="tree2d" class="tree-svg" viewBox="0 0 600 780" preserveAspectRatio="xMidYMid meet" role="img" aria-label="挂满新年祝福的祝福树">
  <defs>
    <radialGradient id="tree-halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffe4a0" stop-opacity=".42"/>
      <stop offset="48%" stop-color="#6fd6c6" stop-opacity=".2"/>
      <stop offset="100%" stop-color="#6fd6c6" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="tree-star-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffe9a6" stop-opacity=".95"/>
      <stop offset="45%" stop-color="#ffcf6b" stop-opacity=".45"/>
      <stop offset="100%" stop-color="#ffcf6b" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="tree-star-gold" cx="38%" cy="30%" r="80%">
      <stop offset="0%" stop-color="#fff5b0"/>
      <stop offset="55%" stop-color="#ffd052"/>
      <stop offset="100%" stop-color="#f09a2e"/>
    </radialGradient>
    <radialGradient id="tree-light-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffe9a0" stop-opacity=".95"/>
      <stop offset="100%" stop-color="#ffe9a0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="tree-fol-0" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0a4256"/>
      <stop offset="48%" stop-color="#146e7a"/>
      <stop offset="100%" stop-color="#27a39b"/>
    </linearGradient>
    <linearGradient id="tree-fol-1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0c4a5b"/>
      <stop offset="50%" stop-color="#187d82"/>
      <stop offset="100%" stop-color="#32b3a5"/>
    </linearGradient>
    <linearGradient id="tree-fol-2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#093d52"/>
      <stop offset="52%" stop-color="#116572"/>
      <stop offset="100%" stop-color="#20948f"/>
    </linearGradient>
    <linearGradient id="tree-snow" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="65%" stop-color="#eef5ff"/>
      <stop offset="100%" stop-color="#cbdcf6"/>
    </linearGradient>
    <linearGradient id="tree-trunk" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#5a3626"/>
      <stop offset="45%" stop-color="#8a5839"/>
      <stop offset="100%" stop-color="#4b2b1f"/>
    </linearGradient>
    <radialGradient id="tree-mound" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="70%" stop-color="#dce9fc"/>
      <stop offset="100%" stop-color="#a9c3e8"/>
    </radialGradient>
    <filter id="tree-rough" x="-6%" y="-4%" width="112%" height="108%">
      <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" seed="11" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="4.2" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>

  <!-- 树后柔光 -->
  <ellipse cx="300" cy="430" rx="244" ry="330" fill="url(#tree-halo)"/>

  <!-- 雪地与树影 -->
  <ellipse cx="300" cy="746" rx="188" ry="26" fill="#eaf2ff" opacity=".55"/>
  <ellipse cx="300" cy="742" rx="126" ry="17" fill="#122b57" opacity=".28"/>

  <!-- 树干 -->
  <g>
    <path d="M278 676 C281 708 275 728 262 746 C283 753 317 753 338 746 C325 728 319 708 322 676 Z" fill="url(#tree-trunk)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M291 700 C289 718 286 730 279 741 M310 700 C312 718 315 730 321 741" fill="none" stroke="#3e2419" stroke-width="3.2" stroke-linecap="round" opacity=".7"/>
  </g>

  <!-- 树冠：从下往上叠 -->
  <g filter="url(#tree-rough)">
    ${tiersSvg}
  </g>

  <!-- 树顶星 -->
  <g class="tree-topper">
    <circle cx="300" cy="80" r="72" fill="url(#tree-star-glow)" class="topper-glow"/>
    <circle cx="300" cy="80" r="42" fill="none" stroke="#ffe7a6" stroke-width="2.4" stroke-dasharray="2 9" stroke-linecap="round" opacity=".7" class="topper-ring"/>
    <path d="${topper}" fill="url(#tree-star-gold)" stroke="${INK}" stroke-width="4.4" stroke-linejoin="round"/>
    <path d="${topperSmall}" fill="none" stroke="#fff6c8" stroke-width="2.2" opacity=".7"/>
    <path d="M300 58 L303 70" fill="none" stroke="#fffbe2" stroke-width="3.4" stroke-linecap="round" opacity=".85"/>
  </g>
  ${sparkles}

  <!-- 树上的小闪光 -->
  ${lights}

  <!-- 树干上的红丝带 -->
  <g transform="translate(300 708)">
    <path d="M0 0 C-18 -19 -42 -17 -44 -2 C-42 13 -18 11 0 0 Z" fill="#e84a3d" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round"/>
    <path d="M0 0 C18 -19 42 -17 44 -2 C42 13 18 11 0 0 Z" fill="#e84a3d" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round"/>
    <path d="M-5 5 C-14 20 -18 29 -24 40 M5 5 C14 20 18 29 24 40" fill="none" stroke="${INK}" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M-5 5 C-14 20 -18 29 -24 40 M5 5 C14 20 18 29 24 40" fill="none" stroke="#e84a3d" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="0" cy="0" r="8" fill="#ffd36b" stroke="${INK}" stroke-width="3.4"/>
  </g>

  <!-- 动态挂件层（share.js 渲染） -->
  <g id="ornLayer2d"></g>
  <g id="slotMarker2d"></g>

  <!-- 前景雪堆 -->
  <path d="M112 758 C178 739 238 743 300 745 C362 743 422 739 488 758 C422 773 178 773 112 758 Z" fill="url(#tree-mound)" opacity=".92"/>
  <path d="M144 760 C204 750 254 751 300 751 C346 751 396 750 456 760" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
</svg>`;
  }

  global.WishScene = {
    SLOTS,
    FILL_ORDER,
    CAPACITY: SLOTS.length,
    TIERS,
    nextFreeSlot,
    buildBackgroundSVG,
    buildTreeSVG,
    starPath,
    sparklePath,
  };
})(window);
