/* 知识体系置顶（2026-11-30 v2）
   1) 页首「置顶」区块：全站置顶（frontmatter pin）+ 本地星标（localStorage.dh-pins）
   2) 列表内：被置顶的行移到各自列表最顶部，并带「置顶」徽标
   3) 文章页：meta 里「☆ 置顶这篇」按钮（本地记忆） */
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
