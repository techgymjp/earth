// Natural Earth 1:50m の国データから、ゲーム用の軽量 GeoJSON を生成する。
// 使い方:
//   curl -sSLO https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
//   node tools/build-data.mjs ne_50m_admin_0_countries.geojson > data/countries.js
// (file:// で開いても動くよう、JSON ではなく JS として出力する)
import fs from 'node:fs';

const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));

// 日本語名を一般的な呼び方に揃える
const NAME_OVERRIDE = {
  'タイ王国': 'タイ', '中華民国': '台湾', '大韓民国': '韓国', '朝鮮民主主義人民共和国': '北朝鮮',
  '中華人民共和国': '中国', 'モンゴル国': 'モンゴル', 'マリ共和国': 'マリ',
  '北キプロス・トルコ共和国': '北キプロス', 'コソボ共和国': 'コソボ',
};
// 英語名 (NAME_EN) を一般的な呼び方に揃える
const EN_OVERRIDE = {
  "People's Republic of China": 'China', 'Turkish Republic of Northern Cyprus': 'Northern Cyprus',
  'Czech Republic': 'Czechia', 'Federated States of Micronesia': 'Micronesia',
  'Democratic Republic of the Congo': 'DR Congo', 'Republic of the Congo': 'Republic of the Congo',
};
// 国として出題しない地域 (クリックはできる)
const NOT_QUESTION = new Set([
  'Greenland', 'Jersey', 'Guernsey', 'Isle of Man', 'Aruba', 'Curaçao', 'Sint Maarten',
  'Åland', 'Hong Kong', 'Macao', 'N. Cyprus', 'Somaliland', 'Antarctica', 'W. Sahara',
]);
// 地図データのラベル優先度 (LABELRANK) で難易度を分けると、よく知られた小さめの国まで
// 「むずかしい (5 以上)」に入ってしまうので、そうした国は「ふつう (4)」に入れる
const RANK_OVERRIDE = {
  Netherlands: 4, Hungary: 4, Czechia: 4, Croatia: 4, Serbia: 4, Vatican: 4, Monaco: 4,
  Singapore: 4, Qatar: 4, Kuwait: 4, Maldives: 4, Palestine: 4, Lebanon: 4,
  Somalia: 4, 'Costa Rica': 4,
};
for (const name of Object.keys(RANK_OVERRIDE)) {
  if (!src.features.some((f) => f.properties.NAME === name)) throw new Error('RANK_OVERRIDE: unknown ' + name);
}
// TYPE が Disputed などでも出題する
const FORCE_QUESTION = new Set(['Palestine', 'Kosovo', 'Israel']);
const QUESTION_TYPES = new Set(['Sovereign country', 'Country', 'Sovereignty']);

// Natural Earth で "Seven seas" になっている島国の所属地域
const CONTINENT_FIX = { Seychelles: 'africa', Mauritius: 'africa', Maldives: 'asia' };
// 大陸はキーで持ち、表示名はゲーム側で言語ごとに変換する
const CONTINENT_KEY = {
  Asia: 'asia', Europe: 'europe', Africa: 'africa', 'North America': 'namerica',
  'South America': 'samerica', Oceania: 'oceania', Antarctica: 'antarctica',
  'Seven seas (open ocean)': 'other',
};

const r2 = (n) => Math.round(n * 100) / 100;
function simplifyRing(ring) {
  // 小数点以下2桁 (約1km) に丸め、連続する重複点を除く
  const out = [];
  for (const [x, y] of ring) {
    const p = [r2(x), r2(y)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
}
function simplifyGeom(g) {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  const res = polys
    .map((poly) => poly.map(simplifyRing).filter((ring) => ring.length >= 4))
    .filter((poly) => poly.length > 0);
  return res.length === 1 ? { type: 'Polygon', coordinates: res[0] } : { type: 'MultiPolygon', coordinates: res };
}
function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return Math.abs(a / 2);
}
function geomArea(g) {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.reduce((s, p) => s + ringArea(p[0]), 0);
}

// 日本語・英語以外の国名 (13 言語)。Unicode CLDR の国名 (Intl.DisplayNames) を基本にし、
// 括弧書きは取り除く。区切りの「 - 」や略記 (ロシア語の「о-ва」など) になるもの、ISO コードのないもの、
// 括弧を取ると別の国と同じ名前になるものは、Natural Earth のその言語の名前を使う (なければ英語名)
const LANGS = {
  es: ['es-419', 'NAME_ES'], pt: ['pt-BR', 'NAME_PT'], de: ['de', 'NAME_DE'], fr: ['fr', 'NAME_FR'],
  it: ['it', 'NAME_IT'], ko: ['ko', 'NAME_KO'], zh: ['zh-Hant-TW', 'NAME_ZHT'], id: ['id', 'NAME_ID'],
  ru: ['ru', 'NAME_RU'], vi: ['vi', 'NAME_VI'], tr: ['tr', 'NAME_TR'], th: ['th', null], ar: ['ar', 'NAME_AR'],
};
// 個別に直す国名 (ISO コード → 言語 → 名前)
const LOCAL_FIX = {
  PS: { es: 'Palestina', pt: 'Palestina', de: 'Palästina', fr: 'Palestine', it: 'Palestina', ko: '팔레스타인', zh: '巴勒斯坦',
    id: 'Palestina', ru: 'Палестина', vi: 'Palestine', tr: 'Filistin', th: 'ปาเลสไตน์', ar: 'فلسطين' },
  CD: { th: 'สาธารณรัฐประชาธิปไตยคองโก' },
  CG: { th: 'สาธารณรัฐคองโก' },
};
const iso2 = (p) => (p.ISO_A2_EH && p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : p.ISO_A2 !== '-99' ? p.ISO_A2 : null);
const localNames = {};
for (const [lang, [loc, neKey]] of Object.entries(LANGS)) {
  const dn = new Intl.DisplayNames([loc], { type: 'region' });
  const fallback = (p) => (neKey && p[neKey]) || p.NAME_EN || p.NAME;
  const names = src.features.map((f) => {
    const p = f.properties;
    const a2 = iso2(p);
    if (!a2) return fallback(p);
    if (LOCAL_FIX[a2] && LOCAL_FIX[a2][lang]) return LOCAL_FIX[a2][lang];
    let n = dn.of(a2);
    if (!n || n === a2 || / - |о-в|RAE |Territorios|特別行政區|特别行政区/.test(n)) return fallback(p);
    return n.replace(/\s*[（(][^)）]*[)）]\s*$/, '');
  });
  // 同じ名前が 2 つ以上になったら (同じ国コードの属領など)、国そのもの以外は Natural Earth の名前にする
  const isState = (p) => p.TYPE === 'Sovereign country' || p.TYPE === 'Country';
  const owner = {};
  names.forEach((n, i) => {
    const p = src.features[i].properties;
    if (!(n in owner) || (isState(p) && !isState(src.features[owner[n]].properties))) owner[n] = i;
  });
  localNames[lang] = names.map((n, i) => (owner[n] === i ? n : fallback(src.features[i].properties)));
}

const features = src.features.map((f, i) => {
  const p = f.properties;
  const ja = NAME_OVERRIDE[p.NAME_JA] || p.NAME_JA;
  if (!ja) throw new Error('no ja name: ' + p.NAME);
  const en = EN_OVERRIDE[p.NAME_EN] || p.NAME_EN || p.NAME;
  const q = FORCE_QUESTION.has(p.NAME) || (QUESTION_TYPES.has(p.TYPE) && !NOT_QUESTION.has(p.NAME));
  return {
    type: 'Feature',
    properties: {
      id: i, en, ja,
      // 日本語・英語以外の国名 (キーは言語コード)。id (国の番号) と重ならないよう names にまとめる
      names: Object.fromEntries(Object.keys(LANGS).map((l) => [l, localNames[l][i]])),
      continent: CONTINENT_FIX[p.NAME] || CONTINENT_KEY[p.CONTINENT] || 'other',
      rank: RANK_OVERRIDE[p.NAME] || p.LABELRANK, q,
      lat: r2(p.LABEL_Y), lng: r2(p.LABEL_X),
      area: Math.round(geomArea(f.geometry) * 100) / 100, // 平方度 (目安)
    },
    geometry: simplifyGeom(f.geometry),
  };
});
process.stdout.write('window.COUNTRIES = ' + JSON.stringify({ type: 'FeatureCollection', features }) + ';\n');
