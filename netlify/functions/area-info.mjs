// Areaの飲み屋求人の「情報だけ」を課長サイトに渡す（GET /api/area-info）
//  ・課長サイトの裏側（このサーバー）がAreaの本番の求人データを読み、店名・給与・時間などの文字情報だけを取り出して返す
//  ・見る人のブラウザはAreaに一切つながらない。Areaのページ・写真・LINE・リンクは課長サイトに出さない
//  ・Areaで求人を足す・直す・消すと、10分ほどで課長サイトにも反映される
//  ・Areaの本番が止まっているときは、最後に読めた内容をそのまま出す（課長サイトから急に消えない）
import { getStore } from "@netlify/blobs";
import vm from "node:vm";

const AREA = "https://lambent-lebkuchen-007367.netlify.app/";
const store = () => getStore({ name: "kacho", consistency: "strong" });

// Areaの職種 → 課長のジャンル
const TYPE_MAP = { "キャバクラ": "キャバクラ", "昼キャバ": "キャバクラ", "ラウンジ": "ラウンジ", "クラブ": "クラブ",
  "ミニクラブ": "ミニクラブ", "コンカフェ": "コンカフェ", "スナック": "ガールズバー・スナック", "ガールズバー": "ガールズバー・スナック" };
// Areaの地域名 → 課長のエリア
const AREA_MAP = { "北新地": "梅田", "天満": "梅田", "心斎橋": "難波", "本町": "難波", "十三": "新大阪",
  "銀座": "新橋", "歌舞伎町": "新宿", "秋葉原": "上野" };
const PREF = { "大阪府": "", "東京都": "東京", "京都府": "京都", "兵庫県": "兵庫", "沖縄県": "沖縄" };
const T = (v, n = 400) => String(v == null ? "" : v).replace(/https?:\/\/\S+/g, "").trim().slice(0, n);

async function readArea() {
  const get = async (f) => { const r = await fetch(AREA + f, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(f + " " + r.status); return r.text(); };
  const [groupJs, jobsJs] = await Promise.all([get("group.js").catch(() => ""), get("jobs.js")]);
  // ブラウザ用のファイルなので、画面のない箱の中で動かして、データだけ取り出す
  const noop = () => {};
  const el = { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], appendChild: noop, insertBefore: noop, setAttribute: noop, style: {}, classList: { add: noop } };
  const window = {};
  const box = vm.createContext({ window, document: { ...el, readyState: "loading", createElement: () => ({ ...el }), body: el, head: el, documentElement: el }, location: { pathname: "/", search: "", href: AREA }, navigator: {}, console: { log: noop, warn: noop, error: noop } });
  if (groupJs) { try { vm.runInContext(groupJs, box, { timeout: 1000 }); } catch {} }
  vm.runInContext(jobsJs, box, { timeout: 1000 });
  const J = window.AREA_JOBS;
  if (!Array.isArray(J) || !J.length) throw new Error("no jobs");
  const label = typeof window.areaGroupLabel === "function" ? window.areaGroupLabel : () => "";
  const seen = {};
  return J.filter((j) => j && j.name && !j.hold && !j.hidden).map((j) => {
    let id = "area-" + (j.url ? String(j.url).replace(/\.html$/, "") : String(j.nameEn || j.name).replace(/[^\w]+/g, "-").toLowerCase());
    while (seen[id]) id += "x"; seen[id] = 1;
    let group = ""; try { group = T(j.group || (j.url ? label(j.url) : ""), 40); } catch {}
    const pref = j.pref && Object.prototype.hasOwnProperty.call(PREF, j.pref) ? PREF[j.pref] : String(j.pref || "").replace(/[都府県]$/, "");
    const base = String(j.name).replace(/（.*?）|\(.*?\)/g, "").trim();
    const rows = [];
    if (j.qualify) rows.push(["応募資格", T(j.qualify)]);
    if (j.hours) rows.push(["勤務時間", T(j.hours)]);
    if (j.transport && j.transport !== "要確認") rows.push(["送り・交通費", T(j.transport)]);
    if ((j.tags || []).length) rows.push(["待遇・特徴", T(j.tags.join("・"))]);
    rows.push(["応募", "お店に直接（面接・採用・条件の相談はお店が行います）"]);
    return {
      id, name: T(j.name, 80), kana: [T(j.kana, 40), group].filter(Boolean).join("｜"),
      genre: TYPE_MAP[j.type] || "キャバクラ", style: j.type && TYPE_MAP[j.type] !== j.type ? T(j.type, 20) : "",
      area: AREA_MAP[j.area] || T(j.area, 20), areaLabel: T(j.area, 20), pref: pref || undefined,
      access: T(j.station || j.address, 120), hours: T(j.hours, 120), wait: "お店に確認",
      pay: T(j.pay, 80), paySub: T(j.payDetail), deduct: "",
      other: (j.features || []).map((x) => T(x, 120)).join("／"),
      job: { title: j.type ? T(j.type, 20) + "の求人" : "求人情報", catchCopy: T(j.catchCopy, 200), rows, tel: String(j.tel || "").replace(/[^0-9+-]/g, "") },
      keys: [base, j.kana].concat(String(j.reviewKey || "").split("|")).map((k) => T(k, 40)).filter(Boolean),
      added: T(j.added, 10), shared: true
    };
  });
}

export default async () => {
  let rows = null, from = "area";
  try {
    rows = await readArea();
    await store().setJSON("area-info-last", { at: Date.now(), rows });
  } catch {
    const last = await store().get("area-info-last", { type: "json" }).catch(() => null);
    rows = last ? last.rows : []; from = last ? "last" : "none";
  }
  return new Response(JSON.stringify({ ok: true, from, rows }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": "public, durable, max-age=600, stale-while-revalidate=86400"
    }
  });
};

export const config = { path: "/api/area-info" };
