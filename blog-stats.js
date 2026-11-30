/* 課長ブログの記事ページ：閲覧数を数えて、記事の最後に ♡（スキ）ボタンを出す
   ・閲覧数は同じ人が同じ日に何度開いても1回だけ数える（急上昇ランキングに使う）
   ・♡ は1人1回（もう一度押すと取り消し）。この端末で押したかどうかを覚えておく */
(function () {
  var slug = new URLSearchParams(location.search).get("s") || (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
  if (!slug || slug === "index" || slug === "post" && !new URLSearchParams(location.search).get("s")) return;
  var today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var post = function (path, body) {
    return fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  };
  if (get("kc-seen:" + slug) !== today) { set("kc-seen:" + slug, today); post("/api/blog/view", { slug: slug }).catch(function () {}); }

  var css = ".kc-like{display:flex;align-items:center;justify-content:center;gap:12px;margin:28px auto 8px;padding:18px 14px;border-top:1px solid var(--line,#E9E2E6);border-bottom:1px solid var(--line,#E9E2E6);max-width:640px}"
    + ".kc-like p{margin:0;font-size:.86rem;color:var(--ink-soft,#5A5460)}"
    + ".kc-like button{display:flex;align-items:center;gap:8px;border:1.5px solid var(--pink,#E0527F);background:#fff;color:var(--pink-deep,#C23A6B);border-radius:999px;padding:9px 18px;font:700 15px/1 inherit;cursor:pointer}"
    + ".kc-like button[aria-pressed=true]{background:var(--pink,#E0527F);color:#fff}"
    + ".kc-like svg{width:20px;height:20px}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function mount() {
    var host = document.querySelector("article") || document.querySelector("main .bx") || document.querySelector("main");
    if (!host || document.querySelector(".kc-like")) return;
    var box = document.createElement("div"); box.className = "kc-like";
    var on = get("kc-like:" + slug) === "1";
    box.innerHTML = '<p>この記事、役に立った？</p><button type="button" aria-pressed="' + on + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.6.7-1.4 2.2-2.6 4.3-2.6 3.7 0 5.8 3.8 4.3 7.2C19.5 16.4 12 21 12 21z"/></svg><span>スキ</span><b>–</b></button>';
    host.appendChild(box);
    var btn = box.querySelector("button"), num = box.querySelector("b");
    fetch("/api/blog/stats").then(function (r) { return r.json(); }).then(function (j) { var s = (j.stats || {})[slug]; num.textContent = s ? s.l : 0; }).catch(function () { num.textContent = ""; });
    btn.onclick = function () {
      on = !on; btn.setAttribute("aria-pressed", on); set("kc-like:" + slug, on ? "1" : "");
      var n = parseInt(num.textContent, 10) || 0; num.textContent = Math.max(0, n + (on ? 1 : -1));
      post("/api/blog/like", { slug: slug, on: on }).then(function (r) { if (r.ok) num.textContent = r.l; }).catch(function () {});
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
