/* runs before the page paints */
(() => {
  // refuse to be shown inside another site's frame (clickjacking guard)
  if (window.top !== window.self) {
    try { window.top.location.replace(window.self.location.href); } catch (e) { document.documentElement.style.display = "none"; }
  }
  document.documentElement.classList.add("js");
})();
