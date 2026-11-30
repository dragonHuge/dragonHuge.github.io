/* 网页端置顶（2026-11-30，原 pin.js；支持局部刷新后重跑） */
window.dhPinInit = function () {
  var KEY = "dh-pins";
  var pins = [];
  try { pins = JSON.parse(localStorage.getItem(KEY) || "[]") || []; } catch (e) { pins = []; }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(pins)); } catch (e) {} }
  function has(id) { return pins.indexOf(id) >= 0; }
  function toggle(id) {
    var i = pins.indexOf(id);
    if (i >= 0) pins.splice(i, 1); else pins.push(id);
    save();
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  /* ---------- 文章页 ---------- */
  var art = document.querySelector("article[data-pid]");
  if (art) {
    var pid = art.getAttribute("data-pid");
    var meta = art.querySelector(".meta");
    if (meta && pid) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pin-btn pin-inline";
      var paint = function () {
        var on = has(pid);
        btn.classList.toggle("on", on);
        btn.textContent = on ? "★ 已置顶" : "☆ 置顶这篇";
      };
      btn.addEventListener("click", function () { toggle(pid); paint(); });
      meta.appendChild(btn);
      paint();
    }
  }

  /* ---------- 列表页 ---------- */
  var listEls = [].slice.call(document.querySelectorAll("ul.art-list"));
  if (!listEls.length) return;

  var IDX = null;
  function loadIdx() {
    if (IDX) return Promise.resolve(IDX);
    return fetch("/writing/index.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (d) { IDX = d || []; return IDX; })
      .catch(function () { IDX = []; return IDX; });
  }

  function ensureBox() {
    var b = document.getElementById("pinBox");
    if (!b) {
      b = document.createElement("section");
      b.className = "mypins";
      b.id = "pinBox";
    }
    if (!b.parentNode) {
      var h1 = document.querySelector(".content h1");
      if (h1 && h1.parentNode) h1.insertAdjacentElement("afterend", b);
      else {
        var host = document.querySelector(".content") || document.body;
        host.insertBefore(b, host.firstChild);
      }
    }
    return b;
  }

  function render() {
    var rows = [].slice.call(document.querySelectorAll("ul.art-list:not(.pinned-list) li"));
    var ids = [];
    rows.forEach(function (li) {
      var a = li.querySelector('a[href$=".html"]');
      if (!a) return;
      var id = li.getAttribute("data-id") ||
        (a.getAttribute("href") || "").split("/").pop().replace(/\.html$/, "");
      li.setAttribute("data-id", id);
      var global = li.getAttribute("data-pin") === "1";
      if (global && ids.indexOf(id) < 0) ids.push(id);
      if (has(id) && ids.indexOf(id) < 0) ids.push(id);
    });

    loadIdx().then(function (idx) {
      var map = {};
      (idx || []).forEach(function (x) { map[x.id] = x; });

      /* 页首区块 */
      var b = ensureBox();
      if (!ids.length) { b.style.display = "none"; b.innerHTML = ""; }
      else {
        b.style.display = "";
        b.innerHTML = '<h2 class="grp-h">置顶 <span class="cnt">' + ids.length + "</span></h2>" +
          '<ul class="art-list pinned-list">' + ids.map(function (id) {
            var x = map[id] || {}, t = x.t || id, d = x.d || "";
            return '<li><em class="pin-badge">置顶</em>' +
              '<a href="/writing/' + id + '.html">' + esc(t) + "</a>" +
              (d ? '<span class="date" style="margin-left:auto">' + esc(d) + "</span>" : "") +
              "</li>";
          }).join("") + "</ul>";
      }

      /* 各列表：置顶行移到最上面，徽标 + 星标按钮 */
      [].forEach.call(listEls, function (ul) {
        if (ul.classList.contains("pinned-list")) return;
        var lis = [].slice.call(ul.children).filter(function (li) { return li.getAttribute("data-id"); });
        var pinned = lis.filter(function (li) { return ids.indexOf(li.getAttribute("data-id")) >= 0; });
        if (pinned.length) {
          pinned.reverse().forEach(function (li) { ul.insertBefore(li, ul.firstChild); });
          lis.filter(function (li) { return pinned.indexOf(li) < 0; })
            .forEach(function (li) { ul.appendChild(li); });
        }
        lis.forEach(function (li) {
          var id = li.getAttribute("data-id");
          var on = ids.indexOf(id) >= 0;
          var badge = li.querySelector(".pin-badge");
          if (on && !badge) {
            badge = document.createElement("em");
            badge.className = "pin-badge";
            badge.textContent = "置顶";
            li.insertBefore(badge, li.firstChild);
          } else if (!on && badge) badge.remove();
          var sb = li.querySelector(".pin-btn");
          if (!sb) {
            sb = document.createElement("button");
            sb.type = "button";
            sb.className = "pin-btn";
            sb.setAttribute("aria-label", "置顶这篇文章");
            li.appendChild(sb);
          }
          sb.setAttribute("data-pin", id);
          sb.classList.toggle("on", has(id));
          sb.textContent = has(id) ? "★" : "☆";
          sb.title = has(id) ? "取消置顶" : "置顶";
        });
      });
    });
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest(".pin-btn[data-pin]") : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    toggle(b.getAttribute("data-pin"));
    render();
  });

  render();
};
window.dhPinInit();

/* 侧栏目录保持（2026-11-30） */
(function () {
  var KEY = "dh-sidebar-snapshot";
  function store() {
    try {
      var nav = document.querySelector("#sidebar .context-nav");
      if (nav && nav.querySelector("a")) sessionStorage.setItem(KEY, nav.outerHTML);
    } catch (e) {}
  }
  window.dhSidebarKeep = { store: store, restore: restore };
  function restore() {
    try {
      var sb = document.querySelector("#sidebar .primary-nav");
      if (!sb) return;
      var isKeep = location.pathname === "/search.html" || location.pathname.indexOf("/aihot") === 0;
      var old = sb.querySelector(".context-nav");
      if (!isKeep) {
        if (old) old.remove();
        return;
      }
      if (old) old.remove();
      var html = sessionStorage.getItem(KEY);
      if (!html) return;
      sb.insertAdjacentHTML("beforeend", html);
      [].forEach.call(sb.querySelectorAll(".context-nav .active"), function (a) { a.classList.remove("active"); });
    } catch (e) {}
  }
  store();
  restore();
  // 供 router 在局部刷新后重跑
  document.addEventListener("dh:route", function () { store(); restore(); });
  document.addEventListener("dh:route", function () {
    window.dhPinInit();
    try { if (window.__feishuBoardBoot) window.__feishuBoardBoot(); } catch (e) {}
    try { if (window.__feishuLightboxInit) window.__feishuLightboxInit(); } catch (e) {}
    /* extra script 动态注入时 readyState 已 complete，脚本自己不会 boot —— 载入完成后手动 boot */
    [].forEach.call(document.querySelectorAll('script[src*="board-viewer.js"]'), function (el) {
      if (el.__bound) return;
      el.__bound = 1;
      el.addEventListener("load", function () {
        try { if (window.__feishuBoardBoot) window.__feishuBoardBoot(); } catch (e) {}
      });
    });
    setTimeout(function () {
      try { if (window.__feishuBoardBoot) window.__feishuBoardBoot(); } catch (e) {}
    }, 400);
  });
})();

(function () {
  var btn = document.getElementById("menuBtn");
  var side = document.getElementById("sidebar");
  var mask = document.getElementById("mask");
  var closeBtn = document.getElementById("sidebarClose");
  if (btn && side) {
    function close() {
      side.classList.remove("open");
      if (mask) mask.classList.remove("show");
      btn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("nav-open");
    }
    btn.addEventListener("click", function () {
      side.classList.toggle("open");
      var on = side.classList.contains("open");
      if (mask) mask.classList.toggle("show", on);
      btn.setAttribute("aria-expanded", on ? "true" : "false");
      document.body.classList.toggle("nav-open", on);
    });
    if (mask) mask.addEventListener("click", close);
    if (closeBtn) closeBtn.addEventListener("click", close);
    side.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("a")) close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && side.classList.contains("open")) {
        close();
        btn.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.matchMedia && window.matchMedia("(min-width: 1080px)").matches) close();
    });
  }
  /* 侧栏当前文章滚进可视区（只动侧栏容器，不动页面） */
  var act = document.querySelector(".context-nav a.art.active");
  if (act && act.scrollIntoView) {
    try { act.scrollIntoView({ block: "nearest" }); } catch (e) { act.scrollIntoView(false); }
  }
})();

/* ---- 文章页本篇目录：scrollspy / 收起状态持久化 / 跳转焦点跟随 ---- */
(function () {
  var tocBox = document.getElementById("tocBox");
  if (tocBox) {
    try { if (localStorage.getItem("tocClosed") === "1") tocBox.removeAttribute("open"); } catch (e) {}
    tocBox.addEventListener("toggle", function () {
      try { localStorage.setItem("tocClosed", tocBox.open ? "0" : "1"); } catch (e) {}
    });
  }
  var links = [].slice.call(document.querySelectorAll(".toc-list a"));
  if (!links.length) return;
  var heads = links.map(function (a) {
    return document.getElementById(a.getAttribute("href").slice(1));
  }).filter(Boolean);
  heads.forEach(function (h) { h.tabIndex = -1; });
  var cur = null, raf = 0;
  function mark(h) {
    if (!h || h === cur) return;
    cur = h;
    var id = "#" + h.id;
    links.forEach(function (a) {
      var on = a.getAttribute("href") === id;
      a.classList.toggle("on", on);
      if (on && a.scrollIntoView) a.scrollIntoView({ block: "nearest" });
    });
  }
  function spy() {
    raf = 0;
    if (!heads.length) return;
    var line = window.scrollY + window.innerHeight * 0.3, c = heads[0];
    for (var i = 0; i < heads.length; i++) {
      if (heads[i].getBoundingClientRect().top + window.scrollY <= line) c = heads[i];
      else break;
    }
    mark(c);
  }
  window.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(spy); }, { passive: true });
  window.addEventListener("resize", function () { if (!raf) raf = requestAnimationFrame(spy); }, { passive: true });
  spy();
  links.forEach(function (a) {
    a.addEventListener("click", function (e) {
      var h = document.getElementById(a.getAttribute("href").slice(1));
      if (!h) return;
      /* 2026-12-01：懒加载图会改变布局，锚点跳转后布局仍漂移 → 300/700/1200ms 三次校准 */
      [300, 700, 1200].forEach(function (t) {
        setTimeout(function () {
          var hh = document.getElementById(a.getAttribute("href").slice(1));
          if (hh) {
            var top = hh.getBoundingClientRect().top + window.scrollY - 76;
            if (Math.abs(hh.getBoundingClientRect().top - 76) > 4) window.scrollTo(0, top);
            hh.focus({ preventScroll: true });
          }
        }, t);
      });
    });
  });
})();

/* 版本自更新（2026-11-21）：站点重建后，App/浏览器自动感知并刷新 */
(function () {
  var KEY = "dh-build";
  function fetchVer() {
    return fetch("/version.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  fetchVer().then(function (v) {
    if (v && v.build && !localStorage.getItem(KEY)) localStorage.setItem(KEY, v.build);
  });
  function check() {
    if (document.visibilityState !== "visible") return;
    fetchVer().then(function (v) {
      if (!v || !v.build) return;
      var seen = localStorage.getItem(KEY);
      if (seen && seen !== v.build) {
        var u = new URL(location.href);
        u.searchParams.set("v", v.build);
        location.replace(u.toString());
        return;
      }
      localStorage.setItem(KEY, v.build);
    });
  }
  document.addEventListener("visibilitychange", check);
  window.addEventListener("focus", check);
  setInterval(check, 10 * 60 * 1000);

  /* App 内显示手动刷新按钮（浏览器里不显示） */
  if (window.Capacitor) {
    var b = document.createElement("button");
    b.className = "app-refresh";
    b.type = "button";
    b.title = "刷新内容";
    b.textContent = "↻";
    b.addEventListener("click", function () {
      var u = new URL(location.href);
      u.searchParams.set("v", Date.now());
      location.replace(u.toString());
    });
    document.body.appendChild(b);
  }
})();

/* App：返回键/手势 → 网页后退；根页面最小化（2026-11-22） */
(function () {
  var C = window.Capacitor;
  if (!C || !C.Plugins || !C.Plugins.App) return;
  var App = C.Plugins.App;
  App.addListener("backButton", function () {
    if (window.history.length > 1) { window.history.back(); }
    else if (typeof App.minimizeApp === "function") { App.minimizeApp(); }
    else { App.exitApp(); }
  });
})();

/* 顶部模式切换：网站版 → App 版（2026-11-22 统一到右上角） */
(function () {
  var ms = document.getElementById("modeSwitch");
  if (!ms) return;
  ms.addEventListener("click", function () {
    try { localStorage.removeItem("dh-web-until"); } catch (e) {}
    location.href = "/app/";
  });
})();

/* 只有「真的在 App 壳里」才进 App 版；网页端（含手机浏览器、窄窗口）固定网页版。
   2026-11-30 修复：原先 innerWidth<820 或手机 UA 就把首页顶到 /app/，
   导致网页端进主页/点目录被「乱跳」到 App 版。 */
(function () {
  var inApp = !!window.Capacitor;
  if (!inApp) {
    try { localStorage.removeItem("dh-style"); } catch (e) {}
    return;
  }
  var p = location.pathname;
  if (p === "/app" || p.indexOf("/app/") === 0) return;
  if (p !== "/" && p !== "/index.html") return;
  var d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  location.replace("/app/?d=" + d);
})();


/* 站内页面在 App 内自动切换为 App 布局（app-mode-auto） */
(function () {
  var inApp = !!window.Capacitor;
  if (!inApp) return;
  if (location.pathname.indexOf("/app") === 0) return;
  if (document.body.classList.contains("app-mode")) return;
  document.body.classList.add("app-mode");
  var st = document.createElement("style");
  st.id = "app-mode-auto";
  st.textContent = [
    "body.app-mode{background:#eceae3;-webkit-tap-highlight-color:transparent}",
    "body.app-mode .sidebar,body.app-mode .mask,body.app-mode .menu-btn{display:none!important}",
    "body.app-mode .mode-switch{display:none!important}",
    "body.app-mode .layout{display:block!important}",
    "body.app-mode .content{margin:0 auto!important;max-width:560px!important;padding:16px 18px 96px!important}",
    "body.app-mode .topbar{position:sticky;top:0;z-index:90;background:rgba(251,250,246,.94);backdrop-filter:saturate(1.4) blur(14px);border-bottom:1px solid var(--line);padding:env(safe-area-inset-top) 12px 0;gap:8px}",
    "body.app-mode .brand-sub{display:none}",
    "body.app-mode .art-page > *{max-width:none!important}",
    "body.app-mode .toc-wrap{display:none!important}",
    "body.app-mode .md{font-size:15.5px;line-height:1.9}",
    "body.app-mode .md table{display:block;overflow-x:auto}",
    "body.app-mode .md pre{overflow-x:auto}",
    "body.app-mode .app-back{width:32px;height:32px;flex:none;display:grid;place-items:center;border:1px solid var(--line);border-radius:9px;background:var(--panel);color:var(--muted);font-size:16px;cursor:pointer}",
    "body.app-mode .app-tabbar{position:fixed;left:0;right:0;bottom:0;z-index:95;height:calc(56px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom);display:flex;background:#fff;border-top:1px solid var(--line)}",
    "body.app-mode .app-tabbar a{flex:1;display:flex;align-items:center;justify-content:center;font-size:12.5px;color:#6b6f6d;text-decoration:none}",
    "body.app-mode .app-tabbar a:active{color:#0e7a52}"
  ].join("");
  document.head.appendChild(st);
  var bar = document.querySelector(".topbar");
  if (bar && !document.querySelector(".app-back")) {
    var b = document.createElement("button");
    b.className = "app-back"; b.type = "button"; b.setAttribute("aria-label", "返回");
    b.textContent = "←";
    b.addEventListener("click", function () {
      if (window.history.length > 1) window.history.back();
      else location.href = "/app/";
    });
    bar.insertBefore(b, bar.firstChild);
  }
  if (!document.querySelector(".app-tabbar")) {
    var nav = document.createElement("nav");
    nav.className = "app-tabbar";
    nav.innerHTML = '<a href="/app/#home">首页</a><a href="/app/#kb">知识</a><a href="/app/#qa">问答</a><a href="/app/#me">我的</a>';
    document.body.appendChild(nav);
  }
})();

/* 「我的知识体系」计数动态同步（2026-11-24）
   新增文章后只需发 /writing/count.json，不用重发全站 500+ 页面 */
(function () {
  var els = document.querySelectorAll('a[href$="writing/index.html"] .nav-count');
  if (!els.length) return;
  fetch('/writing/count.json', { cache: 'force-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || typeof d.n !== 'number') return;
      [].forEach.call(els, function (e) { e.textContent = d.n; });
    })
    .catch(function () {});
})();

/* 主题样式强制刷新（2026-11-30）：页面里 ui.css / scifi.css 没有版本号，
   CDN 会缓存旧版。这里统一加 ?v=，保证样式改动立刻生效。 */
(function () {
  var V = "20261130c";
  try {
    var els = document.querySelectorAll('link[rel="stylesheet"], script[src*="search.js"]');
    [].forEach.call(els, function (el) {
      var attr = el.tagName === "SCRIPT" ? "src" : "href";
      var h = el.getAttribute(attr) || "";
      if (!h || /[?&]v=/.test(h)) return;
      if (!/assets\/(ui\.css|scifi\.css|search\.js)/.test(h)) return;
      var sep = h.indexOf("?") >= 0 ? "&" : "?";
      el.setAttribute(attr, h + sep + "v=" + V);
    });
  } catch (e) {}
})();
