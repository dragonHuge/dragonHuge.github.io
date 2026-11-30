/* 知识体系：网页端点击置顶（2026-11-30）
   本地置顶存在 localStorage.dh-pins（数组，元素为文章 id），仅当前浏览器生效。
   全局置顶（所有人可见）仍由 md frontmatter 的 pin: true 决定。 */
(function () {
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

  /* ---------- 列表页 ---------- */
  var lists = [].slice.call(document.querySelectorAll("ul.art-list"));
  if (lists.length) {
    lists.forEach(function (ul) {
      if (ul.classList.contains("pinned-list")) return;
      [].forEach.call(ul.children, function (li) {
        var a = li.querySelector('a[href$=".html"]');
        if (!a || li.getAttribute("data-id")) return;
        var id = (a.getAttribute("href") || "").split("/").pop().replace(/\.html$/, "");
        if (!id) return;
        li.setAttribute("data-id", id);
        var b = document.createElement("button");
        b.type = "button";
        b.className = "pin-btn";
        b.setAttribute("data-pin", id);
        b.setAttribute("aria-label", "置顶这篇文章");
        b.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          toggle(id);
          render();
        });
        li.appendChild(b);
      });
    });

    var host = document.querySelector(".content") || document.body;
    var box = null;

    function render() {
      if (!box) {
        box = document.createElement("section");
        box.className = "mypins";
      }
      if (!box.parentNode) {
        var anchor = host.querySelector("ul.art-list, h2.grp-h, h1");
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
        else host.insertBefore(box, host.firstChild);
      }
      var items = [].slice.call(document.querySelectorAll("li[data-id]")).filter(function (li) {
        return has(li.getAttribute("data-id"));
      });
      /* 只保留当前页出现的，去重 */
      var seen = {};
      items = items.filter(function (li) {
        var id = li.getAttribute("data-id");
        if (seen[id]) return false;
        seen[id] = 1;
        return true;
      });
      if (!items.length) {
        box.style.display = "none";
        box.innerHTML = "";
      } else {
        box.style.display = "";
        box.innerHTML = '<h2 class="grp-h">我的置顶 <span class="cnt">' + items.length + '</span></h2>' +
          '<ul class="art-list mypins-list">' +
          items.map(function (li) {
            var a = li.querySelector('a[href$=".html"]');
            var d = li.querySelector(".date");
            return '<li><em class="pin-badge">置顶</em><a href="' + a.getAttribute("href") + '">' +
              a.textContent + '</a>' +
              (d ? '<span class="date" style="margin-left:auto">' + d.textContent + "</span>" : "") +
              "</li>";
          }).join("") + "</ul>";
      }
      [].forEach.call(document.querySelectorAll(".pin-btn[data-pin]"), function (b) {
        var on = has(b.getAttribute("data-pin"));
        b.classList.toggle("on", on);
        b.textContent = on ? "★" : "☆";
        b.title = on ? "取消置顶" : "置顶";
      });
    }
    render();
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
      function paint() {
        var on = has(pid);
        btn.classList.toggle("on", on);
        btn.textContent = on ? "★ 已置顶" : "☆ 置顶这篇";
      }
      btn.addEventListener("click", function () {
        toggle(pid);
        paint();
      });
      meta.appendChild(btn);
      paint();
    }
  }
})();
