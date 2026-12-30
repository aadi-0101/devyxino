(() => {
  const files = document.currentScript.dataset;     // versioned paths written by build.py
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  document.documentElement.classList.add("js");

  // mobile menu
  const menu = document.querySelector(".menu"), nav = $("nav");
  const setMenu = open => { nav.classList.toggle("open", open); menu.setAttribute("aria-expanded", open); menu.textContent = open ? "Close" : "Menu"; };
  menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  nav.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
  addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); menu.focus(); } });

  // WhatsApp enquiry
  const wa = $("wa"), form = $("enquiry"), waBase = wa.getAttribute("href");   // number comes from site.json
  const update = () => {
    const name = $("n").value.trim(), msg = $("m").value.trim();
    wa.href = waBase + "?text=" + encodeURIComponent(`Hi DEVYXINO, ${name ? `I am ${name}. ` : ""}Service: ${$("s").value}. ${msg}`);
  };
  form.addEventListener("input", update); form.addEventListener("change", update);
  form.addEventListener("submit", e => e.preventDefault());
  update();
  document.querySelectorAll("[data-service]").forEach(a => a.addEventListener("click", () => { $("s").value = a.dataset.service; update(); }));

  // projects with more than one screenshot: click the image to see the next one
  document.querySelectorAll("img[data-images]").forEach(img => {
    const images = JSON.parse(img.dataset.images);
    let n = 0;
    const next = () => { img.src = images[n = (n + 1) % images.length]; };
    img.addEventListener("click", next);
    img.addEventListener("keydown", e => { if (e.key === "Enter") next(); });
  });

  // floating CTA hides over the hero, the contact form and the footer
  const float = document.querySelector(".float"), seen = new Set();
  const fo = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); float.classList.toggle("hide", seen.size > 0); });
  [$("home"), $("contact"), $("foot")].forEach(n => fo.observe(n));

  // intro words fill with gold as you scroll
  const words = [...document.querySelectorAll(".words li")];
  let ticking = false;
  const fill = () => {
    ticking = false;
    words.forEach(w => w.style.setProperty("--p", Math.min(1, Math.max(0, (innerHeight * .92 - w.getBoundingClientRect().top) / (innerHeight * .35))).toFixed(3)));
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(fill); } }, { passive: true });
  addEventListener("resize", fill); fill();

  // 3D models load after the page, and are skipped on devices that would struggle
  const net = navigator.connection || {};
  const skip3D = device.softGPU || device.calm || net.saveData || /2g|3g/.test(net.effectiveType || "") ||
    (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  if (skip3D) return device.no3d("skipped to keep this device fast");
  const load = src => new Promise((ok, no) => document.head.append(el("script", { src, onload: ok, onerror: no })));
  const start = () => load(files.three).then(() => load(files.scene)).catch(err => device.no3d("files failed to load", err));
  document.readyState === "complete" ? start() : addEventListener("load", start);
})();
