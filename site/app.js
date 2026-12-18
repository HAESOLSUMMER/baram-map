/* 바람지도 — 한반도·동해 예보 지도 */
(() => {
"use strict";

// ───────── 설정 ─────────
const MODEL_INFO = {
  ecmwf: { name: "ECMWF", desc: "IFS 0.1°" },
  gfs:   { name: "GFS",   desc: "0.25°" },
  icon:  { name: "ICON",  desc: "전 지구 13km" },
  kma:   { name: "KMA",   desc: "기상청 KIM" },
};
const MODEL_ORDER = ["ecmwf", "gfs", "icon", "kma"];

const LAYERS = {
  wind: { name: "바람", unit: "m/s", src: "wind", lo: 0, hi: 30, flow: "wind",
    stops: [[0,"#2b3a8c"],[3,"#2f6db3"],[6,"#26a69a"],[9,"#54b84a"],[12,"#c9d33b"],[15,"#f3b233"],[18,"#ee6a2c"],[22,"#d42f4a"],[26,"#a12a8c"],[30,"#e7d6f5"]],
    ticks: [0,5,10,15,20,25,30] },
  gust: { name: "돌풍", unit: "m/s", src: "wind", lo: 0, hi: 40, flow: "wind",
    stops: [[0,"#2b3a8c"],[5,"#2f6db3"],[10,"#26a69a"],[14,"#54b84a"],[18,"#c9d33b"],[22,"#f3b233"],[26,"#ee6a2c"],[30,"#d42f4a"],[35,"#a12a8c"],[40,"#e7d6f5"]],
    ticks: [0,10,20,30,40] },
  wave: { name: "파도", unit: "m", src: "wave", lo: 0, hi: 8, flow: "wave",
    stops: [[0,"#1c2a5e"],[0.5,"#22589e"],[1,"#2a8fb0"],[1.5,"#2fae8f"],[2,"#8cc265"],[2.5,"#e3cc5a"],[3,"#f4a55b"],[4,"#e8684d"],[5,"#c81d3a"],[6.5,"#8a2c9e"],[8,"#e6d6f7"]],
    ticks: [0,1,2,3,4,6,8] },
  temp: { name: "기온", unit: "°C", src: "met", lo: -25, hi: 35, flow: "wind",
    stops: [[-25,"#5b2a86"],[-15,"#3b4cc0"],[-7,"#3f8fd8"],[0,"#8fd3e8"],[5,"#59b97b"],[12,"#a6cf4b"],[18,"#f1d54b"],[24,"#f4a13d"],[30,"#e0503a"],[35,"#9e1b32"]],
    ticks: [-20,-10,0,10,20,30] },
  rain: { name: "강수", unit: "mm/h", src: "met", lo: 0, hi: 20, flow: "wind", log: true,
    stops: [[0,"rgba(40,50,70,0)"],[0.1,"rgba(120,170,230,0.55)"],[0.5,"#4f86d9"],[1,"#2e5fc2"],[2,"#2fae6b"],[4,"#e0d23d"],[7,"#f08c2f"],[12,"#de3b3b"],[20,"#b22ba8"]],
    ticks: [0.1,1,2,5,10,20] },
};
LAYERS.current = { name: "해류", unit: "m/s", src: "ocean", lo: 0, hi: 1.5, flow: "ocean", ocean: true, arrows: "ocean",
  stops: [[0,"#1b2a5c"],[0.1,"#21508f"],[0.2,"#2479b5"],[0.35,"#2aa3b9"],[0.5,"#3cbf8f"],[0.7,"#a6d052"],[0.9,"#f1d54b"],[1.1,"#f49a3d"],[1.3,"#e0503a"],[1.5,"#b0204a"]],
  ticks: [0,0.25,0.5,0.75,1,1.5] };
LAYERS.tide = { name: "조류", unit: "m/s", src: "tide", lo: 0, hi: 1.5, flow: "ocean", ocean: true, arrows: "ocean", tideLayer: true,
  stops: LAYERS.current.stops, ticks: [0,0.25,0.5,0.75,1,1.5] };
LAYERS.sst = { name: "수온", unit: "°C", lo: 0, hi: 30, obs: true, src: "ocean",
  stops: [[0,"#3b2a86"],[4,"#2f4fc0"],[8,"#2f8fd8"],[12,"#2fb5b0"],[15,"#4fbf6a"],[18,"#b5d23e"],[21,"#f1d54b"],[24,"#f4a13d"],[27,"#e0503a"],[30,"#9e1b32"]],
  ticks: [0,5,10,15,20,25,30] };
// 추가 레이어 (Windy 레이어 메뉴 구성 참고)
const WAVE_STOPS = LAYERS.wave.stops;
Object.assign(LAYERS, {
  pressure: { name: "기압", unit: "hPa", src: "atm", need: "atm", lo: 985, hi: 1040, flow: "wind", isobars: true,
    stops: [[985,"#5b2a86"],[995,"#3b4cc0"],[1003,"#3f8fd8"],[1010,"#4fb6a8"],[1016,"#86c85c"],[1022,"#e3cf52"],[1028,"#f29a3d"],[1034,"#de4b3b"],[1040,"#9e1b32"]],
    ticks: [990,1000,1010,1020,1030,1040] },
  accum: { name: "누적 강수량", unit: "mm", src: "acc", need: "acc", lo: 0, hi: 150, log: true, flow: "wind",
    stops: [[0,"rgba(40,50,70,0)"],[1,"rgba(120,170,230,0.5)"],[5,"#4f86d9"],[10,"#2e5fc2"],[20,"#2fae6b"],[40,"#e0d23d"],[70,"#f08c2f"],[100,"#de3b3b"],[150,"#b22ba8"]],
    ticks: [1,5,10,20,50,100,150] },
  clouds: { name: "구름", unit: "%", src: "met", need: "cloud", lo: 0, hi: 100, flow: "wind",
    stops: [[0,"rgba(30,40,60,0)"],[15,"rgba(120,130,145,0.15)"],[40,"rgba(170,178,190,0.5)"],[70,"rgba(210,214,222,0.75)"],[100,"rgba(245,246,250,0.92)"]],
    ticks: [0,25,50,75,100] },
  feel: { name: "체감 온도", unit: "°C", src: "met", lo: -30, hi: 35, flow: "wind", stops: LAYERS.temp.stops, ticks: [-20,-10,0,10,20,30] },
  dew: { name: "이슬점", unit: "°C", src: "atm", need: "atm", lo: -30, hi: 30, flow: "wind", stops: LAYERS.temp.stops, ticks: [-20,-10,0,10,20,30] },
  rh: { name: "습도", unit: "%", src: "atm", need: "atm", lo: 0, hi: 100, flow: "wind",
    stops: [[0,"#8a5a2b"],[30,"#c99a4a"],[50,"#d9d27a"],[65,"#7cc46a"],[80,"#3fa3a0"],[90,"#2f6db3"],[100,"#2b3a8c"]], ticks: [0,20,40,60,80,100] },
  cape: { name: "뇌우(CAPE)", unit: "J/kg", src: "atm", need: "atm", lo: 0, hi: 3000, log: true, flow: "wind",
    stops: [[0,"rgba(40,50,70,0)"],[50,"rgba(90,140,200,0.4)"],[200,"#4f9ad9"],[500,"#5fbf6a"],[1000,"#e3cf52"],[1800,"#f08c2f"],[3000,"#c81d3a"]],
    ticks: [100,500,1000,2000,3000] },
  swell1: { name: "너울", unit: "m", src: "swell", need: "swell", lo: 0, hi: 6, flow: "wave", stops: WAVE_STOPS.filter(x => x[0] <= 6), ticks: [0,1,2,3,4,6] },
  swell2: { name: "너울 2", unit: "m", src: "swell2", need: "swell", lo: 0, hi: 6, flow: "wave", stops: WAVE_STOPS.filter(x => x[0] <= 6), ticks: [0,1,2,3,4,6] },
  swell3: { name: "너울 3", unit: "m", src: "swell3", need: "swell", lo: 0, hi: 6, flow: "wave", stops: WAVE_STOPS.filter(x => x[0] <= 6), ticks: [0,1,2,3,4,6] },
  wwave: { name: "풍랑", unit: "m", src: "wwave", need: "swell", lo: 0, hi: 6, flow: "wave", stops: WAVE_STOPS.filter(x => x[0] <= 6), ticks: [0,1,2,3,4,6] },
  energy: { name: "파도 에너지", unit: "kW/m", src: "wave", need: "wave", lo: 0, hi: 60, log: true, flow: "wave",
    stops: [[0,"#33507a"],[3,"#3f78a8"],[8,"#46a8a0"],[15,"#7cc46a"],[25,"#d8d04c"],[40,"#ef8a3c"],[60,"#d8384a"]], ticks: [1,5,10,20,40,60] },
  per: { name: "주기", unit: "s", lo: 0, hi: 16, stops: [[0,"#3a4a6b"],[5,"#4c6a8f"],[8,"#5d8fa8"],[10,"#79b38a"],[12,"#c7c95a"],[14,"#e8a44a"],[16,"#e06a3a"]], ticks: [] },
});
LAYERS.wave.need = "wave";
LAYERS.radar = { name: "레이더", unit: "", tiles: "radar", lo: 0, hi: 1, stops: [[0, "#000000"], [1, "#000000"]], ticks: [] };
LAYERS.satellite = { name: "위성(적외)", unit: "", tiles: "sat", lo: 0, hi: 1, stops: [[0, "#000000"], [1, "#000000"]], ticks: [] };
const LAYER_ORDER = ["wind", "gust", "wave", "swell1", "current", "tide", "temp", "rain", "sst"];
const LAYER_GROUPS = [
  ["바람·기압", ["wind", "gust", "pressure"]],
  ["기온·습도", ["temp", "feel", "dew", "rh"]],
  ["비·구름", ["rain", "accum", "clouds", "cape", "radar", "satellite"]],
  ["파도·바다", ["wave", "swell1", "swell2", "swell3", "wwave", "energy", "current", "tide", "sst"]],
];
const UNITS = { ms: ["m/s", 1], kt: ["kt", 1.943844], kmh: ["km/h", 3.6] };
const isWindLayer = id => id === "wind" || id === "gust";
function wsConv(v) { return v * UNITS[st.unit || "ms"][1]; }
function wsUnit() { return UNITS[st.unit || "ms"][0]; }
const DAYS = ["일","월","화","수","목","금","토"];
const DIRS = ["북","북북동","북동","동북동","동","동남동","남동","남남동","남","남남서","남서","서남서","서","서북서","북서","북북서"];

// ───────── 상태 ─────────
const st = {
  meta: null, model: "ecmwf", layer: "wind", time: null, playing: false, hourly: false,
  particles: true, isobars: true, unit: "ms",
  fields: {}, cur: null,
};
const store = {
  get(k, d) { try { return localStorage.getItem("baram." + k) || d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("baram." + k, v); } catch (e) {} },
};

// ───────── 지도 ─────────
const map = L.map("map", { zoomControl: true, attributionControl: true, minZoom: 4, maxZoom: 18,
  zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 120, worldCopyJump: false, preferCanvas: true })
  .setView([37.0, 129.0], 6);
map.attributionControl.setPosition("topright");
map.createPane("field").style.zIndex = 350;
map.createPane("labels").style.zIndex = 460;
map.getPane("labels").classList.add("labels");

// ───────── 배경 지도 (어둡게 / 일반 / 위성) ─────────
const ESRI = "https://services.arcgisonline.com/ArcGIS/rest/services/";
const CREDIT = " | 예보: ECMWF (CC BY 4.0), NOAA/NCEP, DWD, HYCOM | 수온: 국립수산과학원";
const BASEMAPS = {
  dark: { name: "어둡게", alpha: 0.82, layers: () => [
    L.tileLayer(ESRI + "Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxNativeZoom: 16, maxZoom: 18, attribution: "Tiles &copy; Esri" + CREDIT }),
    L.tileLayer(ESRI + "Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}", { maxNativeZoom: 16, maxZoom: 18, pane: "labels", opacity: 0.9 }),
  ] },
  street: { name: "일반", alpha: 0.6, layers: () => [
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' + CREDIT }),
  ] },
  satellite: { name: "위성", alpha: 0.55, layers: () => [
    L.tileLayer(ESRI + "World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18,
      attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics" + CREDIT }),
    L.tileLayer(ESRI + "Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 18, pane: "labels" }),
  ] },
};
const BASE_ORDER = ["dark", "street", "satellite"];
let baseLayers = [], baseId = "dark";
function setBasemap(id) {
  baseLayers.forEach(l => map.removeLayer(l));
  baseId = BASEMAPS[id] ? id : "dark";
  baseLayers = BASEMAPS[baseId].layers();
  baseLayers.forEach(l => l.addTo(map));
  try { localStorage.setItem("baram.base", baseId); } catch (e) {}
  const b = document.getElementById("basemap");
  if (b) b.innerHTML = `🗺<span class="bm-name"> ${BASEMAPS[baseId].name}</span>`;
  if (typeof drawField === "function" && st.meta) drawField();
}
try { baseId = localStorage.getItem("baram.base") || "dark"; } catch (e) {}
setBasemap(baseId);
document.getElementById("basemap").onclick = () => {
  setBasemap(BASE_ORDER[(BASE_ORDER.indexOf(baseId) + 1) % BASE_ORDER.length]);
};
// 해안선·국경선 (Natural Earth) — 색 위에 그려서 잘 보이게
fetch("coast.json").then(r => r.json()).then(lines => {
  const rend = L.canvas({ pane: "labels", padding: 0.5 });
  L.polyline(lines.map(l => l.map(([x, y]) => [y, x])), {
    renderer: rend, color: "#ffffff", weight: 0.9, opacity: 0.55, interactive: false,
  }).addTo(map);
}).catch(() => {});

// ───────── PNG → 숫자 배열 ─────────
async function loadImageData(url) {
  const r = await fetch(url, { cache: "force-cache" });
  if (!r.ok) throw new Error(r.status + " " + url);
  const blob = await r.blob();
  let src;
  try {
    src = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  } catch (e) {
    src = await new Promise((res, rej) => {
      const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(blob);
    });
  }
  const c = document.createElement("canvas");
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(src, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

function decode(kind, img) {
  const R = st.meta.ranges, n = img.width * img.height, d = img.data;
  const f = { W: img.width, H: img.height };
  const ch = (lo, hi, i) => lo + d[i] / 255 * (hi - lo);
  if (kind === "wind") {
    f.u = new Float32Array(n); f.v = new Float32Array(n); f.g = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      if (d[i + 3] < 128) { f.u[p] = f.v[p] = f.g[p] = NaN; continue; }
      f.u[p] = ch(R.uv[0], R.uv[1], i); f.v[p] = ch(R.uv[0], R.uv[1], i + 1); f.g[p] = ch(R.gust[0], R.gust[1], i + 2);
    }
  } else if (kind === "met") {
    f.t = new Float32Array(n); f.pr = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      if (d[i + 3] < 128) { f.t[p] = f.pr[p] = NaN; continue; }
      f.t[p] = ch(R.t[0], R.t[1], i);
      const s = d[i + 1] / 255; f.pr[p] = s * s * R.pr_max;
    }
    f.cc = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) f.cc[p] = d[i + 3] < 128 ? NaN : d[i + 2] / 255 * 100;
  } else if (kind === "acc") {
    f.acc = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) { if (d[i + 3] < 128) { f.acc[p] = NaN; continue; } const s = d[i] / 255; f.acc[p] = s * s * R.acc_max; }
  } else if (kind === "atm") {
    f.msl = new Float32Array(n); f.td = new Float32Array(n); f.cape = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      if (d[i + 3] < 128) { f.msl[p] = f.td[p] = f.cape[p] = NaN; continue; }
      f.msl[p] = ch(R.msl[0], R.msl[1], i); f.td[p] = ch(R.td[0], R.td[1], i + 1);
      const s = d[i + 2] / 255; f.cape[p] = s * s * R.cape_max;
    }
  } else if (kind === "ocean" || kind === "tide") {
    f.cu = new Float32Array(n); f.cv = new Float32Array(n); f.st = new Float32Array(n);
    const bl = kind === "tide" ? [0, R.cur[1]] : R.sst;     // 조류 파일의 B = 실제 흐름 속력
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      if (d[i + 3] < 128) { f.cu[p] = f.cv[p] = f.st[p] = NaN; continue; }
      f.cu[p] = ch(R.cur[0], R.cur[1], i); f.cv[p] = ch(R.cur[0], R.cur[1], i + 1); f.st[p] = ch(bl[0], bl[1], i + 2);
    }
  } else {
    f.hs = new Float32Array(n); f.d = new Float32Array(n); f.p = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      if (d[i + 3] < 128) { f.hs[p] = f.d[p] = f.p[p] = NaN; continue; }
      f.hs[p] = ch(R.swh[0], R.swh[1], i); f.d[p] = ch(R.dir[0], R.dir[1], i + 1); f.p[p] = ch(R.per[0], R.per[1], i + 2);
    }
  }
  return f;
}

function fieldURL(model, kind, step) {
  const m = st.meta.models[model];
  return `data/${model}/${m.run}/${kind}_${String(step).padStart(3, "0")}.png`;
}
function getField(model, kind, step) {
  const key = `${model}|${kind}|${step}`;
  if (!st.fields[key]) {
    const br = bracket(model, step);
    st.fields[key] = (br
      ? Promise.all([getField(model, kind, br.a), getField(model, kind, br.b)]).then(([fa, fb]) => blendField(fa, fb, br.w))
      : loadImageData(fieldURL(model, kind, step)).then(img => decode(kind, img)))
      .catch(e => { delete st.fields[key]; throw e; });
    const keys = Object.keys(st.fields);
    if (keys.length > 160) delete st.fields[keys[0]];
  }
  return st.fields[key];
}

// ───────── 격자 샘플링 ─────────
function sampler(arr, f) {
  const g = st.meta.grid;
  return (lat, lon) => {
    const x = (lon - g.lon0) / g.res, y = (g.lat1 - lat) / g.res;
    const W = f.W, H = f.H;
    if (!(x >= 0 && y >= 0 && x <= W - 1 && y <= H - 1)) return NaN;
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, W - 1), y1 = Math.min(y0 + 1, H - 1);
    const fx = x - x0, fy = y - y0;
    const a = arr[y0 * W + x0], b = arr[y0 * W + x1], c = arr[y1 * W + x0], dd = arr[y1 * W + x1];
    if (a !== a || b !== b || c !== c || dd !== dd) {
      const nx = fx < 0.5 ? x0 : x1, ny = fy < 0.5 ? y0 : y1;
      return arr[ny * W + nx];
    }
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + dd * fx) * fy;
  };
}

function rhOf(t, td) { return 100 * Math.exp(17.625 * td / (243.04 + td)) / Math.exp(17.625 * t / (243.04 + t)); }
function feelsLike(t, ws, rh) {
  if (!(t === t)) return NaN;
  const kmh = ws * 3.6;
  if (t <= 10 && kmh > 4.8) return 13.12 + 0.6215 * t - 11.37 * Math.pow(kmh, 0.16) + 0.3965 * t * Math.pow(kmh, 0.16);
  if (t >= 27 && rh === rh) {
    const T = t * 9 / 5 + 32, R = rh;
    const HI = -42.379 + 2.04901523 * T + 10.14333127 * R - 0.22475541 * T * R - 0.00683783 * T * T - 0.05481717 * R * R
      + 0.00122874 * T * T * R + 0.00085282 * T * R * R - 0.00000199 * T * T * R * R;
    return (HI - 32) * 5 / 9;
  }
  return t;
}
function scalarOf(layer, f, cur = st.cur || {}) {
  if (layer === "accum") {
    const sa = sampler(f.acc, f), base = cur.accBase, sb = base ? sampler(base.acc, base) : null;
    return (la, lo) => Math.max(0, sa(la, lo) - (sb ? sb(la, lo) : 0));
  }
  if (layer === "pressure") return sampler(f.msl, f);
  if (layer === "clouds") return sampler(f.cc, f);
  if (layer === "dew") return sampler(f.td, f);
  if (layer === "cape") return sampler(f.cape, f);
  if (layer === "rh" && cur.met) {
    const st_ = sampler(cur.met.t, cur.met), sd = sampler(f.td, f);
    return (la, lo) => Math.min(100, rhOf(st_(la, lo), sd(la, lo)));
  }
  if (layer === "feel" && cur.wind) {
    const stt = sampler(f.t, f), su = sampler(cur.wind.u, cur.wind), sv = sampler(cur.wind.v, cur.wind);
    const sd = cur.atm ? sampler(cur.atm.td, cur.atm) : null;
    return (la, lo) => { const t = stt(la, lo); return feelsLike(t, Math.hypot(su(la, lo), sv(la, lo)), sd ? rhOf(t, sd(la, lo)) : NaN); };
  }
  if (layer === "energy") {
    const sh = sampler(f.hs, f), sp = sampler(f.p, f);
    return (la, lo) => { const h = sh(la, lo); return 0.49 * h * h * sp(la, lo); };
  }
  if (layer === "swell1" || layer === "swell2" || layer === "swell3" || layer === "wwave") return sampler(f.hs, f);
  if (layer === "wind") {
    const su = sampler(f.u, f), sv = sampler(f.v, f);
    return (la, lo) => Math.hypot(su(la, lo), sv(la, lo));
  }
  if (layer === "gust") return sampler(f.g, f);
  if (layer === "current" || layer === "tide") {
    const su = sampler(f.cu, f), sv = sampler(f.cv, f);
    return (la, lo) => Math.hypot(su(la, lo), sv(la, lo));
  }
  if (layer === "sst") return sampler(f.st, f);
  if (layer === "wave") return sampler(f.hs, f);
  if (layer === "temp") return sampler(f.t, f);
  return sampler(f.pr, f);
}

// ───────── 색상표 ─────────
function parseColor(c) {
  if (c.startsWith("#")) return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255];
  const m = c.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], Math.round((m[3] ?? 1) * 255)];
}
const LUTS = {};
const tf = (Ly, v) => Ly.log ? Math.sqrt(Math.max(0, v)) : v;
const itf = (Ly, v) => Ly.log ? v * v : v;
function lutFor(name) {
  if (LUTS[name]) return LUTS[name];
  const L_ = LAYERS[name], lut = new Uint8ClampedArray(512 * 4);
  const stops = L_.stops.map(([v, c]) => [v, parseColor(c)]);
  for (let i = 0; i < 512; i++) {
    const v = itf(L_, tf(L_, L_.lo) + (i / 511) * (tf(L_, L_.hi) - tf(L_, L_.lo)));
    let k = 0; while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
    const [v0, c0] = stops[k], [v1, c1] = stops[k + 1];
    const t = Math.max(0, Math.min(1, (v - v0) / (v1 - v0)));
    for (let j = 0; j < 4; j++) lut[i * 4 + j] = c0[j] + (c1[j] - c0[j]) * t;
  }
  return (LUTS[name] = lut);
}

// ───────── 색 채우기 레이어 ─────────
const fieldCanvas = document.createElement("canvas");
fieldCanvas.className = "overlay-canvas";
map.getPane("field").appendChild(fieldCanvas);
const fctx = fieldCanvas.getContext("2d");
const SCALE = window.devicePixelRatio > 1 && innerWidth < 800 ? 3 : 2;

function drawField() {
  const size = map.getSize();
  const w = Math.ceil(size.x / SCALE), h = Math.ceil(size.y / SCALE);
  L.DomUtil.setPosition(fieldCanvas, map.containerPointToLayerPoint([0, 0]));
  fieldCanvas.width = w; fieldCanvas.height = h;
  fieldCanvas.style.width = size.x + "px"; fieldCanvas.style.height = size.y + "px";
  fieldCanvas.style.display = "";
  drawArrows();
  const Ly0 = LAYERS[st.layer];
  if (Ly0.nofill || Ly0.tiles) { fctx.clearRect(0, 0, w, h); return; }        // 흐름 탭: 색 없이 화살표·입자만
  const f = Ly0.obs ? sstField : (st.cur && st.cur[Ly0.src]);      // 수온 탭: HYCOM 수온 + 관측소
  if (!f) { fctx.clearRect(0, 0, w, h); return; }
  const val = scalarOf(st.layer, f, st.cur || {}), lut = lutFor(st.layer), Ly = LAYERS[st.layer];
  const alpha = BASEMAPS[baseId].alpha;
  const lats = new Float64Array(h), lons = new Float64Array(w);
  for (let y = 0; y < h; y++) lats[y] = map.containerPointToLatLng([0, y * SCALE + SCALE / 2]).lat;
  for (let x = 0; x < w; x++) lons[x] = map.containerPointToLatLng([x * SCALE + SCALE / 2, 0]).lng;
  const img = fctx.createImageData(w, h), d = img.data, tlo = tf(Ly, Ly.lo), span = tf(Ly, Ly.hi) - tlo;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = val(lats[y], lons[x]);
      const o = (y * w + x) * 4;
      if (v !== v || (Ly.log && v < 0.05)) { d[o + 3] = 0; continue; }
      const k = Math.max(0, Math.min(511, Math.round((tf(Ly, v) - tlo) / span * 511))) * 4;
      d[o] = lut[k]; d[o + 1] = lut[k + 1]; d[o + 2] = lut[k + 2]; d[o + 3] = lut[k + 3] * (Ly.obs ? alpha * 0.75 : alpha);
    }
  }
  fctx.putImageData(img, 0, 0);
}

// ───────── 등압선 ─────────
const isoCache = new WeakMap();
function isolines(f) {
  if (isoCache.has(f)) return isoCache.get(f);
  const W = f.W, H = f.H, g = st.meta.grid;
  let a = Float32Array.from(f.msl);
  for (let pass = 0; pass < 3; pass++) {             // 8비트 저장에서 생긴 계단을 부드럽게
    const b = new Float32Array(a.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let sum = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= H || xx >= W) continue;
        const v = a[yy * W + xx]; if (v === v) { sum += v; n++; }
      }
      b[y * W + x] = n ? sum / n : NaN;
    }
    a = b;
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of a) if (v === v) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const out = [];
  for (let lv = Math.ceil(lo / 2) * 2; lv <= hi; lv += 2) {
    const segs = [];
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const v0 = a[y * W + x], v1 = a[y * W + x + 1], v2 = a[(y + 1) * W + x + 1], v3 = a[(y + 1) * W + x];
      if (!(v0 === v0 && v1 === v1 && v2 === v2 && v3 === v3)) continue;
      const pts = [];
      const edge = (va, vb, xa, ya, xb, yb) => {
        if ((va < lv) !== (vb < lv)) { const t = (lv - va) / (vb - va); pts.push(xa + (xb - xa) * t, ya + (yb - ya) * t); }
      };
      edge(v0, v1, x, y, x + 1, y); edge(v1, v2, x + 1, y, x + 1, y + 1);
      edge(v2, v3, x + 1, y + 1, x, y + 1); edge(v3, v0, x, y + 1, x, y);
      for (let k = 0; k + 3 < pts.length; k += 4) segs.push(pts[k], pts[k + 1], pts[k + 2], pts[k + 3]);
    }
    // 격자 좌표 → 위경도
    const ll = new Float32Array(segs.length);
    for (let k = 0; k < segs.length; k += 2) { ll[k] = g.lat1 - segs[k + 1] * g.res; ll[k + 1] = g.lon0 + segs[k] * g.res; }
    out.push({ lv, ll });
  }
  isoCache.set(f, out);
  return out;
}
function drawIsobars(f, size) {
  const lines = isolines(f), z = map.getZoom();
  actx.save();
  const labels = [];
  for (const { lv, ll } of lines) {
    const major = lv % 4 === 0;
    actx.beginPath();
    let cand = null;
    for (let k = 0; k < ll.length; k += 4) {
      const p1 = map.latLngToContainerPoint([ll[k], ll[k + 1]]), p2 = map.latLngToContainerPoint([ll[k + 2], ll[k + 3]]);
      if ((p1.x < -10 && p2.x < -10) || (p1.y < -10 && p2.y < -10) || (p1.x > size.x + 10 && p2.x > size.x + 10) || (p1.y > size.y + 10 && p2.y > size.y + 10)) continue;
      actx.moveTo(p1.x, p1.y); actx.lineTo(p2.x, p2.y);
      if (major && k % 160 === 0 && p1.x > 40 && p1.x < size.x - 40 && p1.y > 80 && p1.y < size.y - 180) {
        if (labels.every(q => Math.hypot(q[0] - p1.x, q[1] - p1.y) > 170)) { labels.push([p1.x, p1.y, lv]); }
      }
    }
    actx.strokeStyle = major ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.4)";
    actx.lineWidth = major ? 1.4 : 0.9;
    actx.stroke();
    void cand;
  }
  actx.font = "600 11px sans-serif"; actx.textAlign = "center"; actx.textBaseline = "middle";
  for (const [x, y, lv] of labels) {
    const t = String(lv), w = actx.measureText(t).width + 8;
    actx.fillStyle = "rgba(14,17,23,0.75)"; actx.fillRect(x - w / 2, y - 8, w, 16);
    actx.fillStyle = "#fff"; actx.fillText(t, x, y);
  }
  actx.restore();
  void z;
}

// ───────── 방향 화살표 (흐름·파도·해류) ─────────
const arrowCanvas = document.createElement("canvas");
arrowCanvas.className = "overlay-canvas";
map.getPane("field").appendChild(arrowCanvas);
const actx = arrowCanvas.getContext("2d");
function vecAt(kind, lat, lon) {
  if (!st.cur) return null;
  if (kind === "wind" && st.cur.wind) {
    const f = st.cur.wind, u = sampler(f.u, f)(lat, lon), v = sampler(f.v, f)(lat, lon);
    if (u !== u) return null;
    const sp = Math.hypot(u, v);
    return { a: Math.atan2(u, v), sp, len: 7 + Math.min(sp, 25) * 0.9, label: sp.toFixed(0) };
  }
  if (kind === "wave" && st.cur.wave) {
    const f = st.cur.wave, d = sampler(f.d, f)(lat, lon), h = sampler(f.hs, f)(lat, lon);
    if (d !== d || h !== h) return null;
    return { a: (d + 180) * Math.PI / 180, sp: h, len: 8 + Math.min(h, 6) * 3.5, label: h.toFixed(1) };
  }
  if (kind === "ocean" && st.cur[LAYERS[st.layer].src]) {
    const f = st.cur[LAYERS[st.layer].src], u = sampler(f.cu, f)(lat, lon), v = sampler(f.cv, f)(lat, lon);
    if (u !== u) return null;
    const sp = Math.hypot(u, v);
    return { a: Math.atan2(u, v), sp, len: 6 + Math.min(sp, 1.5) * 16, label: sp.toFixed(2) };
  }
  return null;
}
function drawArrows() {
  const size = map.getSize(), r = Math.min(window.devicePixelRatio || 1, 2);
  L.DomUtil.setPosition(arrowCanvas, map.containerPointToLayerPoint([0, 0]));
  arrowCanvas.width = size.x * r; arrowCanvas.height = size.y * r;
  arrowCanvas.style.width = size.x + "px"; arrowCanvas.style.height = size.y + "px";
  arrowCanvas.style.display = "";
  actx.setTransform(r, 0, 0, r, 0, 0);
  actx.clearRect(0, 0, size.x, size.y);
  if (st.isobars && st.cur && st.cur.atm && !LAYERS[st.layer].ocean && !LAYERS[st.layer].obs) drawIsobars(st.cur.atm, size);
  const kind = LAYERS[st.layer].arrows;
  if (!kind || !st.cur) return;
  const gap = LAYERS[st.layer].nofill ? 46 : 58, z = map.getZoom();
  const showLabel = LAYERS[st.layer].nofill && z >= 7;
  const lut = lutFor(st.layer), Ly = LAYERS[st.layer];
  actx.lineCap = "round"; actx.lineJoin = "round"; actx.font = "600 10px sans-serif"; actx.textAlign = "center";
  for (let y = gap / 2; y < size.y; y += gap) {
    for (let x = gap / 2; x < size.x; x += gap) {
      const ll = map.containerPointToLatLng([x, y]);
      const v = vecAt(kind, ll.lat, ll.lng);
      if (!v) continue;
      const dx = Math.sin(v.a) * v.len, dy = -Math.cos(v.a) * v.len;
      const x0 = x - dx / 2, y0 = y - dy / 2, x1 = x + dx / 2, y1 = y + dy / 2;
      const hl = Math.max(4, v.len * 0.35), ang = Math.atan2(dy, dx);
      let col = "#ffffff";
      if (LAYERS[st.layer].nofill) {
        const k = Math.max(0, Math.min(511, Math.round((v.sp - Ly.lo) / (Ly.hi - Ly.lo) * 511))) * 4;
        col = `rgb(${lut[k]},${lut[k + 1]},${lut[k + 2]})`;
      }
      const path = () => {
        actx.beginPath(); actx.moveTo(x0, y0); actx.lineTo(x1, y1);
        actx.moveTo(x1, y1); actx.lineTo(x1 - hl * Math.cos(ang - 0.45), y1 - hl * Math.sin(ang - 0.45));
        actx.moveTo(x1, y1); actx.lineTo(x1 - hl * Math.cos(ang + 0.45), y1 - hl * Math.sin(ang + 0.45));
      };
      actx.strokeStyle = "rgba(0,0,0,0.55)"; actx.lineWidth = 3.6; path(); actx.stroke();
      actx.strokeStyle = col; actx.lineWidth = 1.8; path(); actx.stroke();
      if (showLabel) {
        actx.fillStyle = "rgba(0,0,0,0.6)"; actx.fillText(v.label, x + 1, y + v.len / 2 + 12);
        actx.fillStyle = "#fff"; actx.fillText(v.label, x, y + v.len / 2 + 11);
      }
    }
  }
}

// ───────── 흐름 입자 ─────────
const pc = document.getElementById("particles"), pctx = pc.getContext("2d");
map.createPane("flow").style.zIndex = 455;   // 지명(460) 아래, 팝업(700) 아래
map.getPane("flow").style.pointerEvents = "none";
map.getPane("flow").appendChild(pc);
let parts = [], flow = null, running = false, dpr = 1, raf = 0;
let rowLat = new Float64Array(0), lon0px = 0, lonPerPx = 0;
function buildProj() {
  const H = innerHeight + 2;
  rowLat = new Float64Array(H);
  for (let y = 0; y < H; y++) rowLat[y] = map.containerPointToLatLng([0, y]).lat;
  lon0px = map.containerPointToLatLng([0, 0]).lng;
  lonPerPx = (map.containerPointToLatLng([innerWidth, 0]).lng - lon0px) / innerWidth;
}

function buildFlow() {
  flow = null;
  if (!st.cur) return;
  const kind = LAYERS[st.layer].flow;
  if (kind === "wind" && st.cur.wind) {
    const f = st.cur.wind, su = sampler(f.u, f), sv = sampler(f.v, f);
    flow = (la, lo) => [su(la, lo), sv(la, lo)];
  } else if (kind === "ocean" && st.cur[LAYERS[st.layer].src]) {
    const f = st.cur[LAYERS[st.layer].src], su = sampler(f.cu, f), sv = sampler(f.cv, f);
    flow = (la, lo) => [su(la, lo) * 22, sv(la, lo) * 22];   // 해류는 느려서 화면에서 잘 보이게 확대
  } else if (kind === "wave" && st.cur[LAYERS[st.layer].src]) {
    const f = st.cur[LAYERS[st.layer].src], sd = sampler(f.d, f), sp = sampler(f.p, f);
    flow = (la, lo) => {
      const d = sd(la, lo); if (d !== d) return [NaN, NaN];
      const to = (d + 180) * Math.PI / 180, s = 2 + sp(la, lo) * 0.7;
      return [Math.sin(to) * s, Math.cos(to) * s];
    };
  }
}

function resizeParticles() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  pc.width = innerWidth * dpr; pc.height = innerHeight * dpr;
  pc.style.width = innerWidth + "px"; pc.style.height = innerHeight + "px";
  const n = Math.min(innerWidth < 800 ? 1800 : 4500, Math.round(innerWidth * innerHeight / (innerWidth < 800 ? 260 : 230)));
  parts = Array.from({ length: n }, () => spawn({}));
}
function spawn(p) {
  p.x = Math.random() * innerWidth; p.y = Math.random() * innerHeight;
  p.age = Math.floor(Math.random() * 90); p.max = 50 + Math.random() * 70;
  return p;
}
function startParticles() {
  if (running || !st.particles || (st.layer && LAYERS[st.layer].tiles)) return;
  running = true;
  L.DomUtil.setPosition(pc, map.containerPointToLayerPoint([0, 0]));
  buildProj();
  pctx.clearRect(0, 0, pc.width, pc.height);
  const tick = () => {
    if (!running) return;
    step();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
function stopParticles() {
  running = false; cancelAnimationFrame(raf);
  pctx.clearRect(0, 0, pc.width, pc.height);
}
function step() {
  const ctx = pctx;
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = "rgba(0,0,0,0.92)";
  ctx.fillRect(0, 0, pc.width, pc.height);
  ctx.globalCompositeOperation = "source-over";
  if (!flow) return;
  const z = map.getZoom(), k = 0.05 * Math.pow(1.25, Math.min(z, 10) - 6);
  const isWave = LAYERS[st.layer].flow === "wave";
  ctx.lineWidth = (isWave ? 1.4 : 1.1) * dpr;
  ctx.strokeStyle = isWave ? "rgba(225,245,255,0.75)" : (st.layer === "wind" || st.layer === "gust" ? "rgba(255,255,255,0.78)" : "rgba(255,255,255,0.5)");
  ctx.beginPath();
  for (const p of parts) {
    if (++p.age > p.max) { spawn(p); p.age = 0; continue; }
    const yi = p.y | 0, fy = p.y - yi;
    const lat = rowLat[yi] + (rowLat[yi + 1] - rowLat[yi]) * fy, lon = lon0px + p.x * lonPerPx;
    const [u, v] = flow(lat, lon);
    if (u !== u || v !== v) { spawn(p); p.age = Math.floor(p.max * Math.random()); continue; }
    const nx = p.x + u * k, ny = p.y - v * k;
    ctx.moveTo(p.x * dpr, p.y * dpr); ctx.lineTo(nx * dpr, ny * dpr);
    p.x = nx; p.y = ny;
    if (p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight) spawn(p);
  }
  ctx.stroke();
}

// ───────── 시간 ─────────
// 해류 탭은 HYCOM 자료를 쓰고, 나머지는 선택한 기상 모델을 쓴다
function dm() {
  const L_ = LAYERS[st.layer], ms = st.meta.models;
  if (L_.ocean && ms.hycom) return "hycom";
  if (L_.need && !(ms[st.model] && ms[st.model][L_.need])) {     // 이 모델에 없는 자료면 GFS로 대신
    if (ms.gfs && ms.gfs[L_.need]) return "gfs";
  }
  return st.model;
}
function modelTimes(model, all = false) {
  const m = st.meta.models[model]; const t0 = Date.parse(m.runTime);
  let steps;
  if (all) steps = m.steps;
  else if (st.hourly) {                       // 1시간: 원자료가 3·6시간 간격인 구간은 앞뒤 예보로 시간 보간
    const last = m.steps[m.steps.length - 1]; steps = [];
    for (let h = m.steps[0]; h <= last; h++) steps.push(h);
  } else steps = m.steps.filter(s => s % 3 === 0);
  return steps.map(s => ({ step: s, t: t0 + s * 3600e3 }));
}
// 원자료에 없는 시각이면 앞뒤 시각과 비율을 돌려줌
function bracket(model, step) {
  const ss = st.meta.models[model].steps;
  if (ss.includes(step)) return null;
  let a = ss[0], b = ss[ss.length - 1];
  for (const s of ss) { if (s <= step) a = s; if (s >= step) { b = s; break; } }
  if (a === b) return null;
  return { a, b, w: (step - a) / (b - a) };
}
const ANGLE_KEYS = new Set(["d", "wd", "dir", "s1d", "s2d", "s3d", "wwd"]);
function lerpAngle(x, y, w) { const d = ((y - x + 540) % 360) - 180; return (x + d * w + 360) % 360; }
function blendField(fa, fb, w) {
  const f = { W: fa.W, H: fa.H, interp: true };
  for (const k of Object.keys(fa)) {
    const A = fa[k], B = fb[k];
    if (!(A instanceof Float32Array) || !(B instanceof Float32Array)) continue;
    const C = new Float32Array(A.length), ang = ANGLE_KEYS.has(k);
    for (let i = 0; i < A.length; i++) {
      const x = A[i], y = B[i];
      if (x !== x) { C[i] = w > 0.5 ? y : NaN; continue; }
      if (y !== y) { C[i] = w < 0.5 ? x : NaN; continue; }
      C[i] = ang ? lerpAngle(x, y, w) : x + (y - x) * w;
    }
    f[k] = C;
  }
  return f;
}
function blendPoint(pa, pb, w) {
  const o = {};
  for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)])) {
    const x = pa[k], y = pb[k];
    if (!ok(x)) { o[k] = y; continue; }
    if (!ok(y)) { o[k] = x; continue; }
    o[k] = ANGLE_KEYS.has(k) ? lerpAngle(x, y, w) : x + (y - x) * w;
  }
  if (ok(pa.ws) && ok(pb.ws)) {                // 바람은 u·v로 섞어 방향이 자연스럽게
    const r = Math.PI / 180;
    const ua = -pa.ws * Math.sin(pa.wd * r), va = -pa.ws * Math.cos(pa.wd * r);
    const ub = -pb.ws * Math.sin(pb.wd * r), vb = -pb.ws * Math.cos(pb.wd * r);
    const u = ua + (ub - ua) * w, v = va + (vb - va) * w;
    o.ws = Math.hypot(u, v); o.wd = (Math.atan2(-u, -v) / r + 360) % 360;
  }
  return o;
}
function kst(t) { return new Date(t + 9 * 3600e3); }
function fmtTime(t, withDay = true) {
  const d = kst(t);
  const md = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  return (withDay ? `${md} (${DAYS[d.getUTCDay()]}) ` : "") + `${String(d.getUTCHours()).padStart(2, "0")}시`;
}
function nearestIdx(times, t) {
  let bi = 0, bd = Infinity;
  times.forEach((x, i) => { const d = Math.abs(x.t - t); if (d < bd) { bd = d; bi = i; } });
  return bi;
}

// ───────── UI ─────────
const $ = id => document.getElementById(id);
const slider = $("slider");

function msg(text, ms) {
  const el = $("msg");
  if (!text) { el.hidden = true; return; }
  el.textContent = text; el.hidden = false;
  if (ms) setTimeout(() => { if (el.textContent === text) el.hidden = true; }, ms);
}

function buildChips() {
  const mEl = $("models"); mEl.innerHTML = "";
  for (const id of MODEL_ORDER) {
    const b = document.createElement("button");
    b.className = "chip"; b.textContent = MODEL_INFO[id].name; b.dataset.id = id;
    b.onclick = () => setModel(id);
    mEl.appendChild(b);
  }
  const lEl = $("layers"); lEl.innerHTML = "";
  for (const id of LAYER_ORDER) {
    const b = document.createElement("button");
    b.className = "chip"; b.textContent = LAYERS[id].name; b.dataset.id = id;
    b.onclick = () => setLayer(id);
    lEl.appendChild(b);
  }
  const more = document.createElement("button");
  more.className = "chip more"; more.id = "layermore"; more.textContent = "☰ 레이어";
  more.onclick = () => { $("layermenu").hidden = !$("layermenu").hidden; };
  lEl.appendChild(more);
  // 레이어 메뉴
  const menu = $("layermenu");
  let html = `<div class="lm-head">레이어 <button class="lm-x" aria-label="닫기">✕</button></div>`;
  for (const [g, ids] of LAYER_GROUPS) {
    html += `<div class="lm-group">${g}</div><div class="lm-items">` +
      ids.map(id => `<button class="lm-item" data-layer="${id}">${LAYERS[id].name}</button>`).join("") + `</div>`;
  }
  html += `<div class="lm-group">도구</div><div class="lm-items">
    <button class="lm-item" id="measurebtn">📏 거리 재기</button></div>`;
  html += `<div class="lm-group">표시</div><div class="lm-items">
    <button class="lm-item tog" data-tog="particles">입자 애니메이션</button>
    <button class="lm-item tog" data-tog="isobars">등압선</button></div>
    <div class="lm-group">풍속 단위</div><div class="lm-items">` +
    Object.entries(UNITS).map(([k, [n]]) => `<button class="lm-item" data-unit="${k}">${n}</button>`).join("") + `</div>`;
  menu.innerHTML = html;
  menu.querySelector(".lm-x").onclick = () => { menu.hidden = true; };
  menu.querySelector("#measurebtn").onclick = () => { menu.hidden = true; startMeasure(); };
  menu.querySelectorAll("[data-layer]").forEach(b => b.onclick = () => { setLayer(b.dataset.layer); if (innerWidth < 800) menu.hidden = true; });
  menu.querySelectorAll("[data-tog]").forEach(b => b.onclick = () => {
    const k = b.dataset.tog; st[k] = !st[k]; store.set(k, st[k] ? "1" : "0"); paintMenu();
    if (k === "particles") { if (st.particles) startParticles(); else stopParticles(); }
    if (k === "isobars") loadCurrent();
  });
  menu.querySelectorAll("[data-unit]").forEach(b => b.onclick = () => {
    st.unit = b.dataset.unit; store.set("unit", st.unit); paintMenu(); drawLegend(); buildDetail(); updateCompass();
  });
}
function paintMenu() {
  const menu = $("layermenu");
  menu.querySelectorAll("[data-tog]").forEach(b => b.classList.toggle("on", !!st[b.dataset.tog]));
  menu.querySelectorAll("[data-unit]").forEach(b => b.classList.toggle("on", b.dataset.unit === st.unit));
}
function layerAvailable(id) {
  const L_ = LAYERS[id], ms = st.meta.models;
  if (L_.ocean || id === "sst") return !!ms.hycom || id === "sst";
  if (!L_.need) return true;
  return Object.values(ms).some(m => m && m[L_.need]);
}
function refreshChips() {
  const ms = st.meta.models;
  document.querySelectorAll("#models .chip").forEach(b => {
    const id = b.dataset.id, m = ms[id];
    b.classList.toggle("on", id === st.model);
    b.disabled = !m || !!LAYERS[st.layer].ocean;
    b.title = !m ? "아직 데이터 없음" : MODEL_INFO[id].desc;
  });
  document.querySelectorAll("#layers .chip[data-id]").forEach(b => {
    const id = b.dataset.id;
    b.classList.toggle("on", id === st.layer);
    b.disabled = !layerAvailable(id);
  });
  document.querySelectorAll("#layermenu [data-layer]").forEach(b => {
    b.classList.toggle("on", b.dataset.layer === st.layer);
    b.disabled = !layerAvailable(b.dataset.layer);
  });
  const more = $("layermore");
  if (more) { const inQuick = LAYER_ORDER.includes(st.layer); more.classList.toggle("on", !inQuick); more.textContent = inQuick ? "☰ 레이어" : "☰ " + LAYERS[st.layer].name; }
  if (LAYERS[st.layer].tiles) {
    $("runinfo").textContent = LAYERS[st.layer].tiles === "radar" ? "RainViewer 강수 레이더 · 10분 간격 최근 2시간" : "NASA GIBS · 히마와리 적외(Band 13)";
  } else if (LAYERS[st.layer].ocean) {
    $("runinfo").textContent = `HYCOM 해양모델 1/12° · ${fmtTime(Date.parse(ms.hycom.runTime))} 기준`;
  } else {
    const id = dm(), m = ms[id];
    const sub = id !== st.model ? ` (${MODEL_INFO[st.model].name}에 없는 자료라 GFS-Wave)` : "";
    $("runinfo").textContent = `${MODEL_INFO[id].name} ${MODEL_INFO[id].desc} · ${fmtTime(Date.parse(m.runTime))} 실행${sub}`;
  }
}

function drawLegend() {
  const Ly = LAYERS[st.layer], lut = lutFor(st.layer), c = $("legendbar"), ctx = c.getContext("2d");
  const img = ctx.createImageData(c.width, c.height);
  for (let x = 0; x < c.width; x++) {
    const k = Math.round(x / (c.width - 1) * 511) * 4;
    for (let y = 0; y < c.height; y++) {
      const o = (y * c.width + x) * 4;
      img.data[o] = lut[k]; img.data[o + 1] = lut[k + 1]; img.data[o + 2] = lut[k + 2]; img.data[o + 3] = Math.max(lut[k + 3], 60);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = $("legendticks"); t.innerHTML = "";
  for (const v of Ly.ticks) {
    const s = document.createElement("span");
    s.style.left = ((tf(Ly, v) - tf(Ly, Ly.lo)) / (tf(Ly, Ly.hi) - tf(Ly, Ly.lo)) * 100) + "%";
    s.textContent = isWindLayer(st.layer) ? Math.round(wsConv(v)) : v;
    t.appendChild(s);
  }
  const u = document.createElement("span"); u.className = "unit"; u.textContent = Ly.name + " (" + (isWindLayer(st.layer) ? wsUnit() : Ly.unit) + ")";
  t.appendChild(u);
}

// ───────── 레이더·위성 (타일) ─────────
let tileFrames = [], tileLayer = null, tileKind = null;
async function loadFrames(kind) {
  if (kind === "radar") {
    const d = await (await fetch("https://api.rainviewer.com/public/weather-maps.json", { cache: "no-store" })).json();
    return d.radar.past.map(f => ({ t: f.time * 1000,
      url: `${d.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, maxNative: 7, attr: "레이더 &copy; RainViewer" }));
  }
  return [{ t: null, url: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/Himawari_AHI_Band13_Clean_Infrared/default/default/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png",
    maxNative: 6, attr: "위성 &copy; NASA GIBS / JMA Himawari" }];
}
function showTiles(i) {
  const f = tileFrames[i]; if (!f) return;
  if (tileLayer) map.removeLayer(tileLayer);
  tileLayer = L.tileLayer(f.url, { pane: "field", opacity: tileKind === "sat" ? 0.75 : 0.85, maxNativeZoom: f.maxNative, maxZoom: 18, attribution: f.attr }).addTo(map);
  setTimeLabel();
}
function clearTiles() { if (tileLayer) { map.removeLayer(tileLayer); tileLayer = null; } tileKind = null; }

// 재생 막대 위치(칸 번호 기준)와 같은 자리에 눈금을 찍기 위한 변환. 손잡이 지름 16px만큼 양 끝을 비움
const THUMB = 16;
function sliderPos(times, t) {
  const n = times.length - 1; if (n <= 0) return 0;
  if (t <= times[0].t) return 0;
  if (t >= times[n].t) return 1;
  let i = 0; while (i < n && times[i + 1].t <= t) i++;
  const f = i + (t - times[i].t) / (times[i + 1].t - times[i].t);
  return f / n;
}
const posCSS = f => `calc(${THUMB / 2}px + ${f} * (100% - ${THUMB}px))`;
function paintSlider() {
  const mx = +slider.max || 1;
  slider.style.setProperty("--p", posCSS(+slider.value / mx));
}
function buildSlider() {
  if (LAYERS[st.layer].tiles) {
    slider.max = Math.max(0, tileFrames.length - 1); slider.value = slider.max;
    $("daymarks").innerHTML = ""; paintSlider(); return;
  }
  const times = modelTimes(dm());
  slider.max = times.length - 1;
  const idx = nearestIdx(times, st.time ?? Date.now());
  slider.value = idx; st.time = times[idx].t;
  paintSlider();
  const marks = $("daymarks"); marks.innerHTML = "";
  const t0 = times[0].t, t1 = times[times.length - 1].t;
  if (Date.now() > t0 && Date.now() < t1) {
    const nm = document.createElement("i"); nm.className = "nowmark"; nm.title = "지금";
    nm.style.left = posCSS(sliderPos(times, Date.now())); marks.appendChild(nm);
  }
  const days = (t1 - t0) / 86400e3;
  const every = days > 8 && innerWidth < 600 ? 2 : 1;   // 기간이 길고 화면이 좁으면 하루씩 건너뛰어 표시
  // 한국시간 자정마다 눈금
  const k0 = kst(t0);
  let mid = Date.UTC(k0.getUTCFullYear(), k0.getUTCMonth(), k0.getUTCDate()) - 9 * 3600e3;
  if (mid < t0) mid += 86400e3;
  let nDay = 0;
  for (; mid <= t1; mid += 86400e3) {
    if (nDay++ % every) continue;
    const d = kst(mid);
    const s = document.createElement("span");
    s.style.left = posCSS(sliderPos(times, mid));
    s.textContent = every > 1 ? `${d.getUTCDate()}일` : `${d.getUTCDate()}일(${DAYS[d.getUTCDay()]})`;
    marks.appendChild(s);
  }
}

let loadSeq = 0;
async function loadCurrent() {
  paintSlider();
  if (LAYERS[st.layer].tiles) { showTiles(+slider.value); return; }
  const seq = ++loadSeq;
  const model = dm();
  const times = modelTimes(model), it = times[Math.min(+slider.value, times.length - 1)];
  st.time = it.t;
  setTimeLabel();
  const m = st.meta.models[model];
  let kinds = m.kind === "ocean" ? ["ocean"].concat(LAYERS[st.layer].src === "tide" && m.tide ? ["tide"] : [])
    : ["wind", "met"].concat(m.wave ? ["wave"] : []);
  if (m.kind !== "ocean") {
    const src = LAYERS[st.layer].src;
    if (src && !kinds.includes(src)) kinds.push(src);
    if (m.atm && !kinds.includes("atm") && (st.isobars || st.layer === "feel")) kinds.push("atm");
  }
  const slow = setTimeout(() => { if (seq === loadSeq) msg("불러오는 중…"); }, 400);
  try {
    const res = await Promise.all(kinds.map(k => getField(model, k, it.step)));
    if (seq !== loadSeq) return;
    st.cur = {}; kinds.forEach((k, i) => st.cur[k] = res[i]);
    if (st.layer === "accum") {           // 누적 강수: '지금'부터 고른 시각까지
      const all = modelTimes(model, true), bi = nearestIdx(all, Date.now());
      const b = all[bi].t <= it.t ? all[bi] : all[0];
      st.cur.accBase = b.step === it.step ? res[kinds.indexOf("acc")] : await getField(model, "acc", b.step).catch(() => null);
      if (seq !== loadSeq) return;
    }
    msg(null);
  } catch (e) {
    if (seq === loadSeq) msg("데이터를 불러오지 못했어요", 2500);
    console.error(e);
  } finally { clearTimeout(slow); }
  if (seq !== loadSeq) return;
  drawField(); buildFlow();
  // 다음 시간 미리 받기
  for (const j of [1, 2]) {
    const nx = times[+slider.value + j];
    if (nx) kinds.forEach(k => getField(model, k, nx.step).catch(() => {}));
  }
}

function setModel(id) {
  if (!st.meta.models[id]) return;
  setTimeout(writeHash, 0);
  st.model = id; store.set("model", id);
  refreshChips(); buildSlider(); drawLegend(); loadCurrent(); updatePopup(); buildDetail();
}
function setLayer(id) {
  if (LAYERS[id].ocean && !st.meta.models.hycom) return;
  if (LAYERS[id].tideLayer && !st.meta.models.hycom.tide) { msg("조류 자료를 준비 중이에요 (다음 업데이트 뒤 표시)", 3000); return; }
  setTimeout(writeHash, 0);
  const before = dm();
  st.layer = id; store.set("layer", id);
  if (id === "sst" && st.playing) $("play").click();
  showSST(id === "sst");
  refreshChips(); drawLegend();
  const src = LAYERS[id].src;
  document.body.classList.toggle("tile-mode", !!LAYERS[id].tiles);
  if (LAYERS[id].tiles) {
    clearTiles(); tileKind = LAYERS[id].tiles; stopParticles(); drawField();
    loadFrames(tileKind).then(fr => { if (st.layer !== id) return; tileFrames = fr; buildSlider(); showTiles(+slider.value); })
      .catch(() => msg("레이더·위성 자료를 불러오지 못했어요", 2500));
    return;
  }
  if (tileKind) { clearTiles(); buildSlider(); loadCurrent(); startParticles(); return; }
  if (dm() !== before) { buildSlider(); loadCurrent(); }   // 기상 모델 ↔ 해양·GFS 자료 전환
  else if (src && st.cur && !st.cur[src] && !LAYERS[id].obs) loadCurrent();   // 아직 안 받은 자료면 받기
  else { drawField(); buildFlow(); setTimeLabel(); }
}
function setTimeLabel() {
  if (LAYERS[st.layer].tiles) {
    const f = tileFrames[+slider.value];
    $("timelabel").textContent = !f ? "불러오는 중…" : f.t ? `레이더 · ${fmtKst(new Date(f.t).toISOString())}` : "위성 적외 영상 · 최신 (약 2~3시간 지연)";
    return;
  }
  if (st.layer === "sst") {
    $("timelabel").textContent = sstData ? `실시간 관측 · ${fmtKst(sstData.generated)} 기준` : "실시간 관측 불러오는 중…";
  } else if (st.time != null) {
    const m = st.meta.models[dm()], step = Math.round((st.time - Date.parse(m.runTime)) / 3600e3);
    $("timelabel").textContent = fmtTime(st.time) + (bracket(dm(), step) ? " · 보간" : "");
  }
}

// ───────── 수온 (국립수산과학원 RISA 실시간 관측) ─────────
let sstData = null, sstLayer = null, sstLoaded = 0, sstField = null;
async function loadSstField() {
  const m = st.meta.models.hycom; if (!m) return;
  const times = modelTimes("hycom"), it = times[nearestIdx(times, Date.now())];
  try { sstField = await getField("hycom", "ocean", it.step); } catch (e) { sstField = null; }
  if (st.layer === "sst") drawField();
}
const fmtKst = iso => {
  const d = new Date(iso); if (isNaN(d)) return "-";
  return fmtTime(d.getTime()).replace(/시$/, "시 " + String(new Date(d.getTime() + 9 * 3600e3).getUTCMinutes()).padStart(2, "0") + "분");
};
function sstColor(v) {
  const Ly = LAYERS.sst, lut = lutFor("sst");
  const k = Math.max(0, Math.min(511, Math.round((v - Ly.lo) / (Ly.hi - Ly.lo) * 511))) * 4;
  return `rgb(${lut[k]},${lut[k + 1]},${lut[k + 2]})`;
}
async function showSST(on) {
  document.body.classList.toggle("obs-mode", on);
  if (!on) { if (sstLayer) map.removeLayer(sstLayer); return; }
  if (!sstField) loadSstField();
  if (!sstData || Date.now() - sstLoaded > 10 * 60e3) {
    try {
      const r = await fetch("data/risa.json?t=" + Math.floor(Date.now() / 300e3), { cache: "no-store" });
      sstData = await r.json(); sstLoaded = Date.now();
      if (sstLayer) { map.removeLayer(sstLayer); sstLayer = null; }
    } catch (e) { msg("수온 관측 자료를 불러오지 못했어요", 2500); return; }
  }
  if (st.layer !== "sst") return;
  if (!sstLayer) sstLayer = buildSSTLayer(sstData);
  sstLayer.addTo(map); setTimeLabel(); sstZoomClass();
}
function buildSSTLayer(data) {
  const g = L.layerGroup();
  const list = [...data.stations].sort((a, b) => (a.stale - b.stale) || (a.org === "국립수산과학원") - (b.org === "국립수산과학원"));
  for (const o of list.reverse()) {
    const v = o.s;
    const nifs = o.org === "국립수산과학원", kma = o.org === "기상청";
    const html = `<div class="sst-m ${o.stale ? "stale" : ""} ${nifs ? "nifs" : ""} ${kma ? "kma" : ""}"
      style="${o.stale ? "" : "background:" + sstColor(v)}">${o.stale ? "–" : v.toFixed(1)}</div>`;
    const mk = L.marker([o.lat, o.lon], {
      icon: L.divIcon({ className: "sst-icon", html, iconSize: [36, 18], iconAnchor: [18, 9] }),
      bubblingMouseEvents: false, riseOnHover: true, zIndexOffset: o.stale ? -500 : (nifs ? 200 : 0),
    });
    mk.bindPopup(() => sstPopup(o), { maxWidth: 280 });
    g.addLayer(mk);
  }
  return g;
}
function sstPopup(o) {
  const f = v => (v == null ? "-" : v.toFixed(1) + "°");
  const layers = o.m != null || o.d != null
    ? `<tr><th>표층</th><th>중층</th><th>저층</th></tr><tr class="cur"><td>${f(o.s)}</td><td>${f(o.m)}</td><td>${f(o.d)}</td></tr>`
    : `<tr><th>표층 수온</th></tr><tr class="cur"><td>${f(o.s)}</td></tr>`;
  return `<div class="pop"><h4>${o.name} <span class="sub">(${o.sea})</span></h4>
    <div class="sub">${o.org} · ${o.time ? fmtKst(o.time) : "-"}</div>
    ${o.stale ? '<p class="sub" style="color:#f4a13d">점검 중이거나 하루 넘게 갱신이 없어요</p>' : `<table>${layers}</table>`}
    ${o.org === "기상청" ? '<div class="sub">기상청 부이는 얕은 수심(0.5~1m)에서 관측해 수산과학원 수온과 차이가 있을 수 있어요.</div>' : ""}
    <div class="sub">자료: 국립수산과학원 RISA</div></div>`;
}
function sstZoomClass() {
  const z = map.getZoom(), c = map.getContainer();
  c.classList.toggle("sst-dots", z < 7.5);
}
map.on("zoomend", sstZoomClass);

slider.addEventListener("input", () => { loadCurrent(); updatePopup(); writeHash(); });

$("play").onclick = async () => {
  st.playing = !st.playing;
  $("play").textContent = st.playing ? "❚❚" : "▶";
  while (st.playing) {
    const max = +slider.max;
    slider.value = +slider.value >= max ? 0 : +slider.value + 1;
    await loadCurrent(); updatePopup();
    await new Promise(r => setTimeout(r, 700));
  }
};

// ───────── 지점 클릭 팝업 ─────────
let popLL = null;
function dirName(deg) { return DIRS[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16]; }
function arrow(fromDeg) { return `<span class="arrow" style="transform:rotate(${fromDeg + 180}deg)">↑</span>`; }
const fx = (v, d = 1) => (v === v && v != null ? v.toFixed(d) : "-");
const ok = v => v === v && v != null;

// ───────── 지점 값 읽기 (원본 PNG에서 한 점만) ─────────
const rawCache = new Map();
function rawImage(model, kind, step) {
  const url = fieldURL(model, kind, step);
  if (!rawCache.has(url)) {
    rawCache.set(url, loadImageData(url).catch(() => null));
    if (rawCache.size > 400) rawCache.delete(rawCache.keys().next().value);
  }
  return rawCache.get(url);
}
function pixelAt(img, lat, lon) {
  if (!img) return null;
  const g = st.meta.grid;
  const x0 = Math.round((lon - g.lon0) / g.res), y0 = Math.round((g.lat1 - lat) / g.res);
  for (let r = 0; r <= 2; r++) {                 // 해안 근처면 가장 가까운 바다 칸을 찾음 (최대 약 20km)
    let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = x0 + dx, y = y0 + dy;
      if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
      const i = (y * img.width + x) * 4;
      if (img.data[i + 3] < 128) continue;
      const dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; }
    }
    if (best != null) return img.data.subarray(best, best + 4);
  }
  return null;
}
const rng = (px, c, [lo, hi]) => lo + px[c] / 255 * (hi - lo);
async function pointValues(model, step, lat, lon, light = false) {
  const br = bracket(model, step);
  if (br) {
    const [pa, pb] = await Promise.all([pointValues(model, br.a, lat, lon, light), pointValues(model, br.b, lat, lon, light)]);
    return blendPoint(pa, pb, br.w);
  }
  const m = st.meta.models[model], R = st.meta.ranges, o = {};
  const kinds = ["wind", "met"].concat(m.wave ? ["wave"] : []);
  if (!light) {
    if (m.atm) kinds.push("atm");
    if (m.swell) kinds.push("swell", "swell2", "swell3", "wwave");
  }
  const imgs = await Promise.all(kinds.map(k => rawImage(model, k, step)));
  kinds.forEach((k, i) => {
    const px = pixelAt(imgs[i], lat, lon); if (!px) return;
    if (k === "wind") {
      const u = rng(px, 0, R.uv), v = rng(px, 1, R.uv);
      o.ws = Math.hypot(u, v); o.wd = (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360; o.gust = rng(px, 2, R.gust);
    } else if (k === "met") {
      o.t = rng(px, 0, R.t); const s = px[1] / 255; o.pr = s * s * R.pr_max;
      if (m.cloud) o.cc = px[2] / 255 * 100;
    } else if (k === "wave") {
      o.h = rng(px, 0, R.swh); o.dir = rng(px, 1, R.dir); o.per = rng(px, 2, R.per);
    } else if (k === "atm") {
      o.msl = rng(px, 0, R.msl); o.td = rng(px, 1, R.td); const s = px[2] / 255; o.cape = s * s * R.cape_max;
    } else if (k === "wwave") {
      o.wwh = rng(px, 0, R.swh); o.wwd = rng(px, 1, R.dir); o.wwp = rng(px, 2, R.per);
    } else {
      const n = k === "swell" ? 1 : (k === "swell2" ? 2 : 3);
      o["s" + n + "h"] = rng(px, 0, R.swh); o["s" + n + "d"] = rng(px, 1, R.dir); o["s" + n + "p"] = rng(px, 2, R.per);
    }
  });
  return o;
}
// GFS-Wave 너울(1·2)은 가장 가까운 시각의 값을 가져옴
async function swellAt(t, lat, lon) {
  const g = st.meta.models.gfs; if (!g || !g.swell) return null;
  const times = modelTimes("gfs", true), i = nearestIdx(times, t);
  if (Math.abs(times[i].t - t) > 1.6 * 3600e3) return null;
  const v = await pointValues("gfs", times[i].step, lat, lon);
  return v;
}
async function oceanAt(t, lat, lon) {
  if (!st.meta.models.hycom) return null;
  const times = modelTimes("hycom", true), i = nearestIdx(times, t);
  if (Math.abs(times[i].t - t) > 2 * 3600e3) return null;
  const px = pixelAt(await rawImage("hycom", "ocean", times[i].step), lat, lon);
  if (!px) return null;
  const R = st.meta.ranges, u = rng(px, 0, R.cur), v = rng(px, 1, R.cur);
  const o = { sp: Math.hypot(u, v), to: (Math.atan2(u, v) * 180 / Math.PI + 360) % 360, sst: rng(px, 2, R.sst) };
  if (st.meta.models.hycom.tide) {
    const tp = pixelAt(await rawImage("hycom", "tide", times[i].step), lat, lon);
    if (tp) { const a = rng(tp, 0, R.cur), b = rng(tp, 1, R.cur); o.tsp = Math.hypot(a, b); o.tto = (Math.atan2(a, b) * 180 / Math.PI + 360) % 360; o.total = tp[2] / 255 * R.cur[1]; }
  }
  return o;
}

// ───────── 지점 나침반 (바람·너울 방향) ─────────
let compass = null;
function tagSVG(fromDeg, name, value, color, push = 0) {
  const rot = fromDeg - 90;                     // 원점에서 '오는 쪽'으로 뻗은 꼬리표
  const flip = (fromDeg % 360) > 180;           // 왼쪽 반원은 글자가 뒤집히지 않게
  const nameW = name.length * 6.6 + 10, valW = value.length * 6.4 + 12, x0 = 22 + push, w = nameW + valW;
  // 180° 뒤집을 때는 글자 위치를 미리 바꿔 두면 회전 후 제자리에 옴
  const vx = flip ? x0 + w - valW / 2 : x0 + valW / 2, nx = flip ? x0 + nameW / 2 : x0 + valW + nameW / 2;
  const inner = `<text x="${vx}" y="0" class="tv">${value}</text><text x="${nx}" y="0" class="tn">${name}</text>`;
  const txt = flip ? `<g transform="rotate(180 ${x0 + w / 2} 0)">${inner}</g>` : inner;
  return `<g transform="rotate(${rot})">
    <path d="M${10 + push} 0 L${x0} -8 L${x0} 8 Z" fill="${color}"/>
    <rect x="${x0}" y="-8" width="${valW}" height="16" fill="${color}"/>
    <rect x="${x0 + valW}" y="-8" width="${nameW}" height="16" rx="3" fill="#2a2f36"/>
    ${txt}</g>`;
}
async function updateCompass() {
  if (!popLL) return;
  const { lat, lng } = popLL, t = st.time;
  const tags = [], used = [];
  // 방향이 비슷한 꼬리표는 겹치지 않게 바깥으로 밀어냄
  const tag = (deg, name, value, color) => {
    let push = 0;
    for (const u of used) { const dd = Math.abs(((deg - u.deg + 540) % 360) - 180); if (dd < 24) push = Math.max(push, u.push + u.len + 8); }
    const len = name.length * 6.6 + 10 + value.length * 6.4 + 12 + 12;
    used.push({ deg, push, len });
    return tagSVG(deg, name, value, color, push);
  };
  const wtimes = modelTimes(st.model, true), wi = nearestIdx(wtimes, t);
  const w = await pointValues(st.model, wtimes[wi].step, lat, lng);
  if (ok(w.ws)) tags.push(tag(w.wd, "WIND", `${Math.round(wsConv(w.ws))}${wsUnit()}`, "#7fdcf0"));
  const sw = await swellAt(t, lat, lng);
  if (sw && ok(sw.s1h)) tags.push(tag(sw.s1d, "SWELL", `${sw.s1h.toFixed(1)}m, ${sw.s1p.toFixed(0)}s`, "#f5a35a"));
  if (sw && ok(sw.s2h)) tags.push(tag(sw.s2d, "SWELL 2", `${sw.s2h.toFixed(1)}m, ${sw.s2p.toFixed(0)}s`, "#5fe08a"));
  if ((!sw || !ok(sw.s1h)) && ok(w.h)) tags.push(tag(w.dir, "WAVES", `${w.h.toFixed(1)}m, ${fx(w.per, 0)}s`, "#f5a35a"));
  const html = `<svg class="compass" viewBox="-200 -200 400 400" width="400" height="400">
    <circle r="92" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="1.2"/>
    ${tags.join("")}
    <circle r="7" fill="none" stroke="#fff" stroke-width="2.5"/><circle r="2.5" fill="#fff"/></svg>`;
  if (!compass) {
    compass = L.marker(popLL, { interactive: false, keyboard: false, zIndexOffset: 1000,
      icon: L.divIcon({ className: "compass-icon", html, iconSize: [400, 400], iconAnchor: [200, 200] }) }).addTo(map);
  } else {
    compass.setLatLng(popLL);
    compass.getElement() && (compass.getElement().innerHTML = html);
  }
}

// ───────── 지점 예보표 (시간대별) ─────────
const ROWLUT = {
  temp: v => colorOf("temp", v), wind: v => colorOf("wind", v), wave: v => colorOf("wave", v),
  per: v => colorOf("per", v), energy: v => colorOf("energy", v),
};
function colorOf(name, v) {
  if (!ok(v)) return "transparent";
  const Ly = LAYERS[name], lut = lutFor(name);
  const k = Math.max(0, Math.min(511, Math.round((tf(Ly, v) - tf(Ly, Ly.lo)) / (tf(Ly, Ly.hi) - tf(Ly, Ly.lo)) * 511))) * 4;
  return `rgba(${lut[k]},${lut[k + 1]},${lut[k + 2]},0.62)`;
}
function wxIcon(v, t) {
  const h = kst(t).getUTCHours(), day = h >= 7 && h <= 17;
  if (ok(v.pr) && v.pr >= 0.1) {
    if (ok(v.t) && v.t < 1) return "🌨";
    return v.pr >= 2 ? "🌧" : (day ? "🌦" : "🌧");
  }
  if (!ok(v.cc)) return "";
  if (v.cc < 25) return day ? "☀️" : "🌙";
  if (v.cc < 70) return day ? "⛅" : "☁️";
  return "☁️";
}
let detailSeq = 0, detailCols = [];
function openDetail(ll) {
  popLL = ll; setTimeout(writeHash, 0);
  document.body.classList.add("detail-open");
  $("detail").hidden = false;
  if (compass) { map.removeLayer(compass); compass = null; }
  updateCompass(); buildDetail(); paintFavBtn();
  // 누른 지점이 예보표·시간 막대에 가리지 않게 지도를 옮김
  requestAnimationFrame(() => {
    const dh = $("detail").offsetHeight, bh = $("bottom").offsetHeight;
    const top = 70, bottom = innerHeight - dh - bh, target = (top + bottom) / 2;
    const p = map.latLngToContainerPoint(ll);
    if (p.y < top + 120 || p.y > bottom - 120) map.panBy([0, p.y - target], { animate: true });
  });
}
function closeDetail() {
  popLL = null; detailSeq++; setTimeout(writeHash, 0);
  document.body.classList.remove("detail-open");
  $("detail").hidden = true;
  if (compass) { map.removeLayer(compass); compass = null; }
}
// 해 뜨고 지는 시각 (NOAA 근사식)
function sunTimes(dayUtcMs, lat, lon) {
  const rad = Math.PI / 180, d = new Date(dayUtcMs);
  const N = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400e3);
  const calc = (zen, rising) => {
    const lngHour = lon / 15, t = N + ((rising ? 6 : 18) - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    let L_ = M + 1.916 * Math.sin(M * rad) + 0.020 * Math.sin(2 * M * rad) + 282.634; L_ = (L_ + 360) % 360;
    let RA = Math.atan(0.91764 * Math.tan(L_ * rad)) / rad; RA = (RA + 360) % 360;
    RA = (RA + (Math.floor(L_ / 90) * 90 - Math.floor(RA / 90) * 90)) / 15;
    const sinDec = 0.39782 * Math.sin(L_ * rad), cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(zen * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
    if (cosH > 1 || cosH < -1) return NaN;
    let H = rising ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad; H /= 15;
    const T = H + RA - 0.06571 * t - 6.622, UT = ((T - lngHour) % 24 + 24) % 24;
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + UT * 3600e3;
  };
  return { rise: calc(90.833, true), set: calc(90.833, false), dusk: calc(96, false) };
}
const hm = t => { if (!(t === t)) return "-"; const d = kst(t); return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
function dms(v, pos, neg) {
  const tot = Math.round(Math.abs(v) * 3600), d = Math.floor(tot / 3600), m = Math.floor(tot % 3600 / 60), s_ = tot % 60;
  return `${v >= 0 ? pos : neg}${d}°${m}'${s_}"`;
}
st.dtab = "wave";
const DTABS = [["basic", "기본"], ["wave", "파도"], ["compare", "모델 비교"], ["meteo", "미티어그램"]];

async function buildDetail() {
  if (!popLL) return;
  const seq = ++detailSeq, { lat, lng } = popLL;
  const model = st.model, m = st.meta.models[model];
  const all = modelTimes(model);
  const startIdx = Math.max(0, all.findIndex(x => x.t >= Date.now() - 3 * 3600e3));
  const cols = all.slice(startIdx, startIdx + (st.hourly ? 96 : 64));
  detailCols = cols;
  const tab = st.dtab;
  $("dtabs").innerHTML = DTABS.map(([k, n]) => `<button class="${k === tab ? "on" : ""}" data-tab="${k}">${n}</button>`).join("");
  $("dtitle").innerHTML = `${dms(lat, "N", "S")} ${dms(lng, "E", "W")} <span>· ${MODEL_INFO[model].name}</span>`;
  // 일출·일몰 (선택한 시각의 날짜, 한국시간)
  const kd = kst(st.time), dayUtc = Date.UTC(kd.getUTCFullYear(), kd.getUTCMonth(), kd.getUTCDate()) - 9 * 3600e3 + 12 * 3600e3;
  const sun = sunTimes(dayUtc, lat, lng);
  $("dsun").innerHTML = `일출 <b>${hm(sun.rise)}</b> · 일몰 <b>${hm(sun.set)}</b> · 황혼 <b>${hm(sun.dusk)}</b>`;
  // 요일 머리줄
  const dayKey = t => { const d = kst(t); return `${["일","월","화","수","목","금","토"][d.getUTCDay()]}요일 ${d.getUTCDate()}`; };
  const groups = [];
  cols.forEach((c, i) => { const k = dayKey(c.t); if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, n: 0, i0: i }); groups[groups.length - 1].n++; });
  const days = groups.map((g, gi) => `<th colspan="${g.n}" class="day" data-g="${gi}">${g.k}</th>`).join("");
  const timeRow = cols.map((c, i) => `<td class="hr" data-i="${i}">${kst(c.t).getUTCHours()}</td>`).join("");
  const empty = cols.map(() => `<td class="ld">·</td>`).join("");
  const R_ = (cls, lab) => `<tr class="${cls}"><th class="lab">${lab}</th>${empty}</tr>`;
  const swellSrc = m.swell ? "" : " <small>GFS</small>", waveSrc = m.wave ? "" : " <small>GFS</small>";
  let rowsHtml = "";
  if (tab === "basic") {
    rowsHtml = R_("r-wx", "날씨") + R_("r-t", "기온 <small>°C</small>") + R_("r-feel", "체감 온도 <small>°C</small>") +
      R_("r-pr", "비 <small>mm</small>") + R_("r-w", `바람 <small>${wsUnit()}</small><br><small>돌풍</small>`) +
      R_("r-cc", "구름 <small>%</small>") + R_("r-rh", "습도 <small>%</small>") + R_("r-msl", "기압 <small>hPa</small>");
  } else if (tab === "wave") {
    rowsHtml = R_("r-wx", "날씨") + R_("r-t", "기온 <small>°C</small>") + R_("r-w", `바람 <small>${wsUnit()}</small><br><small>돌풍</small>`) +
      R_("r-wave", `파도${waveSrc} <small>m</small>`) + R_("r-wavep", "파도 주기 <small>s</small>") +
      R_("r-s1", `너울 1${swellSrc} <small>m</small>`) + R_("r-s1p", "너울 주기 <small>s</small>") +
      R_("r-s2", "너울 2 <small>m</small>") + R_("r-s3", "너울 3 <small>m</small>") + R_("r-ww", "풍랑 <small>m</small>") +
      R_("r-e", "파도 에너지 <small>kW/m</small>") +
      (st.meta.models.hycom ? R_("r-tide", "조류 <small>m/s</small>") + R_("r-cur", "해류 <small>m/s</small>") : "");
  } else if (tab === "compare") {
    for (const id of MODEL_ORDER) if (st.meta.models[id]) rowsHtml += R_(`r-cw-${id}`, `${MODEL_INFO[id].name} <small>바람</small>`);
    for (const id of MODEL_ORDER) if (st.meta.models[id]) rowsHtml += R_(`r-ct-${id}`, `${MODEL_INFO[id].name} <small>기온</small>`);
    for (const id of MODEL_ORDER) if (st.meta.models[id] && st.meta.models[id].wave) rowsHtml += R_(`r-ch-${id}`, `${MODEL_INFO[id].name} <small>파고</small>`);
  }
  const predRow = tab === "compare" ? `<tr class="r-pred"><th class="lab">예측 가능성</th>${groups.map((g, gi) => `<th colspan="${g.n}" class="pred" data-g="${gi}">…</th>`).join("")}</tr>` : "";
  $("dtable").innerHTML = `<table>
    <tr><th class="lab"></th>${days}</tr>${predRow}
    <tr class="r-time"><th class="lab">시간</th>${timeRow}</tr>
    ${tab === "meteo" ? `<tr><th class="lab">기온·비<br>기압<br><br>바람<br><small>돌풍</small></th><td colspan="${cols.length}" class="meteo-cell"><canvas id="meteo"></canvas></td></tr>` : rowsHtml}
  </table>`;
  const oc = await oceanAt(st.time, lat, lng);
  if (seq !== detailSeq) return;
  $("docean").innerHTML = oc ? (ok(oc.tsp) ? `조류 <b>${fx(oc.tsp, 2)} m/s</b> ${arrow((oc.tto + 180) % 360)} ${dirName(oc.tto)}쪽으로 · ` : "") +
    `해류 <b>${fx(oc.sp, 2)} m/s</b> ${arrow((oc.to + 180) % 360)} ${dirName(oc.to)}쪽으로 · 표층 수온 <b>${fx(oc.sst)}°</b>` : "";
  highlightDetail();
  const tbl = $("dtable").querySelector("table");
  const cell = (rowCls, i) => { const tr = tbl.querySelector(`tr.${rowCls}`); return tr ? tr.children[i + 1] : null; };
  const set = (r, i, html, bg) => { const el = cell(r, i); if (!el) return; el.className = ""; el.innerHTML = html; el.style.background = bg || ""; };
  const vals = new Array(cols.length);
  let next = 0;
  const worker = async () => {
    while (next < cols.length) {
      const i = next++, c = cols[i];
      if (tab === "compare") {
        const per = {};
        for (const id of MODEL_ORDER) {
          const mm = st.meta.models[id]; if (!mm) continue;
          const ts = modelTimes(id, true), j = nearestIdx(ts, c.t);
          if (Math.abs(ts[j].t - c.t) > 1.6 * 3600e3) continue;
          per[id] = await pointValues(id, ts[j].step, lat, lng, true);
        }
        if (seq !== detailSeq) return;
        vals[i] = per;
        for (const id of MODEL_ORDER) {
          const v = per[id] || {};
          set(`r-cw-${id}`, i, ok(v.ws) ? `${arrow(v.wd)}<b>${Math.round(wsConv(v.ws))}</b>` : "-", ROWLUT.wind(v.ws));
          set(`r-ct-${id}`, i, ok(v.t) ? `${Math.round(v.t)}°` : "-", ROWLUT.temp(v.t));
          set(`r-ch-${id}`, i, ok(v.h) ? `${arrow(v.dir)}${v.h.toFixed(1)}` : "-", ROWLUT.wave(v.h));
        }
        continue;
      }
      const v = await pointValues(model, c.step, lat, lng);
      let sw = null;
      if (!m.swell || !m.wave) sw = await swellAt(c.t, lat, lng);
      if (seq !== detailSeq) return;
      vals[i] = v;
      const wv = m.wave ? v : (sw || {}), s_ = m.swell ? v : (sw || {});
      const prev = cols[i - 1], dt = prev ? (c.t - prev.t) / 3600e3 : (st.hourly ? 1 : 3);
      const rh = ok(v.td) && ok(v.t) ? Math.min(100, rhOf(v.t, v.td)) : NaN;
      const feel = feelsLike(v.t, v.ws, rh);
      set("r-wx", i, `<span class="wx">${wxIcon(v, c.t)}</span>`);
      set("r-t", i, ok(v.t) ? `${Math.round(v.t)}°` : "-", ROWLUT.temp(v.t));
      set("r-feel", i, ok(feel) ? `${Math.round(feel)}°` : "-", ROWLUT.temp(feel));
      const prSum = ok(v.pr) ? v.pr * dt : NaN;
      set("r-pr", i, ok(prSum) && prSum >= 0.1 ? prSum.toFixed(1) : "", prSum >= 0.1 ? colorOf("rain", prSum / dt) : "");
      set("r-w", i, ok(v.ws) ? `${arrow(v.wd)}<b>${Math.round(wsConv(v.ws))}</b><br><small>${ok(v.gust) ? Math.round(wsConv(v.gust)) : ""}</small>` : "-", ROWLUT.wind(v.ws));
      set("r-cc", i, ok(v.cc) ? Math.round(v.cc) : "-", colorOf("clouds", v.cc));
      set("r-rh", i, ok(rh) ? Math.round(rh) : "-", colorOf("rh", rh));
      set("r-msl", i, ok(v.msl) ? Math.round(v.msl) : "-", colorOf("pressure", v.msl));
      set("r-wave", i, ok(wv.h) ? `${arrow(wv.dir)}${wv.h.toFixed(1)}` : "-", ROWLUT.wave(wv.h));
      set("r-wavep", i, ok(wv.per) ? wv.per.toFixed(1) : "-", ROWLUT.per(wv.per));
      set("r-s1", i, ok(s_.s1h) ? `${arrow(s_.s1d)}${s_.s1h.toFixed(1)}` : "-", ROWLUT.wave(s_.s1h));
      set("r-s1p", i, ok(s_.s1p) ? s_.s1p.toFixed(1) : "-", ROWLUT.per(s_.s1p));
      set("r-s2", i, ok(s_.s2h) ? `${arrow(s_.s2d)}${s_.s2h.toFixed(1)}` : "-", ROWLUT.wave(s_.s2h));
      set("r-s3", i, ok(s_.s3h) ? `${arrow(s_.s3d)}${s_.s3h.toFixed(1)}` : "-", ROWLUT.wave(s_.s3h));
      set("r-ww", i, ok(s_.wwh) ? `${arrow(s_.wwd)}${s_.wwh.toFixed(1)}` : "-", ROWLUT.wave(s_.wwh));
      const e = ok(wv.h) && ok(wv.per) ? 0.49 * wv.h * wv.h * wv.per : NaN;
      set("r-e", i, ok(e) ? (e < 10 ? e.toFixed(1) : Math.round(e)) : "-", ROWLUT.energy(e));
      if (tab === "wave" && st.meta.models.hycom) {
        const oc = await oceanAt(c.t, lat, lng);
        if (seq !== detailSeq) return;
        const cl = x => colorOf("current", x);
        set("r-tide", i, oc && ok(oc.tsp) ? `${arrow((oc.tto + 180) % 360)}${oc.tsp.toFixed(1)}` : "-", oc && ok(oc.tsp) ? cl(oc.tsp) : "");
        set("r-cur", i, oc && ok(oc.sp) ? `${arrow((oc.to + 180) % 360)}${oc.sp.toFixed(1)}` : "-", oc && ok(oc.sp) ? cl(oc.sp) : "");
      }
      v._feel = feel; v._prSum = prSum; v._h = wv.h;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (seq !== detailSeq) return;
  if (tab === "compare") {
    // 날마다 세 모델의 바람·기온 차이로 예측 가능성 추정
    groups.forEach((g, gi) => {
      let sum = 0, n = 0;
      for (let i = g.i0; i < g.i0 + g.n; i++) {
        const per = vals[i]; if (!per) continue;
        const ws = Object.values(per).map(v => v.ws).filter(ok), ts = Object.values(per).map(v => v.t).filter(ok);
        if (ws.length < 2) continue;
        const sd = a => { const mu = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - mu) ** 2, 0) / a.length); };
        sum += sd(ws) + 0.6 * sd(ts); n++;
      }
      const el = tbl.querySelector(`th.pred[data-g="${gi}"]`);
      if (!el) return;
      if (!n) { el.textContent = "-"; return; }
      const score = Math.max(10, Math.min(100, Math.round((100 - (sum / n) * 14) / 10) * 10));
      el.innerHTML = `<span class="predv" style="background:${score >= 70 ? "#2fae6b" : score >= 50 ? "#d9b13d" : "#d4573c"}">${score}%</span>`;
    });
  }
  if (tab === "meteo") drawMeteogram(cols, vals);
}

// 미티어그램: 기온(선)·체감(점선)·강수(막대)·바람/돌풍·기압
function drawMeteogram(cols, vals) {
  const cv = $("meteo"); if (!cv) return;
  const first = $("dtable").querySelector("td.hr"), colW = first ? first.offsetWidth : 40, W = cols.length * colW, H = 190, r = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = W * r; cv.height = H * r; cv.style.width = W + "px"; cv.style.height = H + "px";
  const c = cv.getContext("2d"); c.scale(r, r);
  const xs = i => i * colW + colW / 2;
  const get = k => vals.map(v => (v ? v[k] : NaN));
  const T = get("t"), F = get("_feel"), P = get("_prSum"), WS = get("ws"), G = get("gust"), MSL = get("msl");
  const fin = a => a.filter(ok);
  const tAll = fin(T.concat(F)); const tMin = Math.floor(Math.min(...tAll) - 1), tMax = Math.ceil(Math.max(...tAll) + 1);
  const yT = v => 10 + (1 - (v - tMin) / Math.max(1, tMax - tMin)) * 70;
  // 날짜 경계
  c.strokeStyle = "rgba(255,255,255,0.12)"; c.lineWidth = 1;
  cols.forEach((col, i) => { if (i && kst(col.t).getUTCDate() !== kst(cols[i - 1].t).getUTCDate()) { c.beginPath(); c.moveTo(i * colW, 0); c.lineTo(i * colW, H); c.stroke(); } });
  // 강수 막대
  const pMax = Math.max(2, ...fin(P));
  P.forEach((v, i) => { if (ok(v) && v >= 0.1) { const h = v / pMax * 50; c.fillStyle = "rgba(79,150,230,0.8)"; c.fillRect(xs(i) - 12, 80 - h, 24, h);
    c.fillStyle = "#9cc8ff"; c.font = "10px sans-serif"; c.textAlign = "center"; c.fillText(v.toFixed(1), xs(i), 78 - h); } });
  // 기온·체감 선
  const line = (arr, color, dash) => { c.beginPath(); c.setLineDash(dash || []); let first = true;
    arr.forEach((v, i) => { if (!ok(v)) return; if (first) { c.moveTo(xs(i), yT(v)); first = false; } else c.lineTo(xs(i), yT(v)); });
    c.strokeStyle = color; c.lineWidth = 2; c.stroke(); c.setLineDash([]); };
  line(F, "rgba(255,170,120,0.7)", [4, 3]); line(T, "#ff6b5b");
  c.fillStyle = "#fff"; c.font = "600 10px sans-serif"; c.textAlign = "center";
  T.forEach((v, i) => { if (ok(v) && i % 2 === 0) c.fillText(`${Math.round(v)}°`, xs(i), yT(v) - 6); });
  // 바람·돌풍 (아래쪽)
  const wMax = Math.max(10, ...fin(G).map(wsConv)), yW = v => 182 - wsConv(v) / wMax * 80;
  c.beginPath(); let st0 = true;
  G.forEach((v, i) => { if (!ok(v)) return; if (st0) { c.moveTo(xs(i), yW(v)); st0 = false; } else c.lineTo(xs(i), yW(v)); });
  c.strokeStyle = "rgba(200,140,255,0.8)"; c.lineWidth = 1.5; c.stroke();
  c.beginPath(); st0 = true;
  WS.forEach((v, i) => { if (!ok(v)) return; if (st0) { c.moveTo(xs(i), yW(v)); st0 = false; } else c.lineTo(xs(i), yW(v)); });
  c.lineTo(xs(WS.length - 1), 182); c.lineTo(xs(0), 182); c.closePath();
  c.fillStyle = "rgba(79,195,247,0.35)"; c.fill();
  c.fillStyle = "#cfefff"; c.font = "10px sans-serif";
  WS.forEach((v, i) => { if (ok(v) && i % 2 === 0) c.fillText(Math.round(wsConv(v)), xs(i), yW(v) - 4); });
  // 기압
  const mAll = fin(MSL);
  if (mAll.length) {
    const mMin = Math.min(...mAll) - 1, mMax = Math.max(...mAll) + 1, yM = v => 95 + (1 - (v - mMin) / (mMax - mMin)) * 40;
    c.beginPath(); st0 = true;
    MSL.forEach((v, i) => { if (!ok(v)) return; if (st0) { c.moveTo(xs(i), yM(v)); st0 = false; } else c.lineTo(xs(i), yM(v)); });
    c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 1; c.stroke();
    c.fillStyle = "rgba(255,255,255,0.7)";
    MSL.forEach((v, i) => { if (ok(v) && i % 4 === 0) c.fillText(Math.round(v), xs(i), yM(v) - 4); });
  }
  c.textAlign = "left"; c.fillStyle = "rgba(255,255,255,0.55)"; c.font = "10px sans-serif";
  c.fillText(`— 기온  ┄ 체감  ▮ 비(mm)  — 기압(hPa)  ▒ 바람/돌풍(${wsUnit()})`, 4, 10);
}
function highlightDetail() {
  if (!popLL || !detailCols.length) return;
  const i = nearestIdx(detailCols, st.time), hit = Math.abs(detailCols[i].t - st.time) < 1.6 * 3600e3;
  $("dtable").querySelectorAll("td.now,th.now").forEach(e => e.classList.remove("now"));
  if (!hit) return;
  $("dtable").querySelectorAll("tr").forEach((tr, r) => {
    if (r === 0) return;
    const el = tr.children[i + 1]; if (el) el.classList.add("now");
  });
  const hr = $("dtable").querySelector(`td.hr[data-i="${i}"]`);
  if (hr && document.body.classList.contains("detail-open")) {
    const box = $("dtable"), left = hr.offsetLeft - box.clientWidth / 2;
    if (hr.offsetLeft < box.scrollLeft + 90 || hr.offsetLeft > box.scrollLeft + box.clientWidth - 40) box.scrollTo({ left, behavior: "smooth" });
  }
}
function updatePopup() { updateCompass(); highlightDetail(); }
$("dclose").onclick = closeDetail;
$("dtabs").addEventListener("click", e => {
  const b = e.target.closest("button[data-tab]"); if (!b) return;
  st.dtab = b.dataset.tab; store.set("dtab", st.dtab); buildDetail();
});
$("dtable").addEventListener("click", e => {
  const tdEl = e.target.closest("td"); if (!tdEl || tdEl.classList.contains("meteo-cell")) return;
  const idx = [...tdEl.parentNode.children].indexOf(tdEl) - 1, c = detailCols[idx];
  if (!c) return;
  const times = modelTimes(dm()), j = nearestIdx(times, c.t);
  slider.value = j; loadCurrent(); updatePopup();
});

map.on("click", e => {
  if (measuring) { mPts.push(e.latlng); drawMeasure(); return; }
  openDetail(e.latlng);
});

// ───────── 장소 검색 · 내 위치 · 즐겨찾기 ─────────
const favs = (() => { try { return JSON.parse(localStorage.getItem("baram.favs") || "[]"); } catch (e) { return []; } })();
const favLayer = L.layerGroup().addTo(map);
function saveFavs() { try { localStorage.setItem("baram.favs", JSON.stringify(favs)); } catch (e) {} drawFavs(); }
function drawFavs() {
  favLayer.clearLayers();
  favs.forEach(f => L.marker([f.lat, f.lon], { icon: L.divIcon({ className: "fav-icon", html: `<span>★</span><b>${f.name}</b>`, iconSize: [12, 12], iconAnchor: [6, 6] }), bubblingMouseEvents: false })
    .on("click", () => openDetail(L.latLng(f.lat, f.lon))).addTo(favLayer));
  renderSearchList([]);
}
function isFav(ll) { return favs.findIndex(f => Math.abs(f.lat - ll.lat) < 0.002 && Math.abs(f.lon - ll.lng) < 0.002); }
function paintFavBtn() { const b = $("dfav"); if (!b || !popLL) return; const on = isFav(popLL) >= 0; b.textContent = on ? "★" : "☆"; b.classList.toggle("on", on); }
$("dfav").onclick = async () => {
  if (!popLL) return;
  const i = isFav(popLL);
  if (i >= 0) favs.splice(i, 1);
  else {
    let name = `${popLL.lat.toFixed(3)}, ${popLL.lng.toFixed(3)}`;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${popLL.lat}&lon=${popLL.lng}&format=jsonv2&zoom=14&accept-language=ko`);
      const d = await r.json(); if (d && d.name) name = d.name; else if (d && d.address) name = d.address.village || d.address.town || d.address.city || d.address.county || name;
    } catch (e) {}
    favs.push({ name: name + (Math.abs(popLL.lat) ? "" : ""), lat: +popLL.lat.toFixed(4), lon: +popLL.lng.toFixed(4) });
  }
  saveFavs(); paintFavBtn();
};
function renderSearchList(items) {
  const box = $("sresults"); if (!box) return;
  let html = items.map((r, i) => `<button class="sr" data-i="${i}"><b>${r.name || r.display_name.split(",")[0]}</b><span>${r.display_name}</span></button>`).join("");
  if (!items.length && favs.length) html = `<div class="sgroup">즐겨찾기</div>` + favs.map((f, i) => `<button class="sr fav" data-f="${i}"><b>★ ${f.name}</b><span>${f.lat.toFixed(3)}, ${f.lon.toFixed(3)}</span></button>`).join("");
  box.innerHTML = html;
  box.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { const r = items[+b.dataset.i]; goTo(+r.lat, +r.lon); });
  box.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { const f = favs[+b.dataset.f]; goTo(f.lat, f.lon); });
}
function goTo(lat, lon) {
  $("search").hidden = true;
  map.flyTo([lat, lon], Math.max(map.getZoom(), 10), { duration: 0.8 });
  map.once("moveend", () => openDetail(L.latLng(lat, lon)));
}
$("searchbtn").onclick = () => { const s_ = $("search"); s_.hidden = !s_.hidden; if (!s_.hidden) { renderSearchList([]); $("sinput").focus(); } };
$("sclose").onclick = () => { $("search").hidden = true; };
$("sform").onsubmit = async e => {
  e.preventDefault();
  const q = $("sinput").value.trim(); if (!q) return;
  $("sresults").innerHTML = `<div class="sgroup">찾는 중…</div>`;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=8&accept-language=ko&countrycodes=kr,kp,jp,cn`);
    const d = await r.json();
    if (!d.length) { $("sresults").innerHTML = `<div class="sgroup">결과가 없어요</div>`; return; }
    // 가게·건물보다 지명·항구·섬·해변 같은 장소를 먼저
    const good = /ferry_terminal|harbour|port|marina|beach|island|islet|bay|cape|peninsula|lighthouse|pier|breakwater|city|town|village|hamlet|suburb|peak/;
    const bad = /restaurant|cafe|bar|pub|fast_food|shop|hotel|motel|guest_house|bank|clinic|pharmacy|parking/;
    const w = r => ({ place: 3, natural: 3, harbour: 3, waterway: 2, boundary: 2, leisure: 2, man_made: 2, tourism: 1, highway: 0 }[r.category || r.class] ?? -1)
      + (good.test(r.type) ? 4 : 0) - (bad.test(r.type) ? 4 : 0) + (+r.importance || 0);
    d.sort((x, y) => w(y) - w(x));
    renderSearchList(d);
  } catch (err) { $("sresults").innerHTML = `<div class="sgroup">검색하지 못했어요</div>`; }
};
let meMarker = null;
$("locbtn").onclick = () => {
  if (!navigator.geolocation) { msg("이 브라우저는 위치를 지원하지 않아요", 2500); return; }
  navigator.geolocation.getCurrentPosition(p => {
    const ll = L.latLng(p.coords.latitude, p.coords.longitude);
    if (meMarker) map.removeLayer(meMarker);
    meMarker = L.circleMarker(ll, { radius: 7, color: "#fff", weight: 2, fillColor: "#4fc3f7", fillOpacity: 1, interactive: false }).addTo(map);
    goTo(ll.lat, ll.lng);
  }, () => msg("위치를 가져오지 못했어요 (권한 확인)", 3000), { enableHighAccuracy: true, timeout: 10000 });
};
drawFavs();

// ───────── 지도 이벤트 ─────────
map.on("movestart zoomstart", () => { stopParticles(); });
map.on("zoomstart", () => { fieldCanvas.style.display = "none"; arrowCanvas.style.display = "none"; });
map.on("moveend zoomend", () => { drawField(); startParticles(); });
window.addEventListener("resize", () => { resizeParticles(); map.invalidateSize(); drawField(); });

// ───────── 마우스 위치 값 (PC) ─────────
const hoverTip = L.DomUtil.create("div", "hovertip", map.getContainer());
let hoverRaf = 0;
map.on("mousemove", e => {
  if (hoverRaf || matchMedia("(pointer: coarse)").matches) return;
  hoverRaf = requestAnimationFrame(() => {
    hoverRaf = 0;
    const Ly = LAYERS[st.layer];
    const f = Ly.obs ? sstField : (st.cur && st.cur[Ly.src]);
    if (!f || Ly.tiles) { hoverTip.style.display = "none"; return; }
    const v = scalarOf(st.layer, f, st.cur || {})(e.latlng.lat, e.latlng.lng);
    if (!(v === v)) { hoverTip.style.display = "none"; return; }
    let txt = isWindLayer(st.layer) ? `${wsConv(v).toFixed(1)} ${wsUnit()}` : `${v.toFixed(Ly.unit === "m" || Ly.unit === "m/s" ? 1 : 0)} ${Ly.unit}`;
    if (st.cur && st.cur.wind && (st.layer === "wind" || st.layer === "gust")) {
      const w = st.cur.wind, u = sampler(w.u, w)(e.latlng.lat, e.latlng.lng), vv = sampler(w.v, w)(e.latlng.lat, e.latlng.lng);
      txt = `${arrow((Math.atan2(-u, -vv) * 180 / Math.PI + 360) % 360)} ` + txt;
    }
    hoverTip.innerHTML = txt;
    hoverTip.style.display = "block";
    hoverTip.style.left = (e.containerPoint.x + 14) + "px"; hoverTip.style.top = (e.containerPoint.y - 10) + "px";
  });
});
map.on("mouseout movestart", () => { hoverTip.style.display = "none"; });

// ───────── 거리 재기 ─────────
let measuring = false, mPts = [], mLayer = L.layerGroup().addTo(map);
function bearing(a, b) {
  const r = Math.PI / 180, y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}
function drawMeasure() {
  mLayer.clearLayers();
  if (!mPts.length) return;
  L.polyline(mPts, { color: "#ffd54a", weight: 2.5, dashArray: "6 5", interactive: false }).addTo(mLayer);
  let total = 0;
  mPts.forEach((p, i) => {
    L.circleMarker(p, { radius: 4, color: "#ffd54a", fillColor: "#ffd54a", fillOpacity: 1, interactive: false }).addTo(mLayer);
    if (i) {
      const d = map.distance(mPts[i - 1], p); total += d;
      const mid = L.latLng((mPts[i - 1].lat + p.lat) / 2, (mPts[i - 1].lng + p.lng) / 2);
      L.marker(mid, { interactive: false, icon: L.divIcon({ className: "m-lab", iconSize: [0, 0],
        html: `<span>${(d / 1000).toFixed(1)}km · ${(d / 1852).toFixed(1)}nm · ${Math.round(bearing(mPts[i - 1], p))}°</span>` }) }).addTo(mLayer);
    }
  });
  $("measurebar").innerHTML = `📏 합계 <b>${(total / 1000).toFixed(1)} km</b> · <b>${(total / 1852).toFixed(1)} 해리</b> · ${mPts.length}점
    <button id="mundo">되돌리기</button><button id="mdone">끝내기</button>`;
  $("mundo").onclick = () => { mPts.pop(); drawMeasure(); };
  $("mdone").onclick = stopMeasure;
}
function startMeasure() {
  measuring = true; mPts = []; mLayer.clearLayers();
  $("measurebar").hidden = false; $("measurebar").innerHTML = `📏 지도를 눌러 점을 찍으세요 <button id="mdone">끝내기</button>`;
  $("mdone").onclick = stopMeasure;
  map.getContainer().classList.add("measuring");
}
function stopMeasure() { measuring = false; mPts = []; mLayer.clearLayers(); $("measurebar").hidden = true; map.getContainer().classList.remove("measuring"); }

// ───────── 주소(#)에 화면 상태 저장 · 키보드 ─────────
let hashTimer = 0;
function writeHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    const c = map.getCenter();
    const parts = [c.lat.toFixed(3), c.lng.toFixed(3), map.getZoom().toFixed(2), st.layer, st.model];
    if (st.time) parts.push(new Date(st.time).toISOString().slice(0, 13).replace(/[-T]/g, ""));
    if (popLL) parts.push("p" + popLL.lat.toFixed(4) + "," + popLL.lng.toFixed(4));
    history.replaceState(null, "", "#" + parts.join("/"));
  }, 300);
}
function readHash() {
  const h = location.hash.slice(1).split("/"); if (h.length < 3) return null;
  const o = { lat: +h[0], lon: +h[1], z: +h[2], layer: h[3], model: h[4] };
  for (const x of h.slice(5)) {
    if (/^\d{10}$/.test(x)) o.time = Date.UTC(+x.slice(0, 4), +x.slice(4, 6) - 1, +x.slice(6, 8), +x.slice(8, 10));
    else if (x[0] === "p") { const [a, b] = x.slice(1).split(",").map(Number); if (a === a && b === b) o.pin = L.latLng(a, b); }
  }
  return isFinite(o.lat) && isFinite(o.lon) ? o : null;
}
map.on("moveend", writeHash);
document.addEventListener("keydown", e => {
  if (e.target.closest("input, textarea")) return;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    const v = +slider.value + (e.key === "ArrowRight" ? 1 : -1);
    if (v < 0 || v > +slider.max) return;
    slider.value = v; loadCurrent(); updatePopup(); writeHash(); e.preventDefault();
  } else if (e.key === " ") { $("play").click(); e.preventDefault(); }
  else if (e.key === "Escape") { if (measuring) stopMeasure(); else closeDetail(); $("layermenu").hidden = true; $("search").hidden = true; }
});

// ───────── 시작 ─────────
(async function init() {
  buildChips();
  try {
    const r = await fetch("data/meta.json?t=" + Date.now(), { cache: "no-store" });
    st.meta = await r.json();
  } catch (e) {
    msg("아직 예보 데이터가 없어요. GitHub Actions가 처음 실행될 때까지 기다려 주세요.");
    return;
  }
  const ms = st.meta.models;
  const avail = MODEL_ORDER.filter(id => ms[id]);
  if (!avail.length) { msg("예보 데이터가 비어 있어요."); return; }
  const hs = readHash();
  st.model = ms[store.get("model")] ? store.get("model") : avail[0];
  st.layer = LAYERS[store.get("layer")] ? store.get("layer") : "wind";
  if (hs) {
    if (hs.model && ms[hs.model] && MODEL_ORDER.includes(hs.model)) st.model = hs.model;
    if (hs.layer && LAYERS[hs.layer] && LAYERS[hs.layer].name) st.layer = hs.layer;
    if (hs.time) st.time = hs.time;
    map.setView([hs.lat, hs.lon], isFinite(hs.z) ? hs.z : 6);
  }
  if (st.layer === "wave" && !ms[st.model].wave) st.layer = "wind";
  if (!layerAvailable(st.layer) || !LAYERS[st.layer].name) st.layer = "wind";
  const g = st.meta.grid;
  L.rectangle([[g.lat0, g.lon0], [g.lat1, g.lon1]], { color: "#ffffff", weight: 1, opacity: 0.25, fill: false, interactive: false }).addTo(map);
  map.setMaxBounds([[g.lat0 - 4, g.lon0 - 6], [g.lat1 + 4, g.lon1 + 6]]);
  st.hourly = store.get("hourly", "0") === "1";
  st.dtab = ["basic", "wave", "compare", "meteo"].includes(store.get("dtab")) ? store.get("dtab") : "wave";
  st.particles = store.get("particles", "1") === "1";
  st.isobars = store.get("isobars", "1") === "1";
  st.unit = UNITS[store.get("unit", "ms")] ? store.get("unit", "ms") : "ms";
  paintMenu();
  const hb = $("hourly");
  const paintHourly = () => { hb.classList.toggle("on", st.hourly); hb.textContent = st.hourly ? "1시간 ON" : "1시간"; };
  paintHourly();
  hb.onclick = () => {
    st.hourly = !st.hourly; store.set("hourly", st.hourly ? "1" : "0"); paintHourly();
    buildSlider(); loadCurrent(); buildDetail();
    if (st.hourly) msg("1시간 단위 — 원자료가 3·6시간 간격인 구간은 앞뒤 예보로 시간 보간해요", 3000);
  };
  refreshChips(); buildSlider(); drawLegend(); resizeParticles();
  if (st.layer === "sst") showSST(true);
  if (LAYERS[st.layer].tiles) { const l = st.layer; st.layer = "wind"; await loadCurrent(); setLayer(l); }
  else await loadCurrent();
  if (hs && hs.pin) openDetail(hs.pin);
  startParticles();
})();

window.__baram = { st, map, stopParticles, startParticles, setLayer, setModel, setBasemap };
})();
