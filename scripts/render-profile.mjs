import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function fmtStarsCompact(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K+`;
  return String(n);
}

function buildFallbackWeeks() {
  const weeks = [];
  for (let c = 0; c < 52; c++) {
    const col = [];
    for (let r = 0; r < 7; r++) {
      const seed = (c * 19 + r * 31) % 100;
      const boost = c > 38 ? 35 : 0;
      const v = seed + boost;
      col.push(v > 95 ? 4 : v > 78 ? 3 : v > 58 ? 2 : v > 36 ? 1 : 0);
    }
    weeks.push(col);
  }
  return weeks;
}

/**
 * Generate a lively, real-corner-turning arcade snake path across the 52x7 grid
 * that actively hunts bright contribution cells (levels 1..4) without teleporting.
 */
function buildSnakePath(weeks) {
  const cols = weeks.length;
  const rows = 7;
  const visited = new Set();
  const key = (c, r) => `${c},${r}`;

  const targets = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const lvl = weeks[c][r] ?? 0;
      if (lvl > 0) targets.push({ c, r, lvl });
    }
  }

  let cur = { c: 0, r: 3 };
  const path = [{ ...cur }];
  visited.add(key(cur.c, cur.r));

  const MAX_STEPS = 175;

  while (path.length < MAX_STEPS) {
    let best = null;
    let bestScore = Infinity;
    for (const t of targets) {
      if (visited.has(key(t.c, t.r))) continue;
      const dist = Math.abs(t.c - cur.c) + Math.abs(t.r - cur.r);
      if (dist === 0) continue;
      const backwardPenalty = t.c < cur.c ? 9.0 : 0;
      const brightBonus = t.lvl * 1.5;
      const score = dist + backwardPenalty - brightBonus;
      if (score < bestScore) {
        bestScore = score;
        best = t;
      }
    }

    if (!best) break;

    let guard = 0;
    while ((cur.c !== best.c || cur.r !== best.r) && path.length < MAX_STEPS && guard < 80) {
      guard++;
      const dc = Math.sign(best.c - cur.c);
      const dr = Math.sign(best.r - cur.r);
      const candidates = [];
      if (dc !== 0) candidates.push({ c: cur.c + dc, r: cur.r });
      if (dr !== 0) candidates.push({ c: cur.c, r: cur.r + dr });

      let next = candidates.find((p) => !visited.has(key(p.c, p.r)));
      if (!next) {
        next = candidates[path.length % candidates.length] || candidates[0];
      }
      cur = next;
      path.push({ ...cur });
      visited.add(key(cur.c, cur.r));
    }
  }

  return path;
}

function buildSvg(data, avatarDataUri, theme) {
  const isLight = theme === "light";
  const weeks =
    Array.isArray(data.calendarWeeks) && data.calendarWeeks.length >= 52
      ? data.calendarWeeks.slice(-52)
      : buildFallbackWeeks();

  // Cyber Teal / Minimal White palette
  const c = isLight
    ? {
        bg: "#f8fafb",
        card: "#eef4f6",
        border: "#cfe0e6",
        divider: "#dce7ec",
        ink: "#0d1820",
        sub: "#334854",
        muted: "#657d8a",
        accent: "#0f766e",
        bright: "#0d9488",
        cells: ["#e4edf0", "#b2e6de", "#64cfc2", "#1fa89b", "#0f766e"],
        eaten: "#edf3f5",
        flash: "#14b8a6",
        snakeHead: "#0d1820",
        snakeBody: "#0d9488",
        snakeTail: "#5eead4",
        avatarBg: "#eef4f6",
      }
    : {
        bg: "#080d10",
        card: "#0f171c",
        border: "#1c2e38",
        divider: "#16242d",
        ink: "#ecf4f7",
        sub: "#c3d5de",
        muted: "#6d8592",
        accent: "#2dd4bf",
        bright: "#5eead4",
        cells: ["#111c23", "#113d3b", "#136c64", "#18a89a", "#5eead4"],
        eaten: "#0a1115",
        flash: "#d8fff9",
        snakeHead: "#e8fffb",
        snakeBody: "#2dd4bf",
        snakeTail: "#0f766e",
        avatarBg: "#0f171c",
      };

  const totalStars = data.totalStars || 1119;
  const starsLabel = fmtStarsCompact(totalStars);
  const exactStars = totalStars.toLocaleString("en-US");
  const commitsLabel = (data.contributions365d || 560).toLocaleString("en-US");
  const ghFollowers = data.followers || 66;
  const origRepos = data.originalRepos || 43;
  const whStars = data.writingHelperStars || 648;
  const gjStars = data.gJavaDocStars || 94;

  const cell = 12.2;
  const gap = 3.2;
  const step = cell + gap;
  const gx = 28;
  const gy = 324;

  const snakePath = buildSnakePath(weeks);
  const N = snakePath.length;
  const DUR = 20;
  const SNAKE_LEN = 8;

  const eatenAt = new Map();
  for (let i = 0; i < N; i++) {
    const k = `${snakePath[i].c},${snakePath[i].r}`;
    if (!eatenAt.has(k)) eatenAt.set(k, i);
  }

  const cellCss = [];
  const cellRects = [];
  let eatIdx = 0;

  for (let col = 0; col < weeks.length; col++) {
    const days = weeks[col];
    for (let row = 0; row < days.length; row++) {
      const lvl = days[row] ?? 0;
      const x = (gx + col * step).toFixed(1);
      const y = (gy + row * step).toFixed(1);
      const baseFill = c.cells[lvl];
      const hitStep = eatenAt.get(`${col},${row}`);

      if (hitStep !== undefined && lvl > 0) {
        const cls = `e${eatIdx++}`;
        const pHit = ((hitStep / N) * 92).toFixed(2);
        const pBefore = Math.max(0, Number(pHit) - 0.15).toFixed(2);
        const pFlash = Math.min(95, Number(pHit) + 1.1).toFixed(2);
        cellCss.push(
          `.${cls}{animation:${cls} ${DUR}s linear infinite}@keyframes ${cls}{0%,${pBefore}%{fill:${baseFill}}${pHit}%{fill:${c.flash}}${pFlash}%,95%{fill:${c.eaten}}100%{fill:${baseFill}}}`,
        );
        cellRects.push(
          `<rect class="${cls}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.2" fill="${baseFill}"/>`,
        );
      } else {
        cellRects.push(
          `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.2" fill="${baseFill}"/>`,
        );
      }
    }
  }

  const segCss = [];
  const segRects = [];
  const segSizes = [12.6, 11.8, 11.2, 10.6, 9.8, 9.0, 8.2, 7.2];
  const segOpacities = [1.0, 0.96, 0.9, 0.84, 0.76, 0.66, 0.54, 0.42];

  for (let s = 0; s < SNAKE_LEN; s++) {
    const frames = [];
    for (let i = 0; i < N; i++) {
      const idx = Math.max(0, i - s);
      const pt = snakePath[idx];
      const pct = ((i / (N - 1)) * 93).toFixed(2);
      const tx = (gx + pt.c * step + (cell - segSizes[s]) / 2).toFixed(1);
      const ty = (gy + pt.r * step + (cell - segSizes[s]) / 2).toFixed(1);
      frames.push(`${pct}%{transform:translate(${tx}px,${ty}px)}`);
    }
    const lastPt = snakePath[Math.max(0, N - 1 - s)];
    const ltx = (gx + lastPt.c * step + (cell - segSizes[s]) / 2).toFixed(1);
    const lty = (gy + lastPt.r * step + (cell - segSizes[s]) / 2).toFixed(1);
    frames.push(`95%{transform:translate(${ltx}px,${lty}px);opacity:${segOpacities[s]}}`);
    frames.push(`97.5%{transform:translate(${ltx}px,${lty}px);opacity:0}`);
    const p0 = snakePath[0];
    const tx0 = (gx + p0.c * step + (cell - segSizes[s]) / 2).toFixed(1);
    const ty0 = (gy + p0.r * step + (cell - segSizes[s]) / 2).toFixed(1);
    frames.push(`99%{transform:translate(${tx0}px,${ty0}px);opacity:0}`);
    frames.push(`100%{transform:translate(${tx0}px,${ty0}px);opacity:${segOpacities[s]}}`);

    segCss.push(`.s${s}{animation:s${s} ${DUR}s linear infinite}@keyframes s${s}{${frames.join("")}}`);

    const fill = s === 0 ? c.snakeHead : s >= 5 ? c.snakeTail : c.snakeBody;
    const rx = s === 0 ? 3.2 : 2.8;
    segRects.unshift(
      `<rect class="s${s}" x="0" y="0" width="${segSizes[s]}" height="${segSizes[s]}" rx="${rx}" fill="${fill}" opacity="${segOpacities[s]}"/>`,
    );
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 456" width="860" height="456" role="img" aria-label="温州程序员劝退师 (@GeekyWizKid) — Full Stack Developer &amp; PM. ${starsLabel} GitHub Stars, ${commitsLabel} contributions in 365 days.">
  <defs>
    <clipPath id="avatarClip">
      <rect x="772" y="29" width="56" height="56" rx="5"/>
    </clipPath>
    <style>
      .mono { font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace; }
      .sans { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif; }
      .serif { font-family: Georgia, "Instrument Serif", "Times New Roman", serif; }
      .pulse { animation: pulse 1.8s ease-in-out infinite; }
      @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.28; } }
      ${cellCss.join("\n      ")}
      ${segCss.join("\n      ")}
      @media (prefers-reduced-motion: reduce) {
        * { animation: none !important; }
      }
    </style>
  </defs>

  <!-- Outer Card -->
  <rect x="1" y="1" width="858" height="454" rx="7" fill="${c.bg}" stroke="${c.border}" stroke-width="1.2"/>

  <!-- Top Editorial Masthead -->
  <text x="28" y="40" class="mono" font-size="11" letter-spacing="2.2" fill="${c.accent}">EDITION 2026 // @GEEKYWIZKID</text>
  <text x="28" y="82" class="serif" font-size="38" fill="${c.ink}">Build with <tspan fill="${c.accent}" font-style="italic">Code &amp; Product.</tspan></text>

  <!-- Top-Right Identity + Avatar -->
  <text x="756" y="42" text-anchor="end" class="sans" font-size="13" font-weight="700" fill="${c.ink}">温州程序员劝退师</text>
  <text x="756" y="60" text-anchor="end" class="mono" font-size="11" fill="${c.muted}">${ghFollowers} GH · @named_Das</text>
  <text x="756" y="78" text-anchor="end" class="mono" font-size="11" fill="${c.accent}">HangZhou · UTC+8</text>
  <rect x="769" y="26" width="62" height="62" rx="7" fill="${c.avatarBg}" stroke="${c.accent}" stroke-width="1.5"/>
  <image href="${avatarDataUri}" x="772" y="29" width="56" height="56" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarClip)"/>

  <!-- Divider 1 -->
  <line x1="28" y1="106" x2="832" y2="106" stroke="${c.divider}" stroke-width="1"/>

  <!-- Middle Left: Aligned Terminal Commands -->
  <g class="mono" font-size="13" fill="${c.sub}">
    <text x="28" y="142"><tspan fill="${c.accent}">$ whoami</tspan></text>
    <text x="108" y="142" fill="${c.muted}">→</text>
    <text x="130" y="142">Full Stack Dev &amp; PM · Crafting a Lightsaber</text>

    <text x="28" y="170"><tspan fill="${c.accent}">$ now</tspan></text>
    <text x="108" y="170" fill="${c.muted}">→</text>
    <text x="130" y="170"><tspan fill="${c.accent}">AI Agents</tspan> · macOS Native · Codex Tools</text>

    <text x="28" y="198"><tspan fill="${c.accent}">$ builds</tspan></text>
    <text x="108" y="198" fill="${c.muted}">→</text>
    <text x="130" y="198">writing-helper (${whStars}★) · GJavaDoc (${gjStars}★) · ${origRepos} Repos</text>

    <text x="28" y="226"><tspan fill="${c.accent}">$ stack</tspan></text>
    <text x="108" y="226" fill="${c.muted}">→</text>
    <text x="130" y="226">TypeScript · Swift · Kotlin · Java · Python · Vue</text>
  </g>

  <!-- Middle Right: Architectural Stamp Metric Boxes -->
  <g class="mono">
    <rect x="598" y="124" width="112" height="58" rx="5" fill="${c.card}" stroke="${c.border}"/>
    <text x="654" y="152" text-anchor="middle" font-size="20" font-weight="700" fill="${c.accent}">${starsLabel}</text>
    <text x="654" y="170" text-anchor="middle" font-size="9.5" letter-spacing="1.2" fill="${c.muted}">STARS</text>

    <rect x="720" y="124" width="112" height="58" rx="5" fill="${c.card}" stroke="${c.border}"/>
    <text x="776" y="152" text-anchor="middle" font-size="20" font-weight="700" fill="${c.ink}">${origRepos}</text>
    <text x="776" y="170" text-anchor="middle" font-size="9.5" letter-spacing="1.2" fill="${c.muted}">REPOS</text>

    <rect x="598" y="192" width="234" height="40" rx="5" fill="${c.card}" stroke="${c.border}"/>
    <text x="612" y="216" font-size="10.5" letter-spacing="1" fill="${c.muted}">BLOG</text>
    <text x="818" y="216" text-anchor="end" font-size="11.5" fill="${c.accent}">blog.chixitown.com</text>
  </g>

  <!-- Divider 2 -->
  <line x1="28" y1="262" x2="832" y2="262" stroke="${c.divider}" stroke-width="1"/>

  <!-- Bottom Arcade HUD + Live Animated Contribution Snake -->
  <g class="mono">
    <text x="28" y="302" font-size="11" font-weight="700" fill="${c.bright}"><tspan class="pulse">▶</tspan> SNAKE.EXE · PLAYABLE TELEMETRY</text>
    <text x="832" y="302" text-anchor="end" font-size="11" fill="${c.muted}">SCORE <tspan fill="${c.ink}" font-weight="700">${commitsLabel}</tspan>  |  HIGH <tspan fill="${c.accent}" font-weight="700">${exactStars} ★</tspan></text>
  </g>

  <!-- 52-Week Contribution Grid (cells flash & get eaten as snake visits) -->
  <g>${cellRects.join("")}</g>

  <!-- Live Multi-Turn Articulated Snake (each segment independently follows corners) -->
  <g>${segRects.join("")}</g>
</svg>
`;
}

async function main() {
  const data = JSON.parse(await readFile(path.resolve("data/profile.json"), "utf8"));
  const avatarBuf = await readFile(path.resolve("assets/sources/avatar.png"));
  const avatarDataUri = `data:image/png;base64,${avatarBuf.toString("base64")}`;

  const outDir = path.resolve("assets");
  await mkdir(outDir, { recursive: true });

  for (const theme of ["dark", "light"]) {
    const svg = buildSvg(data, avatarDataUri, theme);
    const outPath = path.join(outDir, `geekywizkid-profile-${theme}.svg`);
    await writeFile(outPath, svg, "utf8");
    console.log(`Generated ${outPath} (${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
