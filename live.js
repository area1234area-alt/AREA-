/* 管理画面で変えた内容をサイトに反映する（shops.js の直後に読み込む）
   ・LINEのURL、課長のコメント、お知らせ
   ・店舗の上書き（項目の書き換え・非表示・新規追加）
   ・管理画面で書いたブログ記事
   ・店舗ページの「共有」ボタン（共有リンクは管理画面で決めた時間で自動的に消える） */
(function () {
  var D = null;
  try {
    var x = new XMLHttpRequest();
    x.open("GET", "/api/data", false); x.send();
    if (x.status === 200) D = JSON.parse(x.responseText);
  } catch (e) {}
  window.KC = D && D.ok ? D : { settings: {}, shops: {}, posts: [] };
  var st = window.KC.settings || {};
  if (st.line) window.RV_LINE = st.line;

  // 店舗の上書き
  var ov = window.KC.shops || {}, list = window.RV_SHOPS || [], seen = {};
  list.forEach(function (s) {
    seen[s.id] = 1; var o = ov[s.id]; if (!o) return;
    for (var k in o) if (k !== "hidden" && k !== "updatedAt" && k !== "isNew") s[k] = o[k];
    if (o.hidden) s.hold = "管理画面で非表示";
  });
  Object.keys(ov).forEach(function (id) {
    var o = ov[id]; if (seen[id] || !o.isNew || !o.name || o.hidden) return;
    var s = { id: id, keys: [o.name], added: new Date(o.updatedAt || Date.now()).toISOString().slice(0, 10) };
    for (var k in o) if (k !== "hidden" && k !== "updatedAt" && k !== "isNew") s[k] = o[k];
    s.genre = s.genre || "その他"; s.area = s.area || "大阪"; list.unshift(s);
  });

  // 管理画面で書いたブログ記事を、ブログ一覧の先頭に足す
  var inBlog = /\/blog\//.test(location.pathname);
  (window.KC.posts || []).forEach(function (p) {
    window.RV_BLOG = window.RV_BLOG || [];
    window.RV_BLOG.unshift({ slug: p.slug, date: p.date, cat: p.cat, title: p.title, desc: p.desc, img: "", href: (inBlog ? "" : "blog/") + "post.html?s=" + encodeURIComponent(p.slug) });
  });

  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  document.addEventListener("DOMContentLoaded", function () {
    // LINEバナー
    [].forEach.call(document.querySelectorAll(".kc-line-bn"), function (a) { if (window.RV_LINE) a.href = window.RV_LINE; });
    // 課長のコメント
    if (st.kachoComment) { var p = document.querySelector(".kc-intro .kc-bub p"); if (p) p.textContent = st.kachoComment; }
    // お知らせ
    if (st.notice) {
      var h = document.querySelector(".hero, main"); if (h) {
        var n = document.createElement("div"); n.className = "kc-notice"; n.textContent = st.notice;
        h.parentNode.insertBefore(n, h);
      }
    }
    // 店舗ページの共有ボタン
    var head = document.getElementById("shopHead");
    if (head && window.RV && location.pathname.indexOf("shop") > -1) {
      var id = new URLSearchParams(location.search).get("id") || "", S = RV.byId(id);
      if (!S) return;
      var hrs = Math.max(1, Number(st.shareHours) || 12);
      var box = document.createElement("div"); box.className = "kc-share";
      box.innerHTML = '<button type="button" class="kc-share-btn">このお店を共有する</button><p class="kc-share-note">共有リンクは<b>' + hrs + '時間</b>で自動的に消えます</p><div class="kc-share-out" hidden></div>';
      var kana = document.getElementById("kana"); (kana && kana.parentNode === head ? kana : head.lastChild).insertAdjacentElement("afterend", box);
      var out = box.querySelector(".kc-share-out"), btn = box.querySelector("button");
      btn.onclick = function () {
        btn.disabled = true; btn.textContent = "リンクを作っています…";
        var shop = {}; ["name", "kana", "genre", "style", "area", "areaLabel", "access", "hours", "wait", "pay", "paySub", "back", "deduct", "other"].forEach(function (f) { if (S[f]) shop[f] = String(S[f]); });
        fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: S.id, shop: shop }) })
          .then(function (r) { return r.json(); })
          .then(function (j) {
            btn.disabled = false; btn.textContent = "このお店を共有する";
            if (!j.ok) { out.hidden = false; out.textContent = j.error || "リンクを作れませんでした"; return; }
            var txt = S.name + "（" + (S.areaLabel || S.area) + "・" + S.genre + "）のお店情報です。このリンクは" + j.hours + "時間で消えます。";
            var u = j.url, eu = encodeURIComponent(u), et = encodeURIComponent(txt);
            out.hidden = false;
            out.innerHTML = '<input type="text" readonly value="' + esc(u) + '" aria-label="共有リンク">' +
              '<div class="kc-share-row"><button type="button" data-copy>コピー</button>' +
              '<a href="https://social-plugins.line.me/lineit/share?url=' + eu + '" target="_blank" rel="noopener">LINEで送る</a>' +
              '<a href="https://twitter.com/intent/tweet?text=' + et + '&url=' + eu + '" target="_blank" rel="noopener">Xで送る</a>' +
              (navigator.share ? '<button type="button" data-native>ほかのアプリ</button>' : '') + '</div>';
            out.querySelector("[data-copy]").onclick = function () {
              var i = out.querySelector("input"); i.select();
              (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { this.textContent = "コピーしました"; }.bind(this), function () { document.execCommand("copy"); });
            };
            var nb = out.querySelector("[data-native]"); if (nb) nb.onclick = function () { navigator.share({ title: S.name, text: txt, url: u }).catch(function () {}); };
          })
          .catch(function () { btn.disabled = false; btn.textContent = "このお店を共有する"; out.hidden = false; out.textContent = "通信できませんでした。少し時間をおいてお試しください。"; });
      };
    }
  });
})();
