/* Quiet motion for the minimalist blog. */
(() => {
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // stagger every direct block + list row
  const items = [...document.querySelectorAll(".mini > *, .year h2, .year li, .prose > *")]
    .filter(el => !el.classList.contains("year") && el.tagName !== "ARTICLE");
  items.forEach((el, k) => { el.classList.add("fx"); el.style.setProperty("--k", Math.min(k, 14)); });
  const show = () => html.classList.add("ready");
  reduce ? show() : requestAnimationFrame(() => requestAnimationFrame(show));
  // long articles: reveal paragraphs further down as they enter
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
  items.forEach(el => io.observe(el));
  // fade out between pages
  document.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (!a || reduce || e.metaKey || e.ctrlKey || a.target === "_blank") return;
    const href = a.getAttribute("href") || "";
    if (href.startsWith("#") || href.startsWith("mailto:") || /^https?:/.test(href)) return;
    e.preventDefault();
    html.classList.add("leaving");
    setTimeout(() => location.href = a.href, 380);
  });
  addEventListener("pageshow", e => { if (e.persisted) html.classList.remove("leaving"); });
  // reading progress
  const bar = document.querySelector(".progress");
  const upd = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  };
  addEventListener("scroll", upd, { passive: true }); upd();
})();
