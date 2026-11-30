// 課長サイトの裏側（Netlify Functions ＋ Netlify Blobs）
//  公開:  GET  /api/data            … 管理画面で変えた設定・店舗の上書き・ブログ記事の一覧
//         POST /api/share           … 店舗の共有リンクを作る（設定の時間で自動的に消える。初期値12時間）
//         GET  /api/share/:token    … 共有リンクの中身（期限切れなら 410）
//         GET  /api/post/:slug      … 管理画面で書いたブログ記事の本文
//         POST /api/apply           … 店舗からの取材・インタビューのお申し込み（管理画面の「取材申込」で見る）
//         GET  /api/blog/stats      … ブログの閲覧数・♡の数・直近7日の閲覧数（急上昇ランキング用）
//         POST /api/blog/view | /api/blog/like … 閲覧・♡を1つ数える（♡は {on:false} で取り消し）
//  管理:  POST /api/admin/login     … パスワード（Netlifyの環境変数 ADMIN_PASSWORD）でログイン
//         GET  /api/admin/state     … 設定・店舗上書き・共有リンク・記事をまとめて取得
//         POST /api/admin/settings | /shop | /share-revoke | /post | /logout
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";

const store = () => getStore({ name: "kacho", consistency: "strong" });
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h } });
const err = (m, s = 400) => json({ ok: false, error: m }, s);
const S = (v, n) => String(v == null ? "" : v).slice(0, n);
const DEF = { shareHours: 12, line: "https://lin.ee/Q07noog", notice: "", kachoComment: "" };
const SHOP_FIELDS = ["name", "kana", "genre", "style", "area", "areaLabel", "access", "hours", "wait", "pay", "paySub", "back", "deduct", "other", "banner", "line"];

const getJ = async (k, d) => (await store().get(k, { type: "json" })) ?? d;
const setJ = (k, v) => store().setJSON(k, v);

// ---- ログイン（パスワードから作った鍵で署名したクッキー）----
const key = () => crypto.createHash("sha256").update("kacho:" + (process.env.ADMIN_PASSWORD || "")).digest();
const sign = (o) => { const b = Buffer.from(JSON.stringify(o)).toString("base64url"); return b + "." + crypto.createHmac("sha256", key()).update(b).digest("base64url"); };
const verify = (t) => {
  if (!t || !process.env.ADMIN_PASSWORD) return null;
  const [b, s] = String(t).split("."); if (!b || !s) return null;
  const e = crypto.createHmac("sha256", key()).update(b).digest("base64url");
  if (e.length !== s.length || !crypto.timingSafeEqual(Buffer.from(e), Buffer.from(s))) return null;
  try { const o = JSON.parse(Buffer.from(b, "base64url").toString()); return o.exp > Date.now() ? o : null; } catch { return null; }
};
const cookie = (req, n) => { const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|; )" + n + "=([^;]+)")); return m ? m[1] : ""; };
const isAdmin = (req) => !!verify(cookie(req, "kc_adm"));
const same = (a, b) => { const x = crypto.createHash("sha256").update(String(a)).digest(), y = crypto.createHash("sha256").update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };

const listShares = async () => {
  const { blobs } = await store().list({ prefix: "share/" });
  const out = [], now = Date.now();
  for (const b of blobs) {
    const v = await store().get(b.key, { type: "json" });
    if (!v || v.exp < now) { await store().delete(b.key); continue; }   // 期限切れはここで消す
    out.push({ token: b.key.slice(6), ...v });
  }
  return out.sort((a, b) => b.created - a.created);
};
const postIndex = async () => (await getJ("posts/index", [])).filter(Boolean);
// 取材・インタビューのお申し込み（1件ずつ apply/ に保存）
const KINDS = ["お店の紹介記事", "オーナー・店長インタビュー", "キャストインタビュー", "求人の特集記事"];
const GENRES = ["キャバクラ", "ラウンジ", "クラブ", "ミニクラブ", "コンカフェ", "ガールズバー・スナック", "その他"];
const STATUS = ["新着", "連絡済み", "取材決定", "見送り"];
const listApplies = async () => {
  const { blobs } = await store().list({ prefix: "apply/" });
  const out = [];
  for (const b of blobs) { const v = await store().get(b.key, { type: "json" }); if (v) out.push({ id: b.key.slice(6), ...v }); }
  return out.sort((a, b) => b.created - a.created);
};

export default async (req) => {
  const url = new URL(req.url);
  const p = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  let body = {};
  if (req.method === "POST") { try { body = await req.json(); } catch {} }

  if (p === "apply" && req.method === "POST") {
    if (body.website) return json({ ok: true });   // ロボット対策（見えない欄に入力があれば保存しない）
    const f = { shop: S(body.shop, 60).trim(), area: S(body.area, 40).trim(), genre: GENRES.includes(body.genre) ? body.genre : "その他",
      person: S(body.person, 40).trim(), role: S(body.role, 20).trim(), tel: S(body.tel, 20).trim(), lineId: S(body.lineId, 40).trim(), mail: S(body.mail, 100).trim(),
      kinds: (Array.isArray(body.kinds) ? body.kinds : []).filter((k) => KINDS.includes(k)),
      message: S(body.message, 2000).trim(), when: S(body.when, 30).trim(), photo: S(body.photo, 30).trim() };
    if (!f.shop || !f.area || !f.person || !f.message) return err("必須の項目を入れてください");
    if (!f.tel && !f.lineId && !f.mail) return err("電話番号・LINE ID・メールのどれか1つを入れてください");
    if (f.mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.mail)) return err("メールアドレスの形が正しくありません");
    if (f.tel && !/^[0-9０-９\-－ ()（）+]{10,20}$/.test(f.tel)) return err("電話番号の形が正しくありません");
    if (!f.kinds.length) return err("希望する記事を1つ以上選んでください");
    // 同じ端末から1日に5件まで
    const ip = req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "";
    const rk = "apply-rl/" + crypto.createHash("sha256").update("kc" + ip).digest("hex").slice(0, 20) + "/" + new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    const n = Number(await store().get(rk)) || 0;
    if (n >= 5) return err("本日の受付数の上限に達しました。時間をおいてお試しください", 429);
    await store().set(rk, String(n + 1));
    const now = Date.now();
    await setJ("apply/" + now.toString(36) + "-" + crypto.randomBytes(3).toString("hex"), { ...f, status: "新着", memo: "", created: now });
    return json({ ok: true });
  }
  if (p === "blog/stats" && req.method === "GET") {
    const all = await getJ("blogstats", {}), out = {}, since = Date.now() - 7 * 864e5;
    for (const [k, v] of Object.entries(all)) {
      let w = 0; for (const [d, n] of Object.entries(v.days || {})) if (new Date(d + "T00:00:00+09:00").getTime() >= since) w += n;
      out[k] = { v: v.v || 0, l: v.l || 0, w };
    }
    return json({ ok: true, stats: out }, 200, { "cache-control": "public, max-age=0, must-revalidate", "netlify-cdn-cache-control": "public, max-age=60" });
  }
  if ((p === "blog/view" || p === "blog/like") && req.method === "POST") {
    const slug = S(body.slug, 80); if (!/^[a-z0-9_:\-]+$/i.test(slug)) return err("記事が見つかりません");
    const all = await getJ("blogstats", {});
    if (!all[slug] && Object.keys(all).length > 2000) return err("記事が多すぎます");
    const s = all[slug] || (all[slug] = { v: 0, l: 0, days: {} });
    if (p === "blog/view") {
      s.v = (s.v || 0) + 1;
      const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
      s.days = s.days || {}; s.days[d] = (s.days[d] || 0) + 1;
      for (const k of Object.keys(s.days)) if (k < new Date(Date.now() - 14 * 864e5 + 9 * 3600e3).toISOString().slice(0, 10)) delete s.days[k];
    } else {
      s.l = Math.max(0, (s.l || 0) + (body.on === false ? -1 : 1));
    }
    await setJ("blogstats", all);
    return json({ ok: true, v: s.v, l: s.l });
  }

  // ---------- 公開 ----------
  if (p === "data" && req.method === "GET") {
    const [settings, shops, posts] = await Promise.all([getJ("settings", {}), getJ("shops", {}), postIndex()]);
    return json({ ok: true, settings: { ...DEF, ...settings }, shops, posts: posts.filter((x) => x.status === "public") }, 200, { "cache-control": "public, max-age=0, must-revalidate", "netlify-cdn-cache-control": "public, s-maxage=20" });
  }
  if (p === "share" && req.method === "POST") {
    const id = S(body.id, 60); if (!/^[a-z0-9_-]+$/i.test(id)) return err("お店が見つかりません");
    const shop = body.shop && typeof body.shop === "object" ? body.shop : null;
    if (!shop || !shop.name) return err("お店の情報がありません");
    const snap = {}; for (const f of SHOP_FIELDS) if (shop[f]) snap[f] = S(shop[f], 400);
    const set = { ...DEF, ...(await getJ("settings", {})) };
    const hours = Math.min(168, Math.max(1, Number(set.shareHours) || 12));
    const token = crypto.randomBytes(9).toString("base64url");
    const now = Date.now();
    await setJ("share/" + token, { id, shop: snap, created: now, exp: now + hours * 3600e3 });
    return json({ ok: true, token, hours, url: url.origin + "/share.html?t=" + token, exp: now + hours * 3600e3 });
  }
  if (p.startsWith("share/") && req.method === "GET") {
    const t = p.slice(6); if (!/^[\w-]{6,30}$/.test(t)) return err("リンクが正しくありません", 404);
    const v = await getJ("share/" + t, null);
    if (!v) return err("このリンクは期限が切れたか、削除されました", 410);
    if (v.exp < Date.now()) { await store().delete("share/" + t); return err("このリンクは期限が切れました", 410); }
    const set = { ...DEF, ...(await getJ("settings", {})) };
    return json({ ok: true, shop: v.shop, exp: v.exp, line: v.shop.line || set.line });
  }
  if (p.startsWith("post/") && req.method === "GET") {
    const slug = p.slice(5); if (!/^[a-z0-9-]{2,60}$/.test(slug)) return err("記事が見つかりません", 404);
    const post = await getJ("posts/" + slug, null);
    if (!post || (post.status !== "public" && !isAdmin(req))) return err("記事が見つかりません", 404);
    return json({ ok: true, post });
  }

  // ---------- 管理 ----------
  if (p === "admin/login" && req.method === "POST") {
    if (!process.env.ADMIN_PASSWORD) return err("管理画面のパスワードがまだ設定されていません（Netlifyの環境変数 ADMIN_PASSWORD）", 503);
    await new Promise((r) => setTimeout(r, 400));
    if (!same(body.password || "", process.env.ADMIN_PASSWORD)) return err("パスワードが違います", 401);
    const t = sign({ exp: Date.now() + 7 * 86400e3 });
    return json({ ok: true }, 200, { "set-cookie": `kc_adm=${t}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${7 * 86400}` });
  }
  if (p === "admin/logout") return json({ ok: true }, 200, { "set-cookie": "kc_adm=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0" });
  if (p.startsWith("admin/")) {
    if (!isAdmin(req)) return err("ログインしてください", 401);
    const a = p.slice(6);
    if (a === "state" && req.method === "GET") {
      const [settings, shops, shares, posts, applies] = await Promise.all([getJ("settings", {}), getJ("shops", {}), listShares(), postIndex(), listApplies()]);
      return json({ ok: true, settings: { ...DEF, ...settings }, shops, shares, posts, applies });
    }
    if (req.method !== "POST") return err("not found", 404);
    if (a === "settings") {
      const cur = await getJ("settings", {});
      const n = { ...cur };
      if (body.shareHours !== undefined) n.shareHours = Math.min(168, Math.max(1, Math.round(Number(body.shareHours) || 12)));
      if (body.line !== undefined) { const l = S(body.line, 200).trim(); if (l && !/^https:\/\/(lin\.ee|line\.me)\//.test(l)) return err("LINEのURLは https://lin.ee/ か https://line.me/ で始まるものにしてください"); n.line = l || DEF.line; }
      if (body.notice !== undefined) n.notice = S(body.notice, 300);
      if (body.kachoComment !== undefined) n.kachoComment = S(body.kachoComment, 200);
      await setJ("settings", n); return json({ ok: true, settings: { ...DEF, ...n } });
    }
    if (a === "shop") {
      const id = S(body.id, 60); if (!/^[a-z0-9_-]+$/i.test(id)) return err("店舗IDが正しくありません");
      const all = await getJ("shops", {});
      if (body.reset) delete all[id];
      else {
        const o = { ...(all[id] || {}) };
        for (const f of SHOP_FIELDS) if (body.fields && body.fields[f] !== undefined) { const v = S(body.fields[f], 600).trim(); if (v) o[f] = v; else delete o[f]; }
        if (body.hidden !== undefined) o.hidden = !!body.hidden;
        if (body.isNew) o.isNew = true;
        o.updatedAt = Date.now(); all[id] = o;
      }
      await setJ("shops", all); return json({ ok: true, shops: all });
    }
    if (a === "apply") {
      const id = S(body.id, 40); if (!/^[a-z0-9-]+$/.test(id)) return err("申込IDが正しくありません");
      if (body.delete) { await store().delete("apply/" + id); return json({ ok: true, applies: await listApplies() }); }
      const cur = await getJ("apply/" + id, null); if (!cur) return err("見つかりません", 404);
      if (STATUS.includes(body.status)) cur.status = body.status;
      if (body.memo !== undefined) cur.memo = S(body.memo, 500);
      await setJ("apply/" + id, cur); return json({ ok: true, applies: await listApplies() });
    }
    if (a === "share-revoke") { await store().delete("share/" + S(body.token, 40)); return json({ ok: true, shares: await listShares() }); }
    if (a === "post") {
      const idx = await postIndex();
      const slug = S(body.slug, 60).toLowerCase();
      if (!/^[a-z0-9-]{2,60}$/.test(slug)) return err("記事のURL名は半角英数字とハイフンで入れてください（例：mensetsu-kotsu）");
      if (body.delete) { await store().delete("posts/" + slug); const n = idx.filter((x) => x.slug !== slug); await setJ("posts/index", n); return json({ ok: true, posts: n }); }
      const post = { slug, title: S(body.title, 120).trim(), cat: S(body.cat, 20).trim() || "その他", desc: S(body.desc, 200).trim(), date: /^\d{4}-\d{2}-\d{2}$/.test(body.date || "") ? body.date : new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), body: S(body.body, 20000), status: body.status === "public" ? "public" : "draft", updatedAt: Date.now() };
      if (!post.title) return err("タイトルを入れてください");
      if (!post.body.trim()) return err("本文を入れてください");
      await setJ("posts/" + slug, post);
      const meta = { slug, title: post.title, cat: post.cat, desc: post.desc, date: post.date, status: post.status };
      const n = [meta, ...idx.filter((x) => x.slug !== slug)].sort((x, y) => String(y.date).localeCompare(String(x.date)));
      await setJ("posts/index", n); return json({ ok: true, posts: n });
    }
  }
  return err("not found", 404);
};

export const config = { path: ["/api/data", "/api/share", "/api/share/*", "/api/post/*", "/api/admin/*", "/api/blog/*", "/api/apply"] };
