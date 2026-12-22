/* Motion for the main site. No dependencies. */
(() => {
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- split text into masked words ---------- */
  function split(el) {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(" "); return; }
            const w = document.createElement("span"); w.className = "w";
            const wi = document.createElement("span"); wi.className = "wi";
            wi.style.setProperty("--d", (i++ * 0.06).toFixed(2));
            wi.textContent = part; w.append(wi); frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    };
    walk(el);
  }
  document.querySelectorAll(".split").forEach(split);

  /* quote: split into scrub words */
  function scrubSplit(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w, k) => `<span class="sw" style="--k:${k}">${w}</span>`).join(" ");
  }
  document.querySelectorAll(".scrub").forEach(scrubSplit);

  /* stagger cards */
  document.querySelectorAll(".works").forEach(g =>
    [...g.children].forEach((c, k) => c.style.setProperty("--d", ((k % 2) * 0.12).toFixed(2))));

  /* ---------- preloader ---------- */
  const pre = document.querySelector(".preloader");
  const count = document.querySelector(".pl-count");
  const first = !sessionStorage.getItem("he-visited");
  sessionStorage.setItem("he-visited", "1");
  const ready = () => {
    html.classList.add("loaded");
    setTimeout(() => {
      html.classList.add("ready");
      document.querySelectorAll(".split[data-load]").forEach(el => el.classList.add("in"));
    }, first && !reduce ? 350 : 120);
  };
  if (reduce || !pre) { ready(); }
  else if (first) {
    const t0 = performance.now(), dur = 1500;
    const tick = now => {
      const p = clamp((now - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      count.textContent = Math.round(e * 100);
      p < 1 ? requestAnimationFrame(tick) : setTimeout(ready, 180);
    };
    requestAnimationFrame(tick);
  } else {
    html.classList.add("quick");
    requestAnimationFrame(() => requestAnimationFrame(ready));
  }
  // back/forward cache: undo the leaving state
  addEventListener("pageshow", e => { if (e.persisted) { html.classList.remove("leaving"); ready(); } });

  /* ---------- page transitions ---------- */
  document.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (!a || reduce || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank") return;
    const href = a.getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || /^https?:/.test(href)) return;
    const url = new URL(a.href);
    if (url.pathname === location.pathname && url.hash) return; // same-page anchor
    e.preventDefault();
    html.classList.add("quick", "leaving");
    setTimeout(() => { location.href = a.href; }, 650);
  });

  /* ---------- smooth wheel scrolling ---------- */
  let target = scrollY, current = scrollY, smoothing = false;
  if (fine && !reduce) {
    addEventListener("wheel", e => {
      if (e.ctrlKey || e.target.closest("pre")) return;
      e.preventDefault();
      if (!smoothing) { target = current = scrollY; }
      const max = document.documentElement.scrollHeight - innerHeight;
      target = clamp(target + e.deltaY * (e.deltaMode === 1 ? 40 : 1), 0, max);
      smoothing = true;
    }, { passive: false });
    // in-page anchor links glide too
    document.querySelectorAll('a[href*="#"]').forEach(a => a.addEventListener("click", e => {
      const url = new URL(a.href);
      if (url.pathname !== location.pathname) return;
      const el = document.querySelector(url.hash);
      if (!el) return;
      e.preventDefault();
      target = el.getBoundingClientRect().top + scrollY - 20;
      current = scrollY; smoothing = true;
    }));
  }

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add("in");
    if (en.target.classList.contains("facts")) runCounters(en.target);
    if (en.target.classList.contains("reveal-card")) {
      const c = en.target, img = c.querySelector(".frame img");
      setTimeout(() => { c.classList.add("settled"); img.style.transition = "transform .6s cubic-bezier(.16,1,.3,1), filter .7s ease"; }, 2100);
    }
    io.unobserve(en.target);
  }), { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal, .reveal-card, .split:not([data-load]), .giant, .facts").forEach(el => io.observe(el));

  function runCounters(root) {
    root.querySelectorAll(".count").forEach((el, k) => {
      const to = +el.dataset.to, t0 = performance.now() + k * 120, dur = 1600;
      const tick = now => {
        const p = clamp((now - t0) / dur, 0, 1);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /* ---------- tabs with animated quote swap + autoplay ---------- */
  const tabs = [...document.querySelectorAll("[data-tab]")];
  let auto;
  function show(btn) {
    tabs.forEach(x => x.classList.toggle("on", x === btn));
    document.querySelectorAll("[data-panel]").forEach(p => {
      const on = p.dataset.panel === btn.dataset.tab;
      p.hidden = !on;
      if (on) { p.classList.remove("enter"); void p.offsetWidth; p.classList.add("enter"); }
    });
    // restart progress bar
    btn.classList.remove("on"); void btn.offsetWidth; btn.classList.add("on");
    clearTimeout(auto);
    if (!reduce) auto = setTimeout(() => show(tabs[(tabs.indexOf(btn) + 1) % tabs.length]), 7000);
  }
  tabs.forEach(b => b.addEventListener("click", () => show(b)));
  const quote = document.querySelector(".quote");
  if (quote && tabs.length) {
    new IntersectionObserver(([en], obs) => { if (en.isIntersecting) { show(tabs[0]); obs.disconnect(); } }, { threshold: .3 }).observe(quote);
  }

  /* ---------- magnetic elements ---------- */
  if (fine && !reduce) document.querySelectorAll("[data-magnetic]").forEach(el => {
    el.addEventListener("mousemove", e => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      el.style.transform = `translate(${x * .3}px, ${y * .4}px)`;
    });
    el.addEventListener("mouseleave", () => {
      el.style.transition = "transform .7s cubic-bezier(.16,1,.3,1)";
      el.style.transform = "";
      setTimeout(() => el.style.transition = "", 700);
    });
  });

  /* ---------- 3D tilt on cards ---------- */
  if (fine && !reduce) document.querySelectorAll(".work").forEach(card => {
    const f = card.querySelector(".frame");
    card.addEventListener("mousemove", e => {
      const r = f.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      f.style.transform = `rotateY(${px * 7}deg) rotateX(${-py * 7}deg) translateZ(0)`;
    });
    card.addEventListener("mouseleave", () => { f.style.transform = ""; });
  });

  /* ---------- giant name: fit to width ---------- */
  const giant = document.querySelector(".giant");
  function fitGiant() {
    if (!giant) return;
    giant.style.fontSize = "100px";
    const w = [...giant.children].reduce((s, c) => s + c.getBoundingClientRect().width, 0);
    giant.style.fontSize = (100 * giant.clientWidth / w * 0.97) + "px";
  }
  fitGiant();
  document.fonts && document.fonts.ready.then(fitGiant);
  addEventListener("resize", fitGiant);

  /* ---------- the frame loop: scroll, parallax, scrub ---------- */
  const bar = document.querySelector(".progress");
  const top = document.querySelector(".top");
  const par = document.querySelector(".parallax");
  const banner = document.querySelector(".hero-banner");
  const frames = [...document.querySelectorAll(".reveal-card .frame img")];
  let lastY = scrollY;

  function frame() {
    // smooth scroll
    if (smoothing) {
      current = lerp(current, target, 0.1);
      if (Math.abs(target - current) < 0.5) { current = target; smoothing = false; }
      scrollTo(0, current);
    }
    const y = scrollY, dy = y - lastY; lastY = y;

    // progress + header
    const max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    if (top) {
      if (dy > 2 && y > 160) top.classList.add("hide");
      else if (dy < -2 || y < 160) top.classList.remove("hide");
    }

    if (!reduce) {
      // hero parallax
      if (par && banner) {
        const r = banner.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) {
          const p = (innerHeight - r.top) / (innerHeight + r.height);
          par.style.transform = `translateY(${(p - .5) * -90}px) scale(${1 + (1 - p) * .06})`;
        }
      }
      // card image parallax (only after revealed)
      frames.forEach(img => {
        const card = img.closest(".reveal-card");
        if (!card.classList.contains("settled")) return;
        const r = img.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const p = (r.top + r.height / 2) / innerHeight - .5;
        img.style.transform = `scale(${card.matches(":hover") ? 1.15 : 1.08}) translateY(${p * -30}px)`;
        img.style.transitionDelay = "0s";
      });
      // quote scrub
      document.querySelectorAll(".panel:not([hidden]) .scrub").forEach(q => {
        const r = q.getBoundingClientRect();
        const p = clamp((innerHeight * .85 - r.top) / (r.height + innerHeight * .35), 0, 1);
        const words = q.children, n = Math.round(p * words.length);
        for (let k = 0; k < words.length; k++) words[k].classList.toggle("on", k < n);
      });
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
