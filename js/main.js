(() => {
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
  const wa = $("wa"), form = $("enquiry");
  const update = () => {
    const name = $("n").value.trim(), msg = $("m").value.trim();
    wa.href = "https://wa.me/919027082856?text=" + encodeURIComponent(`Hi DEVYXINO, ${name ? `I am ${name}. ` : ""}Service: ${$("s").value}. ${msg}`);
  };
  form.addEventListener("input", update); form.addEventListener("change", update);
  form.addEventListener("submit", e => e.preventDefault());
  update();
  document.querySelectorAll("[data-service]").forEach(a => a.addEventListener("click", () => { $("s").value = a.dataset.service; update(); }));

  // real content from content.js
  const data = window.SITE || {};
  if (data.email) {
    const href = "mailto:" + data.email;
    $("contact-actions").append(el("a", { className: "btn ghost", href, textContent: "Email us" }));
    $("foot-contact").append(el("a", { href, textContent: data.email }));
  }
  // social icons become links once their profile URL is filled in content.js
  document.querySelectorAll("[data-social]").forEach(s => {
    const href = data.social?.[s.dataset.social];
    if (!href) return;
    const a = el("a", { className: s.className, href, target: "_blank", rel: "noopener", title: s.title });
    a.setAttribute("aria-label", s.title); a.append(...s.childNodes); s.replaceWith(a);
  });
  if (data.projects?.length) $("projects").prepend(...data.projects.map(p => el("article", { className: "card" },
    p.image && el("img", { src: p.image, alt: p.title, loading: "lazy" }),
    el("h4", { textContent: p.title }), el("p", { textContent: p.summary }),
    p.url && el("a", { className: "more", href: p.url, textContent: "View project", target: "_blank", rel: "noopener" }))));
  if (data.testimonials?.length) $("reviews").replaceChildren(...data.testimonials.map(t => el("figure", { className: "card" },
    el("blockquote", { textContent: t.quote }), el("figcaption", { textContent: [t.name, t.role].filter(Boolean).join(", ") }))));

  // projects with more than one screenshot: click the image to see the next one
  (data.projects || []).forEach((p, i) => {
    const img = p.images?.length > 1 && $("projects").children[i]?.querySelector("img");
    if (!img) return;
    let n = 0;
    const next = () => { img.src = p.images[n = (n + 1) % p.images.length]; };
    Object.assign(img, { tabIndex: 0, title: "Click for the next screenshot" });
    img.style.cursor = "pointer";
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
  const skip3D = window.softGPU || matchMedia("(prefers-reduced-motion: reduce)").matches || net.saveData || /2g|3g/.test(net.effectiveType || "") ||
    (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  if (skip3D) return;
  const load = src => new Promise((ok, no) => document.head.append(el("script", { src, onload: ok, onerror: no })));
  const start = () => load("js/vendor/three.min.js").then(() => load("js/scene.js")).catch(() => {});
  document.readyState === "complete" ? start() : addEventListener("load", start);
})();
