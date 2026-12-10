// Design facts from a live web page, for `essence.py site`. Evaluate this whole file in the page (devtools console,
// or any tool that runs JavaScript in a tab) and save the string it returns as a .json file. `essence.py shot
// <local.html> --digest FILE` does this for local files. Walks at most 6000 visible elements. Returns url, title,
// viewport, scrollHeight; :root custom properties with computed values; fonts in use and document.fonts faces; text
// styles grouped by (family, size, weight, line height, tracking, transform, style) with count, sample, top colours
// and tags; text, background and border colours; radii, shadows, gradients; gaps, paddings, max-widths; transitions
// as (property, duration, easing); animations in use with their @keyframes. Cross-origin sheets can't be read and
// are counted in crossOriginSheets.
(() => {
  const MAX = 6000;
  const cvs = document.createElement("canvas");
  cvs.width = cvs.height = 1;
  const ctx = cvs.getContext("2d", { willReadFrequently: true });
  const hex = (css) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "rgba(0,0,0,0)";
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    if (d[3] === 0) return null;
    const h = "#" + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
    return d[3] < 255 ? `${h}/${(d[3] / 255).toFixed(2)}` : h;
  };
  const bump = (m, k, n = 1) => { if (k !== null && k !== undefined && k !== "") m.set(k, (m.get(k) || 0) + n); };
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([value, count]) => ({ value, count }));
  const split = (s) => {
    const out = [];
    let depth = 0, cur = "";
    for (const ch of s) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && !depth) { out.push(cur.trim()); cur = ""; } else cur += ch;
    }
    return out.concat(cur.trim() ? [cur.trim()] : []);
  };
  const family = (s) => split(s.fontFamily)[0].replace(/^["']|["']$/g, "");
  const box4 = (t, r, b, l) => (t === b && r === l ? (t === r ? t : `${t} ${r}`) : `${t} ${r} ${b} ${l}`);

  const keyframes = new Map();
  const rootNames = new Set();
  let crossOrigin = 0;
  const walkRules = (rules) => {
    for (const r of rules) {
      if (r instanceof CSSKeyframesRule) keyframes.set(r.name, r.cssText);
      else if (r instanceof CSSStyleRule && /(^|,)\s*(:root|html)\b/.test(r.selectorText))
        for (const p of r.style) if (p.startsWith("--")) rootNames.add(p);
      if (r.cssRules && !(r instanceof CSSKeyframesRule)) walkRules(r.cssRules);
    }
  };
  for (const sheet of document.styleSheets) {
    let rules = null;
    try { rules = sheet.cssRules; } catch { crossOrigin++; }
    if (rules) walkRules(rules);
  }
  const rootStyle = getComputedStyle(document.documentElement);
  for (const p of rootStyle) if (p.startsWith("--")) rootNames.add(p);
  for (const p of document.documentElement.style) if (p.startsWith("--")) rootNames.add(p);
  const rootVars = {};
  for (const p of [...rootNames].sort().slice(0, 400)) rootVars[p] = rootStyle.getPropertyValue(p).trim();

  const els = [];
  for (const el of [document.documentElement, document.body, ...document.body.querySelectorAll("*")]) {
    if (els.length >= MAX) break;
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility !== "visible") continue;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height && s.display !== "contents") continue;
    els.push([el, s]);
  }

  const styles = new Map(), fonts = new Map();
  const text = new Map(), bg = new Map(), border = new Map();
  const radii = new Map(), shadows = new Map(), gradients = new Map(), maxWidths = new Map(), gaps = new Map(), paddings = new Map();
  const transitions = new Map(), animations = new Map();
  for (const [el, s] of els) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
    if (own) {
      const fam = family(s);
      const key = [fam, s.fontSize, s.fontWeight, s.lineHeight, s.letterSpacing, s.textTransform, s.fontStyle].join("|");
      const g = styles.get(key) || { family: fam, size: parseFloat(s.fontSize), weight: +s.fontWeight || s.fontWeight, lineHeight: s.lineHeight,
        letterSpacing: s.letterSpacing, transform: s.textTransform, style: s.fontStyle, count: 0, sample: own.slice(0, 60), colors: new Map(), tags: new Map() };
      g.count++;
      bump(g.colors, hex(s.color));
      bump(g.tags, el.tagName.toLowerCase());
      styles.set(key, g);
      const f = fonts.get(fam) || { family: fam, weights: new Set(), count: 0 };
      f.weights.add(+s.fontWeight || s.fontWeight);
      f.count++;
      fonts.set(fam, f);
      bump(text, hex(s.color));
    }
    bump(bg, hex(s.backgroundColor));
    const sides = new Set();
    for (const side of ["Top", "Right", "Bottom", "Left"])
      if (parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Style`] !== "none") sides.add(hex(s[`border${side}Color`]));
    for (const c of sides) bump(border, c);
    if (s.borderRadius && !/^0px( 0px)*$/.test(s.borderRadius)) bump(radii, s.borderRadius);
    if (s.boxShadow !== "none") bump(shadows, s.boxShadow);
    if (s.backgroundImage.includes("gradient(")) bump(gradients, s.backgroundImage.slice(0, 300));
    if (s.maxWidth !== "none") bump(maxWidths, s.maxWidth);
    if (/flex|grid/.test(s.display)) {
      const gap = s.rowGap === s.columnGap ? s.rowGap : `${s.rowGap} ${s.columnGap}`;
      if (!/^(normal|0px)( (normal|0px))?$/.test(gap)) bump(gaps, gap);
    }
    const pad = box4(s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft);
    if (pad !== "0px") bump(paddings, pad);
    const durs = split(s.transitionDuration);
    if (durs.some((d) => parseFloat(d) > 0)) {
      const props = split(s.transitionProperty), eases = split(s.transitionTimingFunction);
      props.forEach((p, i) => {
        const d = durs[i % durs.length];
        if (parseFloat(d) > 0) bump(transitions, [p, d, eases[i % eases.length]].join("|"));
      });
    }
    if (s.animationName !== "none") {
      const names = split(s.animationName), d = split(s.animationDuration), e = split(s.animationTimingFunction), it = split(s.animationIterationCount);
      names.forEach((n, i) => {
        const a = animations.get(n) || { name: n, count: 0, duration: d[i % d.length], easing: e[i % e.length], iterations: it[i % it.length], keyframes: keyframes.get(n) || null };
        a.count++;
        animations.set(n, a);
      });
    }
  }

  const faces = new Map();
  for (const f of document.fonts) {
    const face = { family: f.family.replace(/^["']|["']$/g, ""), weight: f.weight, style: f.style, status: f.status };
    faces.set(JSON.stringify(face), face);
  }
  return JSON.stringify({
    url: location.href, title: document.title, viewport: [innerWidth, innerHeight], scrollHeight: document.documentElement.scrollHeight,
    walked: els.length, capped: els.length >= MAX, crossOriginSheets: crossOrigin, rootVars,
    fonts: [...fonts.values()].sort((a, b) => b.count - a.count).map((f) => ({ ...f, weights: [...f.weights].sort((a, b) => a - b) })),
    fontFaces: [...faces.values()],
    textStyles: [...styles.values()].sort((a, b) => b.size - a.size || b.count - a.count).slice(0, 80)
      .map((g) => ({ ...g, colors: top(g.colors, 3), tags: top(g.tags, 3) })),
    colors: { text: top(text, 16), background: top(bg, 16), border: top(border, 12) },
    radii: top(radii, 12), shadows: top(shadows, 12), gradients: top(gradients, 12),
    maxWidths: top(maxWidths, 12), gaps: top(gaps, 12), paddings: top(paddings, 16),
    transitions: top(transitions, 20).map(({ value, count }) => {
      const [property, duration, easing] = value.split("|");
      return { property, duration, easing, count };
    }),
    animations: [...animations.values()].sort((a, b) => b.count - a.count),
  });
})();
