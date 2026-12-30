/* Opening loader: logo draws itself, "Dream. Create. Grow." lights up with real loading progress,
   then the screen cracks and breaks like glass. Shows once per browser session.
   Inline on purpose: the code that locks scrolling must ship with the code that unlocks it. */
(() => {
  const root = document.documentElement, box = document.getElementById("loader");
  let show = false;
  try { show = !sessionStorage.getItem("devyx-seen") && !device.calm; } catch (err) { console.warn("Intro skipped:", err); }
  if (!show) { box.remove(); return; }
  const num = box.querySelector(".l-num"), fill = box.querySelector(".l-bar i"), words = box.querySelectorAll(".l-words span");
  const start = performance.now(), MIN = 2000, MAX = 4500;
  let goal = 35, shown = 0, done = false;
  const to = v => { goal = Math.max(goal, v); };
  document.addEventListener("DOMContentLoaded", () => to(60));
  document.fonts?.ready.then(() => to(75));
  addEventListener("load", () => {
    to(90);
    // give the first 3D model a moment; devices without 3D keep the still image, so do not wait long
    const hero = document.querySelector(".hero .model");
    const ready = () => to(100);
    if (device.off3d || hero.classList.contains("live")) ready();
    else { document.addEventListener("hero3d", ready, { once: true }); setTimeout(ready, 900); }   // 900ms: longest we wait for 3D
  });
  const finish = (e) => {
    if (done) return; done = true;
    try { sessionStorage.setItem("devyx-seen", "1"); } catch (err) { console.warn("Intro state not saved:", err); }
    const hit = e && e.clientX ? [e.clientX, e.clientY] : null;
    let shattered = false;
    if (!document.hidden && !device.softGPU) {
      try { shatter(box, hit); shattered = true; } catch (err) { console.warn("Glass effect failed, fading instead:", err); }
    }
    if (shattered) box.remove();
    else {
      box.classList.add("out");
      const gone = () => box.remove();             // as soon as the CSS fade has really finished
      Promise.all(box.getAnimations().map(a => a.finished)).then(gone, gone);
    }
    root.classList.remove("loading");
  };
  const tick = now => {
    if (done) return;
    const age = now - start;
    if (age > MAX) to(100);                                   // never trap a visitor on a slow network
    shown = Math.min(goal, shown + 2.2, age / MIN * 100);
    num.textContent = Math.round(shown);
    fill.style.transform = `scaleX(${shown / 100})`;
    words.forEach((w, i) => w.classList.toggle("on", shown >= [15, 45, 75][i]));
    if (shown >= 100) setTimeout(finish, 300); else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setTimeout(finish, MAX + 1500);                             // background tabs pause animation frames
  box.addEventListener("click", finish);
  addEventListener("keydown", finish, { once: true });
  root.classList.add("loading");                              // lock last: every way to unlock is already set up
})();

/* Breaks a picture of the loader into glass shards: cracks spread from one point, then the pieces fall away. */
function shatter(box, hit) {
  const W = innerWidth, H = innerHeight, small = W < 700, dpr = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5);
  const make = () => { const c = document.createElement("canvas"); c.width = W * dpr; c.height = H * dpr; const g = c.getContext("2d"); g.scale(dpr, dpr); return [c, g]; };
  const [snap, s] = make(), [cv, g] = make();

  // 1. paint the loader as it looks right now
  const rect = el => el.getBoundingClientRect();
  const metal = (x, w) => { const gr = s.createLinearGradient(x, 0, x + w, 0); [[0,"#7a4d0b"],[.2,"#c8901c"],[.4,"#fff6c2"],[.6,"#e2a826"],[.75,"#9a650f"],[1,"#f3c64a"]].forEach(([o,c]) => gr.addColorStop(o,c)); return gr; };
  s.fillStyle = "#0a0806"; s.fillRect(0, 0, W, H);
  const mark = rect(box.querySelector(".l-mark")), cx = mark.left + mark.width / 2, cy = mark.top + mark.height / 2;
  const glow = s.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * .45); glow.addColorStop(0, "rgba(232,177,47,.2)"); glow.addColorStop(1, "rgba(232,177,47,0)");
  s.fillStyle = glow; s.fillRect(0, 0, W, H);
  const logo = rect(box.querySelector(".l-mark svg"));
  s.save(); s.translate(logo.left, logo.top); s.scale(logo.width / 40, logo.height / 40); s.strokeStyle = "#f2bc42"; s.lineWidth = 4.5;
  box.querySelectorAll(".l-mark path").forEach(p => s.stroke(new Path2D(p.getAttribute("d")))); s.restore();
  const write = (el, fill) => { const r = rect(el), st = getComputedStyle(el); s.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; s.textAlign = "center"; s.textBaseline = "middle"; s.fillStyle = fill || st.color; s.fillText(el.textContent, r.left + r.width / 2, r.top + r.height / 2); };
  const name = rect(box.querySelector(".l-name")), gold = metal(name.left, name.width);
  box.querySelectorAll(".l-name b").forEach(b => write(b, gold));
  box.querySelectorAll(".l-words span").forEach(w => write(w, "#fff"));
  write(box.querySelector(".l-pct"), "#e8b12f");
  const bar = rect(box.querySelector(".l-bar")); s.fillStyle = metal(bar.left, bar.width); s.fillRect(bar.left, bar.top, bar.width, bar.height);

  // 2. cut it into a spider web of shards that share their corners, so there are no gaps
  const [ix, iy] = hit || [cx, cy], R = Math.hypot(W, H);
  const spokes = small ? 11 : 16, rings = [0, .07, .17, .31, .5, 1.3];
  const pts = [...Array(spokes)].map((_, a) => { const base = (a + (Math.random() - .5) * .6) / spokes * Math.PI * 2;
    return rings.map((r, i) => { const rr = r * R * (i && i < rings.length - 1 ? .75 + Math.random() * .5 : 1), an = base + (i ? (Math.random() - .5) * .16 : 0);
      return [ix + Math.cos(an) * rr, iy + Math.sin(an) * rr]; }); });
  const shards = [];
  for (let a = 0; a < spokes; a++) for (let i = 0; i < rings.length - 1; i++) {
    const b = (a + 1) % spokes;
    const p = i ? [pts[a][i], pts[a][i+1], pts[b][i+1], pts[b][i]] : [[ix, iy], pts[a][1], pts[b][1]];
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
    const x0 = Math.max(0, Math.min(...xs)), y0 = Math.max(0, Math.min(...ys)), x1 = Math.min(W, Math.max(...xs)), y1 = Math.min(H, Math.max(...ys));
    if (x1 <= x0 || y1 <= y0) continue;
    const mx = xs.reduce((t, v) => t + v, 0) / p.length, my = ys.reduce((t, v) => t + v, 0) / p.length, d = Math.hypot(mx - ix, my - iy) || 1;
    const push = 140 + Math.random() * 320;
    shards.push({ p, x0, y0, w: x1 - x0, h: y1 - y0, mx, my, delay: d / R * .22 + Math.random() * .05,
      vx: (mx - ix) / d * push, vy: (my - iy) / d * push - 120 - Math.random() * 160,
      spin: (Math.random() - .5) * 4, flip: 2 + Math.random() * 4, tone: Math.random() });
  }
  const path = sh => { g.beginPath(); sh.p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };

  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;z-index:31;pointer-events:none";
  const CRACK = .42, FALL = 1.15;
  const frame = t => {
    g.clearRect(0, 0, W, H);
    const spread = Math.min(1, t / (CRACK * .75)) * R * .9;
    for (const sh of shards) {
      const k = Math.max(0, t - CRACK - sh.delay), alpha = Math.max(0, 1 - Math.pow(k / (FALL - .15), 2));
      if (!alpha) continue;
      const edge = Math.max(0, Math.min(1, (spread - Math.hypot(sh.mx - ix, sh.my - iy) + 90) / 90));
      g.save(); g.globalAlpha = alpha;
      if (k) { g.translate(sh.mx + sh.vx * k, sh.my + sh.vy * k + 1100 * k * k); g.rotate(sh.spin * k);
        g.scale(Math.max(.12, Math.abs(Math.cos(sh.flip * k))), 1); g.translate(-sh.mx, -sh.my); }
      path(sh); g.save(); g.clip();
      g.drawImage(snap, sh.x0 * dpr, sh.y0 * dpr, sh.w * dpr, sh.h * dpr, sh.x0, sh.y0, sh.w, sh.h);
      if (edge) { // silver reflection, different on every piece, brighter as it turns in the light
        const shine = (.04 + sh.tone * .16) * edge + (k ? Math.abs(Math.sin(sh.flip * k + sh.tone * 3)) * .22 : 0);
        const gr = g.createLinearGradient(sh.x0, sh.y0, sh.x0 + sh.w, sh.y0 + sh.h);
        gr.addColorStop(0, `rgba(230,240,252,${shine})`); gr.addColorStop(.5, "rgba(190,206,226,.02)"); gr.addColorStop(1, `rgba(255,255,255,${shine * .6})`);
        g.fillStyle = gr; g.fillRect(sh.x0, sh.y0, sh.w, sh.h); }
      g.restore();
      if (edge) { path(sh); g.lineJoin = "round"; g.lineWidth = 3.5; g.strokeStyle = `rgba(170,200,235,${.16 * edge})`; g.stroke();
        g.lineWidth = 1; g.strokeStyle = `rgba(240,247,255,${(.35 + sh.tone * .55) * edge})`; g.stroke(); }
      g.restore();
    }
    if (t < .2) { const f = g.createRadialGradient(ix, iy, 0, ix, iy, 160); f.addColorStop(0, `rgba(255,255,255,${.85 * (1 - t / .2)})`); f.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = f; g.fillRect(ix - 160, iy - 160, 320, 320); }
  };
  frame(0); document.body.append(cv);
  let t0 = null;
  const step = now => { t0 ??= now; const t = (now - t0) / 1000; frame(t); t < CRACK + FALL + .2 ? requestAnimationFrame(step) : cv.remove(); };
  requestAnimationFrame(step);
}
