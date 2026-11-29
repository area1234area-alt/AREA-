/* 飲み屋の求人（キャバクラ・ラウンジ・クラブ・ミニクラブ・コンカフェ・ガールズバー/スナック）
   ・課長サイトのサーバー（/api/area-info）から、お店の情報（文字だけ）を受け取って一覧に足す
   ・情報の元はAreaの求人データ。見る人のブラウザはAreaにはつながらず、Areaのページ・写真・LINE・リンクも出さない
   ・shops.js の直後、live.js の前に読み込む（管理画面での非表示・書き換えも効く） */
(function () {
  var list = window.RV_SHOPS;
  if (!list) return;
  window.RV_GENRES = window.RV_GENRES || [];
  ["キャバクラ", "ラウンジ", "クラブ", "ミニクラブ", "コンカフェ", "ガールズバー・スナック"].forEach(function (k) {
    if (!RV_GENRES.some(function (g) { return g.key === k; })) RV_GENRES.push({ key: k, label: k });
  });
  var rows = [];
  try {
    var x = new XMLHttpRequest();
    x.open("GET", "/api/area-info", false); x.send();
    if (x.status === 200) rows = JSON.parse(x.responseText).rows || [];
  } catch (e) {}
  var have = {}; list.forEach(function (s) { have[s.id] = 1; });
  rows.forEach(function (s) { if (s && s.id && !have[s.id]) list.push(s); });
})();
