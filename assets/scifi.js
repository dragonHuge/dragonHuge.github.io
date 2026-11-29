/* DragonHuge · SCI-FI 交互层（2026-11-29）
   只做三件事：阅读进度、侧栏目录折叠、回到顶部。不改任何既有逻辑。 */
(function () {
  "use strict";

  /* ---- 1. 阅读进度条（仅文章页） ---- */
  var art = document.querySelector(".content.art-page");
  if (art) {
    var bar = document.createElement("div");
    bar.className = "scifi-progress";
    document.body.appendChild(bar);
    var tick = function () {
      var r = art.getBoundingClientRect();
      var total = (r.height - window.innerHeight) + 200;
      var done = Math.min(1, Math.max(0, (-r.top + 120) / Math.max(1, total)));
      bar.style.width = (done * 100).toFixed(2) + "%";
    };
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    tick();
  }

  /* ---- 2. 侧栏：三级目录分组可折叠 ---- */
  var groups = [].slice.call(document.querySelectorAll(".nav-group"));
  groups.forEach(function (g, i) {
    var label = g.querySelector(".nav-label");
    if (!label) return;
    var key = "scifi-nav-" + (label.textContent || "").trim() + "-" + i;
    // 当前页所在分组强制展开
    var hasActive = !!g.querySelector(".nav-link.active");
    try {
      if (!hasActive && localStorage.getItem(key) === "1") g.classList.add("collapsed");
    } catch (e) {}
    label.setAttribute("role", "button");
    label.setAttribute("tabindex", "0");
    var toggle = function () {
      g.classList.toggle("collapsed");
      try { localStorage.setItem(key, g.classList.contains("collapsed") ? "1" : "0"); } catch (e) {}
    };
    label.addEventListener("click", toggle);
    label.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
  });

  /* ---- 3. 回到顶部 ---- */
  var top = document.createElement("button");
  top.className = "scifi-top";
  top.type = "button";
  top.setAttribute("aria-label", "回到顶部");
  top.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.appendChild(top);
  top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  window.addEventListener("scroll", function () {
    top.classList.toggle("show", window.scrollY > 600);
  }, { passive: true });
})();
