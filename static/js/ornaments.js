/*
 * 新年祝福树 · 挂件图鉴
 * 所有挂件都是手绘风矢量图形（SVG），同时供 2D 祝福树、3D 贴图与后台清单复用。
 */
(function (global) {
  'use strict';

  const INK = '#2c2338';

  function ring(cy = 9.5, cx = 60) {
    return `<circle cx="${cx}" cy="${cy}" r="5" fill="#ffd36b" stroke="${INK}" stroke-width="3"/>` +
      `<path d="M${cx - 2.2} ${cy - 1.8} Q${cx - 1} ${cy - 3.6} ${cx + 1.4} ${cy - 3.4}" fill="none" stroke="#fff7dc" stroke-width="1.6" stroke-linecap="round"/>`;
  }

  function sparkle(x, y, s, fill = '#ffe28a', opacity = 1) {
    const k = Number((s * 0.2).toFixed(2));
    return `<path d="M${x} ${y - s} Q${x + k} ${y - k} ${x + s} ${y} Q${x + k} ${y + k} ${x} ${y + s} Q${x - k} ${y + k} ${x - s} ${y} Q${x - k} ${y - k} ${x} ${y - s} Z" fill="${fill}" opacity="${opacity}"/>`;
  }

  function steam(d, color = '#fff7e6') {
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" opacity=".16"/>` +
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
  }

  function petalFlower(x, y, r = 4.2, fill = '#ffb737', stroke = '#7c421d') {
    const c = r * 1.02;
    return `<g>
      <circle cx="${x - c}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>
      <circle cx="${x + c}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>
      <circle cx="${x}" cy="${y - c}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>
      <circle cx="${x}" cy="${y + c}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>
      <circle cx="${x}" cy="${y}" r="${r * 0.9}" fill="${fill}"/>
      <circle cx="${x}" cy="${y}" r="${r * 0.42}" fill="#b6541c"/>
    </g>`;
  }

  /* ------------------------------------------------------------------ */
  /* 1. 火锅                                                             */
  /* ------------------------------------------------------------------ */
  const hotpot = `
    <defs>
      <radialGradient id="orn-hotpot-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffb15c" stop-opacity=".75"/>
        <stop offset="100%" stop-color="#ffb15c" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="orn-hotpot-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f4704e"/>
        <stop offset="100%" stop-color="#c42f2c"/>
      </linearGradient>
      <linearGradient id="orn-hotpot-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffe596"/>
        <stop offset="100%" stop-color="#f0ab3c"/>
      </linearGradient>
    </defs>
    <ellipse cx="60" cy="72" rx="48" ry="38" fill="url(#orn-hotpot-glow)"/>
    ${steam('M36 52 C27 44 39 38 33 27 C30 22 33 19 36 17')}
    ${steam('M84 52 C93 44 81 38 87 27 C90 22 87 19 84 17')}
    ${steam('M60 50 C54 42 66 36 60 26', '#fff1d8')}
    <!-- handles -->
    <path d="M25 72 C10 70 9 86 25 88" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M25 72 C10 70 9 86 25 88" fill="none" stroke="#ffd36b" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M95 72 C110 70 111 86 95 88" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
    <path d="M95 72 C110 70 111 86 95 88" fill="none" stroke="#ffd36b" stroke-width="3.2" stroke-linecap="round"/>
    <!-- ingredients peeking out -->
    <ellipse cx="60" cy="57" rx="37" ry="11" fill="#ffb347" stroke="${INK}" stroke-width="3.4"/>
    <path d="M29 57 C36 52 46 52 52 56 C44 61 34 61 29 57 Z" fill="#e8483a" opacity=".85"/>
    <path d="M70 58 C78 52 90 53 93 58 C86 63 76 63 70 58 Z" fill="#e8483a" opacity=".8"/>
    <!-- mushroom -->
    <rect x="45" y="44" width="8" height="12" rx="4" fill="#fff1d6" stroke="${INK}" stroke-width="3"/>
    <path d="M37 47 C37 34 61 34 61 47 Z" fill="#b5653a" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
    <circle cx="45" cy="42" r="2.2" fill="#ffd9a8" opacity=".9"/>
    <!-- lotus root -->
    <circle cx="75" cy="48" r="10" fill="#fff0cf" stroke="${INK}" stroke-width="3"/>
    <circle cx="71.5" cy="44.5" r="2" fill="#c98a4e"/><circle cx="78.5" cy="44.5" r="2" fill="#c98a4e"/>
    <circle cx="71.5" cy="51.5" r="2" fill="#c98a4e"/><circle cx="78.5" cy="51.5" r="2" fill="#c98a4e"/>
    <!-- greens -->
    <path d="M62 48 C64 41 72 40 74 45 C70 49 65 50 62 48 Z" fill="#58b06c" stroke="${INK}" stroke-width="2.6"/>
    <!-- rim -->
    <rect x="18" y="56" width="84" height="12" rx="6" fill="url(#orn-hotpot-gold)" stroke="${INK}" stroke-width="4"/>
    <path d="M27 60 H50" stroke="#fff3c4" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>
    <!-- pot body -->
    <path d="M24 66 C25 87 33 100 44 103 L76 103 C87 100 95 87 96 66 Z" fill="url(#orn-hotpot-body)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M33 72 C34 85 39 94 46 97" fill="none" stroke="#ff9d7d" stroke-width="4" stroke-linecap="round" opacity=".7"/>
    <!-- cute face -->
    <ellipse cx="48" cy="83" rx="2.8" ry="3.8" fill="${INK}"/><circle cx="47.2" cy="81.7" r="1" fill="#fff"/>
    <ellipse cx="72" cy="83" rx="2.8" ry="3.8" fill="${INK}"/><circle cx="71.2" cy="81.7" r="1" fill="#fff"/>
    <path d="M54 89 Q60 95 66 89" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <ellipse cx="39.5" cy="90" rx="5" ry="3" fill="#ffb29a" opacity=".8"/>
    <ellipse cx="80.5" cy="90" rx="5" ry="3" fill="#ffb29a" opacity=".8"/>
    ${sparkle(99, 44, 5, '#ffe28a', 0.95)}
    ${ring()}
  `;

  /* ------------------------------------------------------------------ */
  /* 2. 红灯笼                                                           */
  /* ------------------------------------------------------------------ */
  const lantern = `
    <defs>
      <radialGradient id="orn-lantern-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffcf6b" stop-opacity=".65"/>
        <stop offset="100%" stop-color="#ffcf6b" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="orn-lantern-body" cx="38%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#ff7a58"/>
        <stop offset="55%" stop-color="#eb4338"/>
        <stop offset="100%" stop-color="#b9202a"/>
      </radialGradient>
      <linearGradient id="orn-lantern-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffeaa6"/>
        <stop offset="100%" stop-color="#e9a531"/>
      </linearGradient>
    </defs>
    <circle cx="60" cy="58" r="50" fill="url(#orn-lantern-glow)"/>
    ${ring()}
    <path d="M60 15 V22" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <rect x="42" y="21" width="36" height="9" rx="4.5" fill="url(#orn-lantern-gold)" stroke="${INK}" stroke-width="3.6"/>
    <!-- body -->
    <ellipse cx="60" cy="58" rx="31" ry="29" fill="url(#orn-lantern-body)" stroke="${INK}" stroke-width="4"/>
    <path d="M43 36 C32 47 32 69 43 80" fill="none" stroke="#a51c26" stroke-width="2.8" stroke-linecap="round" opacity=".65"/>
    <path d="M77 36 C88 47 88 69 77 80" fill="none" stroke="#a51c26" stroke-width="2.8" stroke-linecap="round" opacity=".65"/>
    <path d="M60 30 C52 42 52 74 60 86" fill="none" stroke="#ffb27f" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>
    <path d="M43 43 C38 48 36 54 36 60" fill="none" stroke="#ffb59a" stroke-width="4" stroke-linecap="round" opacity=".75"/>
    <!-- gold medallion -->
    <circle cx="60" cy="58" r="12" fill="url(#orn-lantern-gold)" stroke="${INK}" stroke-width="3.2"/>
    <path d="M60 50.5 L62.5 55.6 L68 56.4 L64 60.3 L65 65.8 L60 63.1 L55 65.8 L56 60.3 L52 56.4 L57.5 55.6 Z" fill="#c1272b"/>
    <!-- bottom cap + tassel -->
    <rect x="44" y="84" width="32" height="8" rx="4" fill="url(#orn-lantern-gold)" stroke="${INK}" stroke-width="3.6"/>
    <circle cx="60" cy="96" r="4.6" fill="#ffd36b" stroke="${INK}" stroke-width="3"/>
    <path d="M52 100 L68 100 L71 116 L60 112 L49 116 Z" fill="#ea4a3e" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M56 103 L54 111 M60 103 V111 M64 103 L66 111" stroke="#ffd36b" stroke-width="2" stroke-linecap="round" opacity=".85"/>
    ${sparkle(98, 36, 5, '#ffe28a', 0.9)}
    ${sparkle(22, 50, 4, '#ffe28a', 0.75)}
  `;

  /* ------------------------------------------------------------------ */
  /* 3. 元宝饺                                                           */
  /* ------------------------------------------------------------------ */
  const dumpling = `
    <defs>
      <linearGradient id="orn-dumpling-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff8e6"/>
        <stop offset="100%" stop-color="#eccf9f"/>
      </linearGradient>
      <radialGradient id="orn-dumpling-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffe8b0" stop-opacity=".45"/>
        <stop offset="100%" stop-color="#ffe8b0" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="72" rx="48" ry="38" fill="url(#orn-dumpling-glow)"/>
    ${ring()}
    ${steam('M28 50 C21 42 32 36 26 26')}
    ${steam('M92 50 C99 42 88 36 94 26')}
    <!-- plump body -->
    <path d="M14 73 C15 53 33 41 60 41 C87 41 105 53 106 73 C103 92 84 102 60 102 C36 102 17 92 14 73 Z" fill="url(#orn-dumpling-body)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <!-- ruffled pleats -->
    <path d="M24 58 C26 48 34 42 42 42" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M38 46 C41 51 46 53 50 52" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M51 41 C52 47 55 51 60 52" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M69 41 C68 47 65 51 60 52" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M82 46 C79 51 74 53 70 52" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M96 58 C94 48 86 42 78 42" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M24 70 C26 63 30 59 36 57" fill="none" stroke="#fffdf6" stroke-width="3.4" stroke-linecap="round" opacity=".9"/>
    <!-- face -->
    <ellipse cx="48" cy="77" rx="2.9" ry="4" fill="${INK}"/><circle cx="47.2" cy="75.6" r="1.05" fill="#fff"/>
    <ellipse cx="72" cy="77" rx="2.9" ry="4" fill="${INK}"/><circle cx="71.2" cy="75.6" r="1.05" fill="#fff"/>
    <path d="M54 84 Q60 90 66 84" fill="none" stroke="${INK}" stroke-width="3.3" stroke-linecap="round"/>
    <ellipse cx="38" cy="85" rx="5.2" ry="3.1" fill="#ff9f8d" opacity=".8"/>
    <ellipse cx="82" cy="85" rx="5.2" ry="3.1" fill="#ff9f8d" opacity=".8"/>
    ${sparkle(99, 38, 5, '#ffe28a', 0.95)}
  `;

  /* ------------------------------------------------------------------ */
  /* 4. 小烟花                                                           */
  /* ------------------------------------------------------------------ */
  const fireworkRays = (() => {
    const cx = 60, cy = 64;
    const colors = ['#ffd166', '#ff7a68', '#6bdccf', '#fff1c9'];
    const lens = [27, 31, 26, 34, 27, 31, 26, 34, 27, 31, 26, 34];
    let out = '';
    for (let i = 0; i < 12; i++) {
      const a = i * 30;
      const len = lens[i];
      const col = colors[i % colors.length];
      const r0 = 13;
      const r1 = len;
      const tip = r1 + 5;
      out += `<g transform="rotate(${a} ${cx} ${cy})">
        <line x1="${cx}" y1="${cy - r0}" x2="${cx}" y2="${cy - r1}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
        <line x1="${cx}" y1="${cy - r0}" x2="${cx}" y2="${cy - r1}" stroke="${col}" stroke-width="3.4" stroke-linecap="round"/>
        <circle cx="${cx}" cy="${cy - tip}" r="4.4" fill="${col}" stroke="${INK}" stroke-width="2.8"/>
      </g>`;
    }
    return out;
  })();

  const firework = `
    <defs>
      <radialGradient id="orn-firework-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffcf70" stop-opacity=".55"/>
        <stop offset="100%" stop-color="#ffcf70" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="orn-firework-gold" cx="40%" cy="35%" r="75%">
        <stop offset="0%" stop-color="#fff1a8"/>
        <stop offset="100%" stop-color="#f6ad32"/>
      </radialGradient>
    </defs>
    <circle cx="60" cy="64" r="50" fill="url(#orn-firework-glow)"/>
    ${ring()}
    <path d="M60 15 V24" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    ${fireworkRays}
    <circle cx="60" cy="64" r="10.5" fill="url(#orn-firework-gold)" stroke="${INK}" stroke-width="3.6"/>
    <path d="M60 56.8 L62.5 61.5 L67.5 64 L62.5 66.5 L60 71.2 L57.5 66.5 L52.5 64 L57.5 61.5 Z" fill="#e8493c"/>
    ${sparkle(100, 40, 4.5, '#ffe28a', 0.9)}
    ${sparkle(20, 42, 4, '#ffe28a', 0.8)}
  `;

  /* ------------------------------------------------------------------ */
  /* 5. 锦鲤                                                             */
  /* ------------------------------------------------------------------ */
  const koi = `
    <defs>
      <linearGradient id="orn-koi-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffa85c"/>
        <stop offset="55%" stop-color="#f76a45"/>
        <stop offset="100%" stop-color="#dd3f32"/>
      </linearGradient>
      <linearGradient id="orn-koi-tail" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffd08a"/>
        <stop offset="100%" stop-color="#ff7b52"/>
      </linearGradient>
      <linearGradient id="orn-koi-fin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffe9ad"/>
        <stop offset="100%" stop-color="#ffab5e"/>
      </linearGradient>
      <radialGradient id="orn-koi-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffcf7a" stop-opacity=".42"/>
        <stop offset="100%" stop-color="#ffcf7a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="68" rx="50" ry="40" fill="url(#orn-koi-glow)"/>
    ${ring()}
    <path d="M60 15 C60 24 64 30 68 35" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <!-- tail -->
    <path d="M80 62 C91 48 103 41 109 45 C106 54 101 60 95 64 C103 68 108 76 109 84 C100 85 90 79 81 69 Z" fill="url(#orn-koi-tail)" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round"/>
    <path d="M88 64 C95 58 100 53 104 50 M90 67 C96 72 101 77 105 80" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" opacity=".5"/>
    <!-- dorsal fin -->
    <path d="M55 47 C61 34 74 31 81 39 C75 42 71 47 68 51 Z" fill="url(#orn-koi-fin)" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <!-- body -->
    <path d="M21 68 C23 48 44 39 64 46 C79 51 87 59 89 65 C86 75 76 85 58 87 C39 89 23 82 21 68 Z" fill="url(#orn-koi-body)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <!-- white patches -->
    <path d="M31 78 C40 85 54 87 66 82 C59 76 46 74 34 70 Z" fill="#fff4e2" opacity=".95"/>
    <ellipse cx="62" cy="55" rx="12" ry="6.5" fill="#fff4e2" transform="rotate(17 62 55)" opacity=".95"/>
    <!-- scales -->
    <path d="M56 67 Q60 71 64 67 M65 65 Q69 69 73 65 M73 63 Q77 67 80 63" fill="none" stroke="#ffd36b" stroke-width="2.6" stroke-linecap="round"/>
    <!-- pectoral fin -->
    <path d="M46 79 C43 90 51 97 61 93 C58 87 56 82 54 78 Z" fill="#ffd36b" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M51 82 L54 89 M55 81 L57 88" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" opacity=".45"/>
    <!-- face -->
    <circle cx="38" cy="65" r="6.6" fill="#fff" stroke="${INK}" stroke-width="2.8"/>
    <circle cx="37.2" cy="65.6" r="3.6" fill="${INK}"/>
    <circle cx="36" cy="64" r="1.3" fill="#fff"/>
    <path d="M24 73 Q28 77 33 74" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M26 70 C22 68 21 65 22 63" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="33" cy="76.5" rx="4.6" ry="2.8" fill="#ff8d7e" opacity=".85"/>
    <!-- bubbles -->
    <circle cx="18" cy="50" r="4.2" fill="#c9f3ff" stroke="${INK}" stroke-width="2.4" opacity=".92"/>
    <circle cx="11.5" cy="39" r="2.6" fill="#c9f3ff" stroke="${INK}" stroke-width="2.2" opacity=".9"/>
    ${sparkle(101, 31, 5, '#ffe28a', 0.95)}
  `;

  /* ------------------------------------------------------------------ */
  /* 6. 金桔                                                             */
  /* ------------------------------------------------------------------ */
  const kumquat = `
    <defs>
      <radialGradient id="orn-kumquat-orange" cx="35%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#ffd166"/>
        <stop offset="55%" stop-color="#ffa133"/>
        <stop offset="100%" stop-color="#ec7621"/>
      </radialGradient>
      <linearGradient id="orn-kumquat-leaf" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#6cc47c"/>
        <stop offset="100%" stop-color="#2f8a5e"/>
      </linearGradient>
      <radialGradient id="orn-kumquat-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffd36b" stop-opacity=".45"/>
        <stop offset="100%" stop-color="#ffd36b" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="70" rx="50" ry="40" fill="url(#orn-kumquat-glow)"/>
    ${ring()}
    <path d="M60 15 C58 22 58 26 60 31" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <!-- branch -->
    <path d="M22 46 C40 40 58 38 72 36 C84 34 94 36 100 42" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
    <path d="M22 46 C40 40 58 38 72 36 C84 34 94 36 100 42" fill="none" stroke="#8a5733" stroke-width="3.4" stroke-linecap="round"/>
    <!-- leaves -->
    <path d="M38 42 C25 31 18 37 15 44 C25 51 34 49 38 42 Z" fill="url(#orn-kumquat-leaf)" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M71 36 C79 23 94 21 101 27 C95 38 83 42 71 36 Z" fill="url(#orn-kumquat-leaf)" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M24 40 C30 40 34 41 37 42 M80 33 C86 30 92 28 97 28" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" opacity=".4"/>
    <!-- small back fruits -->
    <circle cx="29" cy="61" r="13" fill="url(#orn-kumquat-orange)" stroke="${INK}" stroke-width="3.6"/>
    <path d="M21 58 C22 54 25 52 28 52" fill="none" stroke="#fff0bf" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <circle cx="92" cy="60" r="14" fill="url(#orn-kumquat-orange)" stroke="${INK}" stroke-width="3.6"/>
    <path d="M84 56 C86 52 89 51 92 51" fill="none" stroke="#fff0bf" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <!-- main fruit -->
    <circle cx="58" cy="74" r="28" fill="url(#orn-kumquat-orange)" stroke="${INK}" stroke-width="4.2"/>
    <path d="M39 66 C41 57 47 53 54 52" fill="none" stroke="#fff0bf" stroke-width="4.6" stroke-linecap="round" opacity=".85"/>
    <circle cx="73" cy="86" r="2" fill="#d9651b" opacity=".45"/><circle cx="80" cy="78" r="1.5" fill="#d9651b" opacity=".4"/>
    <!-- calyx -->
    <path d="M58 45 L61 50 L67 49 L63 54 L65 59 L58 56 L51 59 L53 54 L49 49 L55 50 Z" fill="#4f9f62" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <!-- face -->
    <ellipse cx="48" cy="76" rx="2.9" ry="4" fill="${INK}"/><circle cx="47.2" cy="74.6" r="1" fill="#fff"/>
    <ellipse cx="68" cy="76" rx="2.9" ry="4" fill="${INK}"/><circle cx="67.2" cy="74.6" r="1" fill="#fff"/>
    <path d="M53 83 Q58 88 63 83" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <ellipse cx="39" cy="83" rx="5" ry="3" fill="#ff8f78" opacity=".8"/>
    <ellipse cx="77" cy="83" rx="5" ry="3" fill="#ff8f78" opacity=".8"/>
    ${sparkle(99, 36, 5, '#ffe28a', 0.95)}
    ${sparkle(16, 76, 4, '#ffe28a', 0.8)}
  `;

  /* ------------------------------------------------------------------ */
  /* 7. 压岁红包                                                         */
  /* ------------------------------------------------------------------ */
  const redpacket = `
    <defs>
      <linearGradient id="orn-redpacket-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f75a4b"/>
        <stop offset="100%" stop-color="#c5252c"/>
      </linearGradient>
      <linearGradient id="orn-redpacket-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffeaa1"/>
        <stop offset="100%" stop-color="#eaa832"/>
      </linearGradient>
      <radialGradient id="orn-redpacket-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffb36b" stop-opacity=".38"/>
        <stop offset="100%" stop-color="#ffb36b" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="68" rx="48" ry="42" fill="url(#orn-redpacket-glow)"/>
    ${ring()}
    <path d="M60 15 C59 20 61 24 64 27" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <g transform="rotate(-8 60 66)">
      <rect x="25" y="27" width="70" height="78" rx="11" fill="url(#orn-redpacket-body)" stroke="${INK}" stroke-width="4"/>
      <!-- subtle pattern -->
      <circle cx="34" cy="94" r="2" fill="#ffd36b" opacity=".55"/><circle cx="86" cy="94" r="2" fill="#ffd36b" opacity=".55"/>
      <path d="M31 92 C37 86 43 86 49 92" fill="none" stroke="#ffd36b" stroke-width="2.6" stroke-linecap="round" opacity=".55"/>
      <path d="M71 92 C77 86 83 86 89 92" fill="none" stroke="#ffd36b" stroke-width="2.6" stroke-linecap="round" opacity=".55"/>
      <path d="M33 40 C37 35 42 34 48 34" fill="none" stroke="#ff9f86" stroke-width="3.2" stroke-linecap="round" opacity=".7"/>
      <!-- flap -->
      <path d="M25 38 C25 31.5 30 27 37 27 L83 27 C90 27 95 31.5 95 38 L95 42 C95 48.5 90 52.5 84 54.5 L64 62.5 C61.5 63.5 58.5 63.5 56 62.5 L36 54.5 C30 52.5 25 48.5 25 42 Z" fill="#d93334" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round"/>
      <path d="M30 43 C31 47 35 49.5 40 51.2 L57 58.8 C59.5 60 60.5 60 63 58.8 L80 51.2 C85 49.5 89 47 90 43" fill="none" stroke="#ffd36b" stroke-width="3.2" stroke-linecap="round"/>
      <!-- gold seal -->
      <circle cx="60" cy="58" r="13.5" fill="url(#orn-redpacket-gold)" stroke="${INK}" stroke-width="3.4"/>
      <circle cx="60" cy="58" r="9.6" fill="none" stroke="#c98a22" stroke-width="1.6" stroke-dasharray="2.6 2.6"/>
      <path d="M60 50.2 L62.6 55.3 L68.2 56.1 L64.1 60 L65.2 65.5 L60 62.8 L54.8 65.5 L55.9 60 L51.8 56.1 L57.4 55.3 Z" fill="#c1272b"/>
      ${sparkle(93, 35, 4, '#ffe9a6', 0.9)}
    </g>
    ${sparkle(18, 44, 4.5, '#ffe28a', 0.85)}
  `;

  /* ------------------------------------------------------------------ */
  /* 8. 汤圆                                                             */
  /* ------------------------------------------------------------------ */
  const tangyuan = `
    <defs>
      <linearGradient id="orn-tangyuan-bowl" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f26953"/>
        <stop offset="100%" stop-color="#c7312e"/>
      </linearGradient>
      <linearGradient id="orn-tangyuan-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffeaa4"/>
        <stop offset="100%" stop-color="#e9a834"/>
      </linearGradient>
      <radialGradient id="orn-tangyuan-ball" cx="35%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="70%" stop-color="#fff6e6"/>
        <stop offset="100%" stop-color="#ecd8bb"/>
      </radialGradient>
      <radialGradient id="orn-tangyuan-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffe0a0" stop-opacity=".4"/>
        <stop offset="100%" stop-color="#ffe0a0" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="72" rx="50" ry="38" fill="url(#orn-tangyuan-glow)"/>
    ${ring()}
    ${steam('M27 48 C20 40 31 34 25 24')}
    ${steam('M93 48 C100 40 89 34 95 24')}
    ${steam('M60 42 C55 35 65 30 60 21', '#fff3dd')}
    <!-- tangyuan balls -->
    <circle cx="39" cy="63" r="15" fill="url(#orn-tangyuan-ball)" stroke="${INK}" stroke-width="3.8"/>
    <circle cx="81" cy="63" r="15" fill="url(#orn-tangyuan-ball)" stroke="${INK}" stroke-width="3.8"/>
    <circle cx="60" cy="58" r="18" fill="url(#orn-tangyuan-ball)" stroke="${INK}" stroke-width="4"/>
    <!-- center face -->
    <ellipse cx="53" cy="58" rx="2.7" ry="3.7" fill="${INK}"/><circle cx="52.3" cy="56.7" r="1" fill="#fff"/>
    <ellipse cx="67" cy="58" rx="2.7" ry="3.7" fill="${INK}"/><circle cx="66.3" cy="56.7" r="1" fill="#fff"/>
    <path d="M55.5 64.5 Q60 69 64.5 64.5" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="45.5" cy="64.5" rx="4.2" ry="2.6" fill="#ff9f8d" opacity=".8"/>
    <ellipse cx="74.5" cy="64.5" rx="4.2" ry="2.6" fill="#ff9f8d" opacity=".8"/>
    <!-- bowl -->
    <path d="M18 73 C20 90 34 102 60 102 C86 102 100 90 102 73 Z" fill="url(#orn-tangyuan-bowl)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="14" y="66" width="92" height="13" rx="6.5" fill="url(#orn-tangyuan-gold)" stroke="${INK}" stroke-width="3.8"/>
    <path d="M25 71 H45" stroke="#fff3c4" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>
    <path d="M36 89 Q48 95 60 89 T84 89" fill="none" stroke="#ffe6ad" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <circle cx="60" cy="94" r="2.4" fill="#ffe6ad" opacity=".85"/>
    ${sparkle(100, 42, 4.5, '#ffe28a', 0.9)}
    ${sparkle(19, 44, 4, '#ffe28a', 0.8)}
  `;

  /* ------------------------------------------------------------------ */
  /* 9. 糖葫芦                                                           */
  /* ------------------------------------------------------------------ */
  const candiedHaw = (() => {
    const balls = [
      { x: 64, y: 34, face: true },
      { x: 61, y: 54 },
      { x: 58, y: 74 },
      { x: 55, y: 94 },
    ];
    return `
    <defs>
      <radialGradient id="orn-candied-red" cx="34%" cy="28%" r="80%">
        <stop offset="0%" stop-color="#ff8a63"/>
        <stop offset="50%" stop-color="#ef3f37"/>
        <stop offset="100%" stop-color="#b91e2b"/>
      </radialGradient>
      <radialGradient id="orn-candied-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffb56b" stop-opacity=".42"/>
        <stop offset="100%" stop-color="#ffb56b" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="60" cy="68" rx="42" ry="50" fill="url(#orn-candied-glow)"/>
    ${ring()}
    <path d="M60 15 C61 18 63 20 65 22" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <!-- bamboo stick -->
    <path d="M66 18 L51 113" fill="none" stroke="${INK}" stroke-width="6.6" stroke-linecap="round"/>
    <path d="M66 18 L51 113" fill="none" stroke="#eac78c" stroke-width="3.2" stroke-linecap="round"/>
    ${balls.map((b, i) => `
      <circle cx="${b.x}" cy="${b.y}" r="12.6" fill="url(#orn-candied-red)" stroke="${INK}" stroke-width="3.8"/>
      <path d="M${b.x - 8.5} ${b.y - 3.5} C${b.x - 6.5} ${b.y - 8.5} ${b.x - 3} ${b.y - 10} ${b.x + 0.5} ${b.y - 10.2}" fill="none" stroke="#fff1df" stroke-width="3.2" stroke-linecap="round" opacity=".88"/>
      <circle cx="${b.x + 5.5}" cy="${b.y + 5.5}" r="1.2" fill="#ffe7b0" opacity=".9"/>
      <circle cx="${b.x + 8}" cy="${b.y + 1.5}" r="1" fill="#ffe7b0" opacity=".8"/>
      ${b.face ? `
        <ellipse cx="${b.x - 3.4}" cy="${b.y + 1.2}" rx="1.5" ry="2" fill="${INK}"/>
        <ellipse cx="${b.x + 3.4}" cy="${b.y + 1.2}" rx="1.5" ry="2" fill="${INK}"/>
        <path d="M${b.x - 2} ${b.y + 4.8} Q${b.x} ${b.y + 6.8} ${b.x + 2} ${b.y + 4.8}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
      ` : ''}
    `).join('')}
    ${sparkle(88, 28, 5.5, '#ffe28a', 0.95)}
    ${sparkle(31, 48, 4, '#ffe28a', 0.85)}
    ${sparkle(84, 80, 3.6, '#ffe28a', 0.8)}
  `;
  })();

  /* ------------------------------------------------------------------ */
  /* 10. 祈福星                                                          */
  /* ------------------------------------------------------------------ */
  const star = `
    <defs>
      <radialGradient id="orn-star-gold" cx="38%" cy="30%" r="80%">
        <stop offset="0%" stop-color="#fff3a8"/>
        <stop offset="55%" stop-color="#ffd052"/>
        <stop offset="100%" stop-color="#f09a2e"/>
      </radialGradient>
      <radialGradient id="orn-star-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffe07a" stop-opacity=".55"/>
        <stop offset="100%" stop-color="#ffe07a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="60" cy="66" r="48" fill="url(#orn-star-glow)"/>
    ${ring()}
    <path d="M60 15 V38" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M60 35 L69.1 55.5 L91.4 57.8 L74.7 72.8 L79.4 94.7 L60 83.5 L40.6 94.7 L45.3 72.8 L28.6 57.8 L50.9 55.5 Z" fill="url(#orn-star-gold)" stroke="${INK}" stroke-width="4.2" stroke-linejoin="round"/>
    <path d="M60 42 L64.5 53.5" fill="none" stroke="#fffbe0" stroke-width="3.4" stroke-linecap="round" opacity=".85"/>
    <path d="M37 64 C39 61 42 60 45 59.5" fill="none" stroke="#fffbe0" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <!-- face -->
    <ellipse cx="51" cy="68" rx="2.8" ry="3.8" fill="${INK}"/><circle cx="50.2" cy="66.6" r="1" fill="#fff"/>
    <ellipse cx="69" cy="68" rx="2.8" ry="3.8" fill="${INK}"/><circle cx="68.2" cy="66.6" r="1" fill="#fff"/>
    <path d="M55 75 Q60 80 65 75" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <ellipse cx="43" cy="75.5" rx="4.8" ry="2.8" fill="#ff8c74" opacity=".8"/>
    <ellipse cx="77" cy="75.5" rx="4.8" ry="2.8" fill="#ff8c74" opacity=".8"/>
    ${sparkle(95, 31, 5.5, '#ffe28a', 0.95)}
    ${sparkle(23, 40, 4.2, '#ffe28a', 0.85)}
    ${sparkle(96, 88, 3.6, '#ffe28a', 0.8)}
  `;

  /* ------------------------------------------------------------------ */
  /* 11. 醒狮（专属）                                                    */
  /* ------------------------------------------------------------------ */
  const lion = (() => {
    const cx = 60, cy = 66, R = 33, r = 12.6;
    const palette = ['#ef5344', '#ffd166', '#ef5344', '#ffd166', '#ef5344', '#ffd166', '#3fb5a6', '#3fb5a6', '#ffd166', '#ef5344'];
    let mane = '';
    for (let i = 0; i < 10; i++) {
      const a = (i * 36 - 90) * Math.PI / 180;
      const x = cx + Math.cos(a) * R;
      const y = cy + Math.sin(a) * R;
      // 让顶部两个绒球稍微收一点，给挂环留位置
      const rr = (i === 0) ? 11.5 : r;
      mane += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr}" fill="${palette[i]}" stroke="${INK}" stroke-width="3.4"/>`;
      mane += `<path d="M${(x - rr * 0.4).toFixed(1)} ${(y - rr * 0.35).toFixed(1)} Q${(x - rr * 0.1).toFixed(1)} ${(y - rr * 0.65).toFixed(1)} ${(x + rr * 0.3).toFixed(1)} ${(y - rr * 0.5).toFixed(1)}" fill="none" stroke="#fff3d6" stroke-width="2.2" stroke-linecap="round" opacity=".55"/>`;
    }
    return `
    <defs>
      <linearGradient id="orn-lion-face" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff4d6"/>
        <stop offset="100%" stop-color="#ffd58a"/>
      </linearGradient>
      <linearGradient id="orn-lion-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff0a8"/>
        <stop offset="100%" stop-color="#eea62e"/>
      </linearGradient>
      <radialGradient id="orn-lion-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffb36b" stop-opacity=".45"/>
        <stop offset="100%" stop-color="#ffb36b" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="60" cy="66" r="54" fill="url(#orn-lion-glow)"/>
    ${ring()}
    <path d="M60 15 V23" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    ${mane}
    <!-- horn -->
    <path d="M54 35 C51 25 58 19 64 22 C68 25 67 31 66 36 Z" fill="url(#orn-lion-gold)" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <circle cx="60" cy="26" r="2.2" fill="#fff6c8" opacity=".9"/>
    <!-- face -->
    <path d="M30 59 C30 42 44 34 60 34 C76 34 90 42 90 59 L90 74 C90 90 76 100 60 100 C44 100 30 90 30 74 Z" fill="url(#orn-lion-face)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <!-- forehead mirror -->
    <circle cx="60" cy="46" r="6.6" fill="url(#orn-lion-gold)" stroke="${INK}" stroke-width="3"/>
    <circle cx="60" cy="46" r="2.2" fill="#e94a3d"/>
    <!-- fluffy brows -->
    <path d="M33 58 C32 51 39 48 44 51 C46 45 55 45 57 52 C51 52 48 55 47 59 C42 55 37 55 33 58 Z" fill="#fffaf0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M87 58 C88 51 81 48 76 51 C74 45 65 45 63 52 C69 52 72 55 73 59 C78 55 83 55 87 58 Z" fill="#fffaf0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <!-- eyes -->
    <circle cx="45" cy="66" r="9.4" fill="#fff" stroke="${INK}" stroke-width="3.4"/>
    <circle cx="46.6" cy="67" r="4.8" fill="${INK}"/><circle cx="45" cy="65.2" r="1.7" fill="#fff"/>
    <circle cx="75" cy="66" r="9.4" fill="#fff" stroke="${INK}" stroke-width="3.4"/>
    <circle cx="73.4" cy="67" r="4.8" fill="${INK}"/><circle cx="71.8" cy="65.2" r="1.7" fill="#fff"/>
    <!-- nose -->
    <path d="M51 74 C55 70.5 65 70.5 69 74 C68 80 64 83.5 60 83.5 C56 83.5 52 80 51 74 Z" fill="#e94a3d" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
    <ellipse cx="57.5" cy="75" rx="2.2" ry="1.4" fill="#ffb09a" opacity=".85"/>
    <!-- cheeks -->
    <ellipse cx="36" cy="81" rx="5.2" ry="3.2" fill="#ff9b8b" opacity=".7"/>
    <ellipse cx="84" cy="81" rx="5.2" ry="3.2" fill="#ff9b8b" opacity=".7"/>
    <!-- mouth -->
    <path d="M42 85 C49 95 71 95 78 85 C69 87 51 87 42 85 Z" fill="#8c2429" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <path d="M49 87.2 C55 89.5 65 89.5 71 87.2" fill="none" stroke="#fff8ea" stroke-width="4" stroke-linecap="round"/>
    <circle cx="60" cy="93" r="3.2" fill="url(#orn-lion-gold)" stroke="${INK}" stroke-width="2.4"/>
    ${sparkle(102, 38, 5, '#ffe28a', 0.95)}
    ${sparkle(17, 46, 4.2, '#ffe28a', 0.85)}
    ${sparkle(101, 92, 3.6, '#ffe28a', 0.8)}
  `;
  })();

  /* ------------------------------------------------------------------ */
  /* 12. 金桂揽月（专属）                                                */
  /* ------------------------------------------------------------------ */
  const osmanthus = (() => {
    const flowers = [
      [34, 72, 4.2], [47, 62, 4.4], [42, 84, 4.0],
      [62, 56, 4.2], [57, 76, 3.8], [73, 48, 4.2],
      [84, 44, 3.9], [77, 70, 3.6],
    ];
    const leaves = [
      { x: 24, y: 86, rot: -58, s: 0.86 },
      { x: 48, y: 74, rot: -34, s: 0.72 },
      { x: 78, y: 58, rot: 62, s: 0.8 },
      { x: 94, y: 48, rot: 118, s: 0.7 },
      { x: 66, y: 68, rot: -8, s: 0.6 },
    ];
    const leafSvg = `<g><path d="M0 0 C-9 -8 -8 -20 0 -27 C8 -20 9 -8 0 0 Z" fill="url(#orn-osmanthus-leaf)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M0 -3 L0 -22" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" opacity=".45"/></g>`;
    return `
    <defs>
      <radialGradient id="orn-osmanthus-moon" cx="38%" cy="32%" r="80%">
        <stop offset="0%" stop-color="#fff8d8"/>
        <stop offset="55%" stop-color="#ffe08a"/>
        <stop offset="100%" stop-color="#f2b545"/>
      </radialGradient>
      <radialGradient id="orn-osmanthus-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffe08a" stop-opacity=".55"/>
        <stop offset="100%" stop-color="#ffe08a" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="orn-osmanthus-leaf" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#62bb7b"/>
        <stop offset="100%" stop-color="#2b7c59"/>
      </linearGradient>
    </defs>
    <circle cx="60" cy="62" r="54" fill="url(#orn-osmanthus-glow)"/>
    ${ring()}
    <path d="M60 15 V28" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <!-- moon -->
    <circle cx="60" cy="62" r="35" fill="url(#orn-osmanthus-moon)" stroke="${INK}" stroke-width="3.8"/>
    <circle cx="46" cy="48" r="5" fill="#eeb44d" opacity=".45"/>
    <circle cx="72" cy="44" r="3.6" fill="#eeb44d" opacity=".4"/>
    <circle cx="76" cy="76" r="6" fill="#eeb44d" opacity=".35"/>
    <path d="M36 54 C39 42 48 34 58 31" fill="none" stroke="#fffbe8" stroke-width="3.6" stroke-linecap="round" opacity=".75"/>
    <!-- branch -->
    <path d="M15 96 C33 86 48 80 63 69 C75 60 84 51 102 44" fill="none" stroke="${INK}" stroke-width="6.6" stroke-linecap="round"/>
    <path d="M15 96 C33 86 48 80 63 69 C75 60 84 51 102 44" fill="none" stroke="#8a5733" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M49 78 C52 70 55 63 55 55" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/>
    <path d="M49 78 C52 70 55 63 55 55" fill="none" stroke="#8a5733" stroke-width="2" stroke-linecap="round"/>
    <!-- leaves -->
    ${leaves.map(l => `<g transform="translate(${l.x} ${l.y}) rotate(${l.rot}) scale(${l.s})">${leafSvg}</g>`).join('')}
    <!-- osmanthus clusters -->
    ${flowers.map(f => petalFlower(f[0], f[1], f[2])).join('')}
    <!-- falling petals -->
    <ellipse cx="24" cy="64" rx="3.2" ry="1.8" fill="#ffc247" transform="rotate(-30 24 64)"/>
    <ellipse cx="94" cy="74" rx="3" ry="1.7" fill="#ffc247" transform="rotate(35 94 74)"/>
    <ellipse cx="38" cy="52" rx="2.6" ry="1.5" fill="#ffc247" transform="rotate(20 38 52)"/>
    ${sparkle(99, 32, 5, '#fff0b0', 0.95)}
    ${sparkle(18, 42, 4, '#fff0b0', 0.85)}
    ${sparkle(96, 92, 3.4, '#fff0b0', 0.8)}
  `;
  })();

  /* ------------------------------------------------------------------ */
  /* 图鉴数据                                                            */
  /* ------------------------------------------------------------------ */
  const LIST = [
    { id: 'hotpot', name: '火锅', tagline: '把日子过得热气腾腾', exclusive: false, art: hotpot },
    { id: 'lantern', name: '红灯笼', tagline: '照亮新年的每一个晚上', exclusive: false, art: lantern },
    { id: 'dumpling', name: '元宝饺', tagline: '咬一口，岁岁都团圆', exclusive: false, art: dumpling },
    { id: 'firework', name: '小烟花', tagline: '把烦恼炸成满天星', exclusive: false, art: firework },
    { id: 'koi', name: '锦鲤', tagline: '好运正在向你游过来', exclusive: false, art: koi },
    { id: 'kumquat', name: '金桔', tagline: '大吉大利，甜甜蜜蜜', exclusive: false, art: kumquat },
    { id: 'redpacket', name: '压岁红包', tagline: '把福气和底气都装满', exclusive: false, art: redpacket },
    { id: 'tangyuan', name: '汤圆', tagline: '团团圆圆，心里甜甜', exclusive: false, art: tangyuan },
    { id: 'candied_haw', name: '糖葫芦', tagline: '把日子串成甜甜的一串', exclusive: false, art: candiedHaw },
    { id: 'star', name: '祈福星', tagline: '祝福会发光，你也是', exclusive: false, art: star },
    { id: 'lion', name: '醒狮', tagline: '瑞狮点头，万事顺遂', exclusive: true, art: lion },
    { id: 'osmanthus', name: '金桂揽月', tagline: '折桂登高，所愿皆成', exclusive: true, art: osmanthus },
  ];

  const BY_ID = Object.fromEntries(LIST.map(o => [o.id, o]));

  function mountSprite() {
    if (document.getElementById('orn-sprite')) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('id', 'orn-sprite');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    const defs = document.createElementNS(ns, 'defs');
    LIST.forEach(o => {
      const sym = document.createElementNS(ns, 'symbol');
      sym.setAttribute('id', 'orn-' + o.id);
      sym.setAttribute('viewBox', '0 0 120 120');
      sym.innerHTML = o.art;
      defs.appendChild(sym);
    });
    svg.appendChild(defs);
    document.body.insertBefore(svg, document.body.firstChild);
  }

  function icon(id, cls = '') {
    const safe = BY_ID[id] ? id : 'star';
    return `<svg class="orn-svg ${cls}" viewBox="0 0 120 120" aria-hidden="true" focusable="false"><use href="#orn-${safe}" xlink:href="#orn-${safe}"></use></svg>`;
  }

  function standaloneSvg(id, size = 256) {
    const o = BY_ID[id] || BY_ID.star;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 120 120">${o.art}</svg>`;
  }

  function standaloneDataUrl(id, size = 256) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(standaloneSvg(id, size));
  }

  global.WishOrnaments = { LIST, BY_ID, mountSprite, icon, standaloneSvg, standaloneDataUrl };
})(window);
