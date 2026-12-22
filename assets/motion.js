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
        } else if (n.nodeType === 1 && n.classList.contains("nosplit")) {
          const w = document.createElement("span"); w.className = "w";
          const wi = document.createElement("span"); wi.className = "wi";
          wi.style.setProperty("--d", (i++ * 0.06).toFixed(2));
          n.replaceWith(w); wi.append(n); w.append(wi);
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
  const frames = [...document.querySelectorAll(".reveal-card:not(.project) .frame img")];  // projects stay unzoomed so screenshots show in full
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

/* leadership photos: color fills in from the center when the photo reaches the middle of the screen */
(() => {
  const shots = document.querySelectorAll(".tint");
  if (!shots.length) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
    shots.forEach((s) => s.classList.add("on"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle("on", e.isIntersecting));
  }, { rootMargin: "-30% 0px -30% 0px" });
  shots.forEach((s) => io.observe(s));
})();

/* hero banner: dots swell under the cursor and the orange target tracks it */
(() => {
  const svg = document.querySelector(".hero-banner svg");
  if (!svg || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const dots = [...svg.querySelectorAll(".row circle")].map((c) => ({
    el: c, x: +c.getAttribute("cx"), y: +c.getAttribute("cy"), r: +c.getAttribute("r"),
    fill: c.getAttribute("fill"), op: c.getAttribute("opacity"), on: false,
  }));
  const aim = svg.querySelector(".aim");
  const home = { x: +aim.dataset.x, y: +aim.dataset.y };
  const RADIUS = 170, GROW = 7;
  const pt = svg.createSVGPoint();
  let target = { ...home }, lens = { ...home }, strength = 0, want = 0, ret = { x: 0, y: 0 }, raf = 0;

  const toSvg = (e) => {
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    return { x: p.x, y: p.y };
  };
  svg.addEventListener("pointermove", (e) => { target = toSvg(e); want = 1; kick(); });
  svg.addEventListener("pointerleave", () => { want = 0; target = { ...home }; kick(); });

  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick() {
    raf = 0;
    lens.x += (target.x - lens.x) * 0.2; lens.y += (target.y - lens.y) * 0.2;
    strength += (want - strength) * 0.12;
    // the reticle drifts after the cursor a little more slowly than the lens
    ret.x += ((want ? target.x - home.x : 0) - ret.x) * 0.08;
    ret.y += ((want ? target.y - home.y : 0) - ret.y) * 0.08;
    aim.style.transform = `translate(${ret.x.toFixed(1)}px, ${ret.y.toFixed(1)}px)`;

    for (const d of dots) {
      const dist = Math.hypot(d.x - lens.x, d.y - lens.y);
      if (dist < RADIUS && strength > 0.01) {
        const k = (1 - dist / RADIUS) ** 2 * strength;
        d.el.setAttribute("r", (d.r + GROW * k).toFixed(2));
        if (k > 0.15) { d.el.setAttribute("fill", "#f2f2f2"); d.el.setAttribute("opacity", "1"); }
        else { d.el.setAttribute("fill", d.fill); d.el.setAttribute("opacity", d.op); }
        d.on = true;
      } else if (d.on) {
        d.el.setAttribute("r", d.r); d.el.setAttribute("fill", d.fill); d.el.setAttribute("opacity", d.op);
        d.on = false;
      }
    }
    const moving = Math.abs(target.x - lens.x) + Math.abs(target.y - lens.y) > 0.5 ||
      Math.abs(want - strength) > 0.01 || Math.hypot(ret.x - (want ? target.x - home.x : 0), ret.y - (want ? target.y - home.y : 0)) > 0.5;
    if (moving) kick();
  }
})();

/* headline joke: the swear word gets struck through after people have read it */
(() => {
  const cuss = document.querySelector(".cuss");
  if (!cuss) return;
  const html = document.documentElement;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { cuss.classList.add("struck", "still"); return; }
  const go = () => setTimeout(() => cuss.classList.add("struck"), 2100);
  if (html.classList.contains("ready")) go();
  else new MutationObserver((_, mo) => {
    if (html.classList.contains("ready")) { mo.disconnect(); go(); }
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
})();

/* headline joke: "Breaking" cracks in two once the headline is in */
(() => {
  const brk = document.querySelector(".brk");
  if (!brk) return;
  const html = document.documentElement;
  const crack = () => {
    const mask = brk.closest(".w");
    if (mask) mask.style.overflow = "visible";   // let the pieces move past the reveal mask
    brk.classList.add("broken");
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { brk.classList.add("still"); crack(); return; }
  const go = () => setTimeout(crack, 1450);
  if (html.classList.contains("ready")) go();
  else new MutationObserver((_, mo) => {
    if (html.classList.contains("ready")) { mo.disconnect(); go(); }
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
})();

/* headline: a glint of light sweeps across "kept secure." like polished metal */
(() => {
  const metal = document.querySelector(".metal");
  if (!metal || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const html = document.documentElement;
  let visible = true;
  const glint = () => {
    if (metal.classList.contains("glint")) return;
    metal.classList.add("glint");
  };
  metal.addEventListener("animationend", (e) => { if (e.animationName === "glint") metal.classList.remove("glint"); });
  metal.addEventListener("pointerenter", glint);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(metal);
  const start = () => {
    glint();
    setInterval(() => { if (visible && !document.hidden) glint(); }, 6000);
  };
  const go = () => setTimeout(start, 3100);       // right after the strikethrough lands
  if (html.classList.contains("ready")) go();
  else new MutationObserver((_, mo) => {
    if (html.classList.contains("ready")) { mo.disconnect(); go(); }
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
})();

