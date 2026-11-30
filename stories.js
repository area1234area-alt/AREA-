/* 課長サイト：ストーリー（お店のPR動画）
   ・<div id="kcStories"></div> に丸いアイコンを横に並べる。タップすると全画面で動画を再生
   ・動画は押したときに初めて読み込む（ページは重くならない）
   ・見たストーリーはアイコンの輪がグレーになる（この端末で覚えておく）
   ・期限（24時間／1週間）はサーバー側で切れる */
(function () {
  var box = document.getElementById("kcStories");
  if (!box) return;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var seen = function (id) { try { return localStorage.getItem("kc-st:" + id) === "1"; } catch (e) { return false; } };
  var mark = function (id) { try { localStorage.setItem("kc-st:" + id, "1"); } catch (e) {} };
  var css = ""
    + ".kcs{display:flex;gap:14px;overflow-x:auto;padding:12px 2px 6px;scrollbar-width:none}.kcs::-webkit-scrollbar{display:none}"
    + ".kcs button{flex:none;width:74px;border:0;background:none;padding:0;cursor:pointer;text-align:center;font:inherit;color:var(--ink,#141115)}"
    + ".kcs .ring{display:block;width:70px;height:70px;margin:0 auto;border-radius:50%;padding:3px;background:conic-gradient(#F9A23B,#E0527F,#9B5CD6,#F9A23B)}"
    + ".kcs button.seen .ring{background:#D9D3D7}"
    + ".kcs .ring span{display:block;width:100%;height:100%;border-radius:50%;border:3px solid #fff;background:#2A2230 center/cover no-repeat;color:#F1DA9C;font-weight:700;font-size:20px;line-height:58px;overflow:hidden}"
    + ".kcs small{display:block;margin-top:5px;font-size:11px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + ".kcs-h{display:flex;align-items:baseline;gap:8px;margin:14px 0 0;font-size:1.05rem;font-weight:700}.kcs-h small{font-size:.74rem;color:#8C8590;font-weight:500}"
    + ".kcv{position:fixed;inset:0;z-index:2147483500;background:#000;display:flex;align-items:center;justify-content:center}"
    + ".kcv-in{position:relative;width:min(100vw,calc(100vh * 9 / 16));height:100%;max-height:100vh;background:#000;display:flex;flex-direction:column}"
    + ".kcv-bars{display:flex;gap:4px;padding:10px 10px 0}.kcv-bars i{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.3)}.kcv-bars i.on{background:#fff}"
    + ".kcv-top{display:flex;align-items:center;gap:10px;padding:10px 12px;color:#fff}.kcv-top .av{width:34px;height:34px;border-radius:50%;background:#2A2230 center/cover;flex:none}"
    + ".kcv-top b{font-size:14px}.kcv-top small{display:block;font-size:11px;opacity:.75}.kcv-top .x{margin-left:auto;border:0;background:none;color:#fff;font-size:30px;line-height:1;cursor:pointer;padding:4px 8px}"
    + ".kcv-media{position:relative;flex:1;min-height:0}.kcv-media iframe,.kcv-media video{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}"
    + ".kcv-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:2;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.85);color:#141115;font-size:22px;cursor:pointer}"
    + ".kcv-nav.prev{left:6px}.kcv-nav.next{right:6px}"
    + ".kcv-foot{padding:12px 14px calc(14px + env(safe-area-inset-bottom));color:#fff}.kcv-foot p{margin:0 0 10px;font-size:14px;line-height:1.6}"
    + ".kcv-foot a{display:block;text-align:center;font-weight:700;letter-spacing:.08em;padding:12px;border-radius:10px;color:#1A1406;background:linear-gradient(90deg,#B8902A,#F1DA9C,#C9A227);text-decoration:none}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var L = [], at = 0, v = null;
  var thumbOf = function (s) { return s.thumb || (s.video && s.video.kind === "yt" ? "https://i.ytimg.com/vi/" + s.video.id + "/hqdefault.jpg" : ""); };
  var left = function (s) { var h = Math.max(0, Math.floor((s.exp - Date.now()) / 3600e3)); return h >= 24 ? "あと" + Math.floor(h / 24) + "日" : h ? "あと" + h + "時間" : "まもなく終了"; };
  function bar() {
    if (!L.length) { box.innerHTML = ""; return; }
    box.innerHTML = '<div class="kcs-h">お店のストーリー<small>お店からのPR動画（期間限定）</small></div><div class="kcs" role="list">' + L.map(function (s, i) {
      var t = thumbOf(s);
      return '<button type="button" role="listitem" data-i="' + i + '" class="' + (seen(s.id) ? "seen" : "") + '" aria-label="' + esc(s.name) + 'のストーリーを見る"><span class="ring"><span' +
        (t ? ' style="background-image:url(&quot;' + esc(t) + '&quot;)">' : '>' + esc(s.name.charAt(0))) + '</span></span><small>' + esc(s.name) + '</small></button>';
    }).join("") + '</div>';
  }
  function media(s) {
    var x = s.video || {};
    if (x.kind === "yt") return '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(x.id) + '?autoplay=1&mute=1&playsinline=1&loop=1&playlist=' + esc(x.id) + '&rel=0&modestbranding=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="' + esc(s.name) + 'の動画"></iframe>';
    return '<video src="' + esc(x.src) + '" autoplay muted playsinline controls controlsList="nodownload" disablePictureInPicture></video>';
  }
  function show(i) {
    at = (i + L.length) % L.length; var s = L[at]; mark(s.id);
    if (!v) {
      v = document.createElement("div"); v.className = "kcv"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true");
      document.body.appendChild(v); document.documentElement.style.overflow = "hidden";
    }
    var t = thumbOf(s);
    v.innerHTML = '<div class="kcv-in"><div class="kcv-bars">' + L.map(function (_, k) { return '<i class="' + (k <= at ? "on" : "") + '"></i>'; }).join("") + '</div>' +
      '<div class="kcv-top"><span class="av"' + (t ? ' style="background-image:url(&quot;' + esc(t) + '&quot;)"' : '') + '></span><div><b>' + esc(s.name) + '</b><small>' + left(s) + '</small></div><button type="button" class="x" aria-label="閉じる">×</button></div>' +
      '<div class="kcv-media">' + media(s) + (L.length > 1 ? '<button type="button" class="kcv-nav prev" aria-label="前へ">‹</button><button type="button" class="kcv-nav next" aria-label="次へ">›</button>' : '') + '</div>' +
      '<div class="kcv-foot">' + (s.caption ? '<p>' + esc(s.caption) + '</p>' : '') + (s.link ? '<a href="' + esc(s.link) + '">このお店を見る</a>' : '') + '</div></div>';
    var vid = v.querySelector("video"); if (vid) vid.onended = function () { at < L.length - 1 ? show(at + 1) : close(); };
    v.querySelector(".x").onclick = close;
    var p = v.querySelector(".prev"), n = v.querySelector(".next");
    if (p) p.onclick = function () { show(at - 1); };
    if (n) n.onclick = function () { show(at + 1); };
    bar();
  }
  function close() { if (v) { v.remove(); v = null; document.documentElement.style.overflow = ""; } bar(); }
  document.addEventListener("keydown", function (e) { if (!v) return; if (e.key === "Escape") close(); if (e.key === "ArrowRight") show(at + 1); if (e.key === "ArrowLeft") show(at - 1); });
  box.addEventListener("click", function (e) { var b = e.target.closest("[data-i]"); if (b) show(+b.getAttribute("data-i")); });
  fetch("/api/stories").then(function (r) { return r.json(); }).then(function (j) {
    L = (j.stories || []).filter(function (s) { return s.exp > Date.now(); });
    L.sort(function (a, b) { return seen(a.id) - seen(b.id) || b.created - a.created; });   // まだ見ていないものを先に
    bar();
  }).catch(function () {});
})();
