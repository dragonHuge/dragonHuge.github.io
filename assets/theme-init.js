/* 主题预置：在样式表解析前把深色主题打开，避免闪白（2026-11-30） */
(function () {
  try {
    if (localStorage.getItem("dh-theme") === "dark") {
      var l = document.getElementById("themeDark");
      if (l) l.disabled = false;
      document.documentElement.setAttribute("data-theme", "dark");
    }
  } catch (e) {}
})();
