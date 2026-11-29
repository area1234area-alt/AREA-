/* 飲み屋の求人（キャバクラ・ラウンジ・クラブ・ミニクラブ・コンカフェ・ガールズバー/スナック）
   ・nomi-jobs.js（課長サイト用に複製した求人データ）を、課長の一覧・ピックアップ・店舗ページで使える形にして足す
   ・「求人を見る」は課長サイトの中の求人ページ（umeda-c03.html など）を開く
   ・shops.js → group.js → nomi-jobs.js → このファイル → live.js の順に読み込む */
(function () {
  var J = window.KC_JOBS, list = window.RV_SHOPS;
  if (!J || !list) return;
  var TYPE_MAP = { "キャバクラ": "キャバクラ", "昼キャバ": "キャバクラ", "ラウンジ": "ラウンジ", "クラブ": "クラブ",
    "ミニクラブ": "ミニクラブ", "コンカフェ": "コンカフェ", "スナック": "ガールズバー・スナック", "ガールズバー": "ガールズバー・スナック" };
  var AREA_MAP = { "北新地": "梅田", "天満": "梅田", "心斎橋": "難波", "本町": "難波", "十三": "新大阪",
    "銀座": "新橋", "歌舞伎町": "新宿", "秋葉原": "上野" };
  var PREF = { "大阪府": "", "東京都": "東京", "京都府": "京都", "兵庫県": "兵庫", "沖縄県": "沖縄" };
  window.RV_GENRES = window.RV_GENRES || [];
  ["キャバクラ", "ラウンジ", "クラブ", "ミニクラブ", "コンカフェ", "ガールズバー・スナック"].forEach(function (k) {
    if (!RV_GENRES.some(function (g) { return g.key === k; })) RV_GENRES.push({ key: k, label: k });
  });
  var root = /\/(blog|admin)\//.test(location.pathname) ? "../" : "";
  var have = {}; list.forEach(function (s) { have[s.id] = 1; });
  J.forEach(function (j, i) {
    if (!j || !j.name || j.hold || j.hidden) return;
    var id = "nomi-" + (j.url ? j.url.replace(/\.html$/, "") : "soon-" + i);   // 求人ページがまだないお店は「準備中」カード
    if (have[id]) return; have[id] = 1;
    var pref = j.pref && PREF.hasOwnProperty(j.pref) ? PREF[j.pref] : String(j.pref || "").replace(/[都府県]$/, "");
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
      pay: j.pay || "", paySub: j.payDetail || "", deduct: "",
      other: (j.features || []).join("／"),
      banner: j.photo ? root + j.photo : "", catchCopy: j.catchCopy || "",
      premium: !!j.premium, isNew: !!j.isNew, trial: !!j.trial,
      jobUrl: j.url ? root + j.url : "",
      job: { title: j.type ? j.type + "の求人" : "求人情報", catchCopy: j.catchCopy || "", rows: rows, tel: j.tel || "" },
      keys: [String(j.name).replace(/（.*?）|\(.*?\)/g, "").trim(), j.kana].concat(String(j.reviewKey || "").split("|")).filter(Boolean),
      soon: !j.url, added: j.added || ""
    });
  });
})();
