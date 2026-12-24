/* Rubber-band pull at the end of the page, and the light reflection that follows the mouse on glass panels. */
(() => {
  const root = document.documentElement, page = document.getElementById("page"), foot = document.getElementById("foot");
  const band = document.getElementById("elastic"), line = band.querySelector("path");

  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const g = e.target.closest?.(".glass, .card");
    if (g) { const r = g.getBoundingClientRect(); g.style.setProperty("--mx", e.clientX - r.left + "px"); g.style.setProperty("--my", e.clientY - r.top + "px"); }
  }, { passive: true });

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const atEnd = () => innerHeight + scrollY >= root.scrollHeight - 2;
  // near the end, stop the browser's own bounce so ours is the only one (pull-to-refresh at the top is unaffected)
  const guard = () => root.classList.toggle("near-end", innerHeight + scrollY > root.scrollHeight - innerHeight);
  addEventListener("scroll", guard, { passive: true }); guard();

  let raw = 0, pos = 0, vel = 0, held = false, raf = 0, timer = 0, y0 = null;
  const MAX = () => Math.min(260, innerHeight * .34);
  const stretch = d => (d * MAX() * .6) / (MAX() + d * .6);   // resists more the further you pull
  const render = () => {
    const up = Math.max(0, pos), squash = Math.min(0, pos);
    const active = Math.abs(pos) > .3;
    page.style.transform = active ? `translate3d(0,${-up}px,0)` : "";
    foot.style.transform = active ? `scaleY(${1 + up/700 + squash/500})` : "";
    band.style.height = up + "px";
    line.setAttribute("d", `M0 6 Q50 ${6 + Math.min(88, up*.55)} 100 6`);
    band.classList.toggle("on", up > 40);
  };
  const spring = () => {
    if (held) { raf = 0; return; }
    vel += -pos * .11; vel *= .8; pos += vel; render();
    if (Math.abs(pos) < .3 && Math.abs(vel) < .3) { pos = vel = raw = 0; render(); raf = 0; return; }
    raf = requestAnimationFrame(spring);
  };
  const pull = d => { held = true; cancelAnimationFrame(raf); raf = 0; raw = Math.max(0, raw + d); pos = stretch(raw); vel = 0; render(); };
  const release = () => { if (!held) return; held = false; raw = 0; if (!raf) raf = requestAnimationFrame(spring); };

  addEventListener("touchstart", e => { y0 = e.touches.length === 1 ? e.touches[0].clientY : null; if (pos > 0) { raw = (pos * MAX()) / (.6 * (MAX() - pos) || 1); } }, { passive: true });
  addEventListener("touchmove", e => {
    if (y0 === null || e.touches.length !== 1) return;
    const y = e.touches[0].clientY, d = y0 - y; y0 = y;
    if (raw > 0 || (d > 0 && atEnd() && !e.target.closest("textarea, #nav"))) { if (e.cancelable) e.preventDefault(); pull(d); }
  }, { passive: false });
  addEventListener("touchend", release, { passive: true });
  addEventListener("touchcancel", release, { passive: true });
  addEventListener("wheel", e => {
    if (e.ctrlKey || e.deltaY <= 0 || !atEnd() || e.target.closest("textarea, #nav")) return;
    pull(Math.min(e.deltaY * (e.deltaMode ? 16 : 1), 60) * .8);
    clearTimeout(timer); timer = setTimeout(release, 220);
  }, { passive: true });
})();
