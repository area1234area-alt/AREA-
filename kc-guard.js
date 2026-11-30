/* 課長サイト：スクリーンショット・保存の対策（全ページ）
   ※ ホームページではスマホ本体のスクショは止められないので、「撮りにくくする」「撮られても出どころが分かる」対策
   ・うっすら透かし（課長の名前）を画面全体に重ねる
   ・画像の長押し保存・右クリック・ドラッグ・文字のコピーを止める（入力欄は除く）
   ・パソコンで PrintScreen を押したとき／画面切り取りツールなどでほかの窓に移ったとき、画面を隠す
   ・印刷では中身を出さない */
(function () {
  var d = document, de = d.documentElement;
  var mark = "ナイトワーク探すなら課長";
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><text x="0" y="110" transform="rotate(-24 160 100)" font-family="sans-serif" font-size="17" font-weight="700" fill="rgba(255,255,255,.06)" stroke="rgba(120,100,120,.07)" stroke-width=".5">' + mark + '</text></svg>';
  var css = ""
    + "body::after{content:'';position:fixed;inset:0;z-index:2147483000;pointer-events:none;background:url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\") repeat}"
    + "body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}"
    + "input,textarea,select,[contenteditable]{-webkit-user-select:text;user-select:text}"
    + "img,video,picture{-webkit-user-drag:none;user-drag:none;-webkit-touch-callout:none;pointer-events:auto}"
    + ".kc-hide-all{filter:blur(18px) brightness(.4)!important}"
    + ".kc-shield{position:fixed;inset:0;z-index:2147483600;display:none;align-items:center;justify-content:center;background:rgba(10,8,12,.92);color:#F1DA9C;font:700 15px/1.8 sans-serif;text-align:center;padding:24px}"
    + "@media print{body{display:none!important}}";
  var st = d.createElement("style"); st.textContent = css; (d.head || de).appendChild(st);

  // 右クリック・長押しメニュー、ドラッグ、コピー（入力欄以外）を止める
  var inField = function (t) { return t && t.closest && t.closest("input,textarea,select,[contenteditable]"); };
  d.addEventListener("contextmenu", function (e) { if (!inField(e.target)) e.preventDefault(); });
  d.addEventListener("dragstart", function (e) { if (e.target && /^(IMG|VIDEO|PICTURE|A)$/.test(e.target.tagName)) e.preventDefault(); });
  d.addEventListener("copy", function (e) { if (!inField(e.target)) { e.preventDefault(); } });
  d.addEventListener("cut", function (e) { if (!inField(e.target)) e.preventDefault(); });

  // パソコン向け：PrintScreen・切り取りツール対策
  var touch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  var shield;
  function ensure() {
    if (shield) return shield;
    shield = d.createElement("div"); shield.className = "kc-shield"; shield.setAttribute("aria-hidden", "true");
    shield.textContent = "画面の保存はご遠慮ください";
    d.body.appendChild(shield); return shield;
  }
  function hide(ms) {
    if (!d.body) return;
    ensure().style.display = "flex"; d.body.classList.add("kc-hide-all");
    clearTimeout(hide.t);
    if (ms) hide.t = setTimeout(show, ms);
  }
  function show() { if (shield) shield.style.display = "none"; if (d.body) d.body.classList.remove("kc-hide-all"); }
  window.addEventListener("keyup", function (e) {
    if (e.key === "PrintScreen" || e.keyCode === 44) {
      try { navigator.clipboard && navigator.clipboard.writeText(""); } catch (x) {}
      hide(1500);
    }
  });
  window.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase();
    // Win+Shift+S、Mac の ⌘+Shift+3/4/5、印刷・保存のショートカット
    if ((e.shiftKey && (e.metaKey || e.ctrlKey) && /^[345s]$/.test(k)) || ((e.metaKey || e.ctrlKey) && /^[ps]$/.test(k))) {
      if ((e.metaKey || e.ctrlKey) && /^[ps]$/.test(k) && !e.shiftKey) e.preventDefault();
      hide(1500);
    }
  });
  if (!touch) {
    window.addEventListener("blur", function () { hide(0); });
    window.addEventListener("focus", show);
    d.addEventListener("visibilitychange", function () { if (d.visibilityState === "visible") show(); });
  }
})();
