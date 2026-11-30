/* 侧栏目录保持（并入 search.js：tech/qa/daily 等页只加载这一个脚本） */
(function () {
  var KEY = "dh-sidebar-snapshot";
  function store() {
    try {
      var nav = document.querySelector("#sidebar .context-nav");
      if (nav && nav.querySelector("a")) sessionStorage.setItem(KEY, nav.outerHTML);
    } catch (e) {}
  }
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
})();

/* 全站搜索 v2（2026-11-30）
   1) 顶栏回车：不再跳搜索页，直接在下拉里展开完整结果（可滚动、点空白处关闭）
   2) 下拉底部固定「在全站搜索页打开 →」入口，主动点击才会跳转
   3) 数据源合并：优先 app/search.json（761 条），失败再退 search-index.json
   4) 结果页空态文案不再依赖 items.length（修 undefined） */
(function () {
  var SCRIPT = document.currentScript;
  var PREFIX = SCRIPT ? SCRIPT.src.replace(/assets\/search\.js.*$/, "") : "/";
  var idxPromise = null;

  function loadIdx() {
    if (!idxPromise) {
      idxPromise = fetch(PREFIX + "app/search.json")
        .then(function (r) { return r.ok ? r.json() : Promise.reject(0); })
        .then(function (d) { return (d && d.docs) ? d.docs : []; })
        .catch(function () {
          return fetch(PREFIX + "search-index.json").then(function (r) { return r.json(); })
            .then(function (d) { return Array.isArray(d) ? d : (d.items || []); });
        });
    }
    return idxPromise;
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function hl(text, q) {
    if (!q) return esc(text);
    var lower = text.toLowerCase(), ql = q.toLowerCase();
    var out = "", i = 0, p;
    while ((p = lower.indexOf(ql, i)) !== -1) {
      out += esc(text.slice(i, p)) + "<b>" + esc(text.slice(p, p + q.length)) + "</b>";
      i = p + q.length;
      if (out.length > 6000) break;
    }
    return out + esc(text.slice(i));
  }
  function search(q, items) {
    var ql = q.toLowerCase().trim();
    if (!ql) return [];
    var res = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var t = (it.t || "").toLowerCase(), m = (it.m || it.s || "").toLowerCase(),
          x = (it.x || it.k || "").toLowerCase();
      var score = 0;
      if (t.indexOf(ql) === 0) score += 12;
      else if (t.indexOf(ql) !== -1) score += 8;
      if (m.indexOf(ql) !== -1) score += 3;
      if (x.indexOf(ql) !== -1) score += 1;
      if (score) res.push({ s: score, it: it, pos: x.indexOf(ql) });
    }
    res.sort(function (a, b) { return b.s - a.s || (a.it.d < b.it.d ? 1 : -1); });
    return res;
  }
  function snippet(it, q) {
    var x = it.x || it.k || "", ql = q.toLowerCase(), pos = x.toLowerCase().indexOf(ql);
    if (pos < 0) return x.slice(0, 110) + (x.length > 110 ? "…" : "");
    var s = Math.max(0, pos - 30);
    return (s > 0 ? "…" : "") + x.slice(s, s + 130) + (x.length > s + 130 ? "…" : "");
  }

  /* ---------------- 顶栏下拉 ---------------- */
  var q = document.getElementById("topq");
  var sug = document.getElementById("sug");
  var timer = null, act = -1, mode = "sug", cur = [];

  function hideSug() {
    if (sug) { sug.hidden = true; sug.innerHTML = ""; act = -1; mode = "sug"; cur = []; }
  }
  function sugItem(it, kw, i) {
    var u = it.u || ""; if (u.charAt(0) === "/") u = u.slice(1);
    return '<a class="sug-item" href="' + PREFIX + u + '" data-i="' + i + '">' +
      '<span class="sug-t">' + hl(it.t || "", kw) + '</span>' +
      '<span class="sug-m">' + esc(it.m || it.s || "") + ' · ' + esc(it.d || "") + '</span></a>';
  }
  function renderSug(items, kw) {
    if (!sug) return;
    mode = "sug";
    if (!items.length) {
      sug.innerHTML = '<div class="sug-none">没找到「' + esc(kw) + '」，试试更短的关键词</div>';
      sug.hidden = false; act = -1; return;
    }
    var h = "";
    for (var i = 0; i < items.length; i++) h += sugItem(items[i], kw, i);
    sug.innerHTML = h; sug.hidden = false; act = -1;
  }
  /* 回车：在下拉里直接展开完整结果（不跳转） */
  function renderFull(kw, items) {
    if (!sug) return;
    mode = "full";
    var res = search(kw, items);
    cur = res;
    var head = '<div class="sug-head">' + (res.length ? '「' + esc(kw) + '」找到 ' + res.length + ' 条' : '没找到「' + esc(kw) + '」') +
      '<a class="sug-page" href="' + PREFIX + 'search.html?q=' + encodeURIComponent(kw) + '">全站搜索页 →</a></div>';
    if (!res.length) {
      sug.innerHTML = head + '<div class="sug-none">换个更短的关键词试试</div>';
      sug.hidden = false; act = -1; return;
    }
    var h = head;
    for (var i = 0; i < res.length && i < 30; i++) h += sugItem(res[i].it, kw, i);
    if (res.length > 30) h += '<div class="sug-none">仅显示前 30 条，共 ' + res.length + ' 条</div>';
    h += '<div class="sug-foot"><a class="sug-page" href="' + PREFIX + 'search.html?q=' + encodeURIComponent(kw) + '">在全站搜索页打开 →</a></div>';
    sug.innerHTML = h; sug.hidden = false; act = -1;
  }

  if (q) {
    q.addEventListener("focus", function () { loadIdx(); });
    q.addEventListener("input", function () {
      var kw = q.value.trim();
      clearTimeout(timer);
      if (!kw) { hideSug(); return; }
      timer = setTimeout(function () {
        loadIdx().then(function (items) { renderSug(search(kw, items).slice(0, 8).map(function (r) { return r.it; }), kw); });
      }, 160);
    });
    q.addEventListener("keydown", function (e) {
      var items = sug && !sug.hidden ? sug.querySelectorAll(".sug-item") : [];
      if (e.key === "ArrowDown" && items.length) {
        e.preventDefault(); act = (act + 1) % items.length;
        for (var i = 0; i < items.length; i++) items[i].classList.toggle("act", i === act);
      } else if (e.key === "ArrowUp" && items.length) {
        e.preventDefault(); act = (act - 1 + items.length) % items.length;
        for (var j = 0; j < items.length; j++) items[j].classList.toggle("act", j === act);
      } else if (e.key === "Enter") {
        e.preventDefault();
        var kw = q.value.trim();
        if (!kw) return;
        if (mode === "sug" && act >= 0 && items[act]) {
          var _h = items[act].href;
          if (/^https?:/.test(_h)) { window.open(_h, "_blank", "noopener"); }
          else { location.href = _h; }
          return;
        }
        loadIdx().then(function (all) { renderFull(kw, all); });
      } else if (e.key === "Escape") { hideSug(); q.blur(); }
    });
    q.addEventListener("blur", function () { setTimeout(hideSug, 180); });
    if (sug) {
      sug.addEventListener("mousedown", function (e) { e.preventDefault(); });
      sug.addEventListener("click", function (e) {
        if (e.target.closest(".sug-item") || e.target.closest(".sug-page")) return;
        e.preventDefault();
      });
    }
  }
  document.addEventListener("click", function (e) {
    if (sug && !sug.hidden && !e.target.closest(".searchbox")) hideSug();
  });

  /* 快捷键：/ 或 Ctrl/Command+K */
  document.addEventListener("keydown", function (e) {
    var tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea") return;
    if (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
      var box = document.getElementById("topq") || document.getElementById("pageq");
      if (box) { e.preventDefault(); box.focus(); box.select(); }
    }
  });


  /* ---------------- 搜索结果页 ---------------- */
  var pq = document.getElementById("pageq");
  if (pq) {
    var countEl = document.getElementById("count");
    var resEl = document.getElementById("results");
    var emptyEl = document.getElementById("empty");
    var ptimer = null;

    function renderPage(kw) {
      loadIdx().then(function (items) {
        if (!countEl || !resEl || !emptyEl) return;
        if (!kw) {
          countEl.textContent = "";
          resEl.innerHTML = "";
          emptyEl.hidden = false;
          emptyEl.textContent = "输入关键词开始搜索，全站 " + (items ? items.length : 0) + " 篇文章等你翻牌 ✨";
          return;
        }
        var res = search(kw, items);
        countEl.textContent = res.length ? "“" + kw + "” 找到 " + res.length + " 篇" : "";
        if (!res.length) {
          resEl.innerHTML = "";
          emptyEl.hidden = false;
          emptyEl.textContent = "没找到「" + kw + "」——试试更短的关键词，或换个说法。";
          return;
        }
        emptyEl.hidden = true;
        var show = res.slice(0, 200), h = "";
        for (var i = 0; i < show.length; i++) {
          var it = show[i].it;
          var u = it.u || ""; if (u.charAt(0) === "/") u = u.slice(1);
          h += '<a class="res-card" href="' + PREFIX + u + '">' +
            '<div class="res-t">' + hl(it.t || "", kw) + '</div>' +
            '<div class="res-meta"><span class="badge">' + esc(it.m || it.s || "") + '</span><span class="date">' + esc(it.d || "") + '</span></div>' +
            '<div class="res-x">' + hl(snippet(it, kw), kw) + '</div></a>';
        }
        if (res.length > show.length) h += '<div class="res-more">仅显示前 ' + show.length + ' 条，共 ' + res.length + ' 条，换个更精确的词试试</div>';
        resEl.innerHTML = h;
      });
    }

    var initQ = (new URLSearchParams(location.search)).get("q") || "";
    if (initQ) pq.value = initQ;
    renderPage(initQ.trim());
    pq.addEventListener("input", function () {
      clearTimeout(ptimer);
      ptimer = setTimeout(function () {
        var kw = pq.value.trim();
        renderPage(kw);
        var u = kw ? location.pathname + "?q=" + encodeURIComponent(kw) : location.pathname;
        history.replaceState(null, "", u);
      }, 180);
    });
    pq.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { clearTimeout(ptimer); renderPage(pq.value.trim()); }
      if (e.key === "Escape") { pq.value = ""; renderPage(""); }
    });
  }
})();
