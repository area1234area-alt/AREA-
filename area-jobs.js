/* Areaの飲み屋求人（キャバクラ・ラウンジ・ガールズバーなど）を課長サイトにも出す
   ・Areaの本番サイトの求人データ（jobs.js）をそのまま読み込んで、課長の店舗カードの形に変えて足す
   ・Areaに求人を足す・直す・消すと、課長サイトにも自動で反映される（課長側で同じお店を管理しなくていい）
   ・Areaの連絡用LINEは使わない（課長サイトの相談窓口は課長のLINEのまま）
   ・shops.js の直後、live.js の前に読み込む（管理画面での非表示・書き換えも効く）
   ・Areaの本番が止まっているときは、飲み屋のカードが出ないだけで、ほかは普段どおり動く */
(function () {
  var J = window.AREA_JOBS, list = window.RV_SHOPS;
  if (!J || !J.length || !list) return;
  var AREA = "https://lambent-lebkuchen-007367.netlify.app/";

  // 課長サイトのジャンルに飲み屋の職種を足す（風俗・メンエスのジャンルの後ろに並ぶ）
  // Areaの職種 → 課長のジャンル（昼キャバはキャバクラに、スナック・ガールズバーはまとめて1つに）
  var TYPE_MAP = { "キャバクラ": "キャバクラ", "昼キャバ": "キャバクラ", "ラウンジ": "ラウンジ", "クラブ": "クラブ",
    "ミニクラブ": "ミニクラブ", "コンカフェ": "コンカフェ", "スナック": "ガールズバー・スナック", "ガールズバー": "ガールズバー・スナック" };
  var NOMI = ["キャバクラ", "ラウンジ", "クラブ", "ミニクラブ", "コンカフェ", "ガールズバー・スナック"];
  window.RV_GENRES = window.RV_GENRES || [];
  NOMI.forEach(function (k) { if (!RV_GENRES.some(function (g) { return g.key === k; })) RV_GENRES.push({ key: k, label: k }); });

  // Areaの地域名 → 課長サイトのエリア
  var AREA_MAP = { "北新地": "梅田", "天満": "梅田", "心斎橋": "難波", "本町": "難波", "十三": "新大阪",
    "銀座": "新橋", "歌舞伎町": "新宿", "秋葉原": "上野" };
  var PREF = { "大阪府": "", "東京都": "東京", "京都府": "京都", "兵庫県": "兵庫", "沖縄県": "沖縄" };
  var abs = function (u) { return !u ? "" : /^https?:/.test(u) ? u : AREA + String(u).replace(/^\.?\//, ""); };
  var have = {}; list.forEach(function (s) { have[s.id] = 1; });

  J.forEach(function (j) {
    if (!j || !j.name || j.hold || j.hidden) return;
    var id = "area-" + (j.url ? j.url.replace(/\.html$/, "") : String(j.nameEn || j.name).replace(/[^\w]+/g, "-").toLowerCase());
    if (have[id]) return;
    var pref = j.pref && PREF.hasOwnProperty(j.pref) ? PREF[j.pref] : (j.pref || "").replace(/[都府県]$/, "");
    var base = String(j.name).replace(/（.*?）|\(.*?\)/g, "").trim();
    var group = j.group || (window.areaGroupLabel && j.url ? window.areaGroupLabel(j.url) : "") || "";
    var rows = [];
    if (j.qualify) rows.push(["応募資格", j.qualify]);
    if (j.hours) rows.push(["勤務時間", j.hours]);
    if (j.transport && j.transport !== "要確認") rows.push(["送り・交通費", j.transport]);
    if ((j.tags || []).length) rows.push(["待遇・特徴", j.tags.join("・")]);
    rows.push(["応募", "お店に直接（面接・採用・条件の相談はお店が行います）"]);
    list.push({
      id: id, name: j.name, kana: [j.kana, group].filter(Boolean).join("｜"),
      genre: TYPE_MAP[j.type] || "キャバクラ", style: j.type && TYPE_MAP[j.type] !== j.type ? j.type : "",
      area: AREA_MAP[j.area] || j.area, areaLabel: j.area, pref: pref || undefined,
      access: j.station || j.address || "", hours: j.hours || "", wait: "お店に確認",
      pay: j.pay || "", paySub: j.payDetail || "",
      deduct: "",
      other: (j.features || []).join("／"),
      banner: abs(j.photo),
      job: { title: j.type ? j.type + "の求人" : "求人情報", catchCopy: j.catchCopy || "", rows: rows, tel: j.tel || "" },
      keys: [base, j.kana].concat(String(j.reviewKey || "").split("|")).filter(Boolean),
      added: j.added || "", fromArea: true
    });
  });
})();
