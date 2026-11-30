/* 站内局部刷新路由（2026-11-30，学 VuePress 的做法）
   - 拦截站内 <a> 点击：fetch 目标页 → 只替换 <main> / 侧栏 / 标题 / TOC → pushState
   - 浏览器前进/后退、Esc、/、⌘K 全兼容；外链、新标签、#锚点、search/aihot 特例放行
   - 失败或目标缺失时自动回退整页跳转，永不卡死 */
(function () {
  "use strict";

  var CORE = ["style.css", "ui.css", "scifi.css", "theme-init.js", "app.js", "search.js", "scifi.js"];
  var state = { nav: false };

  function isSameOrigin(a) {
    try { return new URL(a.href, location.href).origin === location.origin; } catch (e) { return false; }
  }
  function shouldIntercept(a, e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
    if (a.target && a.target !== "_self") return false;
    if (!isSameOrigin(a.href)) return false;
    var h = a.getAttribute("href") || "";
    if (!h || h.charAt(0) === "#" || h.indexOf("javascript:") === 0 || h.indexOf("mailto:") === 0) return false;
    var u = new URL(a.href, location.href);
    if (u.pathname === location.pathname && u.search === location.search && u.hash) return false; /* 纯锚点 */
    if (u.pathname.indexOf("/app") === 0) return false;              /* App 壳页有自己的逻辑 */
    if (/\/assets\/|\.pdf$|\.png$|\.jpg$|\.gif$|\.svg$|\.zip$/.test(u.pathname)) return false;
    if (a.closest(".card-ctl") || a.hasAttribute("data-external")) return false;
    return true;
  }

  function parseDOM(htmlText) {
    var doc = new DOMParser().parseFromString(htmlText, "text/html");
    return {
      title: doc.title || "",
      main: doc.querySelector("main.content, main.xh, main"),
      sidebar: doc.querySelector("#sidebar"),
      bodyClass: doc.body.className || ""
    };
  }

  function swap(parts) {
    var main = document.querySelector("main.content, main.xh, main");
    var sb = document.getElementById("sidebar");
    if (!parts.main || !main) return false;
    main.replaceWith(parts.main);
    if (sb && parts.sidebar) sb.replaceWith(parts.sidebar);
    document.title = parts.title;
    if (parts.bodyClass !== undefined) document.body.className = parts.bodyClass;
    return true;
  }

  function rebindHeadAssets(doc) {
    /* 新页面 <head> 若引用了带新版本号的 css/js，同步替换本页引用，保证样式/脚本最新 */
    try {
      var cur = document.querySelectorAll('link[rel="stylesheet"], script[src*="assets/"]');
      var next = doc.querySelectorAll('link[rel="stylesheet"], script[src*="assets/"]');
      var nextByKey = {};
      [].forEach.call(next, function (el) {
        var k = (el.getAttribute("href") || el.getAttribute("src") || "").split("?")[0].split("/").pop();
        if (k) nextByKey[k] = el;
      });
      [].forEach.call(cur, function (el) {
        var attr = el.tagName === "LINK" ? "href" : "src";
        var k = (el.getAttribute(attr) || "").split("?")[0].split("/").pop();
        if (nextByKey[k]) {
          var nv = nextByKey[k].getAttribute("href") || nextByKey[k].getAttribute("src") || "";
          if (nv && el.getAttribute(attr) !== nv) el.setAttribute(attr, nv);
        }
      });
    } catch (e) {}
  }

  function goto(url, push) {
    window.__routeLog = window.__routeLog || [];
    window.__routeLog.push("goto:"+url);
    if (state.nav) return;
    state.nav = true;
    document.documentElement.setAttribute("data-route-loading", "1");
    var fakeBody = document.querySelector("body");
    fetch(url, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (text) {
        var parts = parseDOM(text);
        if (!swap(parts)) throw new Error("no main");
        rebindHeadAssets(parts.main.ownerDocument || document);
        if (push !== false) history.pushState({}, "", url);
        window.scrollTo(0, 0);
        /* 触发依赖 DOM 的脚本重新初始化：pin/目录保持/进度条都监听 DOMContentLoaded 或自执行 */
        document.dispatchEvent(new CustomEvent("dh:route", { detail: { url: url } }));
      })
      .catch(function (err) { window.__routeLog.push("FAIL:"+((err&&err.message)||err)); location.href = url; })
      .finally(function () { state.nav = false; document.documentElement.removeAttribute("data-route-loading"); });
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a") : null;
    if (!a || !shouldIntercept(a, e)) return;
    e.preventDefault();
    goto(a.href, true);
  }, true);

  /* 重新初始化依赖 DOM 的模块（置顶按钮 / 阅读进度 / 回到顶部 / 导图搜索） */
  document.addEventListener("dh:route", function () {
    try {
      if (window.dhPinInit) window.dhPinInit();
      if (window.dhScifiInit) window.dhScifiInit();
      var mmq = document.getElementById("mmq");
      if (mmq) mmq.dispatchEvent(new Event("input", { bubbles: true }));
    } catch (e) {}
  });

  window.addEventListener("popstate", function () { goto(location.href, false); });
})();
