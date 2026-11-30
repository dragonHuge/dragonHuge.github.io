/* 侧栏目录保持（2026-11-30 v2）
   所有页面加载时，若侧栏存在「当前栏目目录」（context-nav），先把它写进 sessionStorage；
   全站搜索 / AI 热点页读取并渲染；进入其他栏目页则由该页自己的 context-nav 覆盖。 */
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
