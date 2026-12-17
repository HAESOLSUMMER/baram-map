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
LAYERS.flow = { name: "흐름", unit: "m/s", src: "wind", lo: 0, hi: 30, flow: "wind", nofill: true, arrows: "wind",
  stops: LAYERS.wind.stops, ticks: LAYERS.wind.ticks };
LAYERS.current = { name: "해류", unit: "m/s", src: "ocean", lo: 0, hi: 1.5, flow: "ocean", ocean: true, arrows: "ocean",
  stops: [[0,"#1b2a5c"],[0.1,"#21508f"],[0.2,"#2479b5"],[0.35,"#2aa3b9"],[0.5,"#3cbf8f"],[0.7,"#a6d052"],[0.9,"#f1d54b"],[1.1,"#f49a3d"],[1.3,"#e0503a"],[1.5,"#b0204a"]],
  ticks: [0,0.25,0.5,0.75,1,1.5] };
LAYERS.wave.arrows = "wave";
LAYERS.sst = { name: "수온", unit: "°C", lo: 0, hi: 30, obs: true, src: "ocean",
  stops: [[0,"#3b2a86"],[4,"#2f4fc0"],[8,"#2f8fd8"],[12,"#2fb5b0"],[15,"#4fbf6a"],[18,"#b5d23e"],[21,"#f1d54b"],[24,"#f4a13d"],[27,"#e0503a"],[30,"#9e1b32"]],
  ticks: [0,5,10,15,20,25,30] };
const LAYER_ORDER = ["wind", "flow", "gust", "wave", "current", "temp", "rain", "sst"];
const DAYS = ["일","월","화","수","목","금","토"];
const DIRS = ["북","북북동","북동","동북동","동","동남동","남동","남남동","남","남남서","남서","서남서","서","서북서","북서","북북서"];

// ───────── 상태 ─────────
const st = {
  meta: null, model: "ecmwf", layer: "wind", time: null, playing: false,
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
  if (b) b.textContent = "🗺 " + BASEMAPS[baseId].name;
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
  } else if (kind === "ocean") {
    f.cu = new Float32Array(n); f.cv = new Float32Array(n); f.st = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      if (d[i + 3] < 128) { f.cu[p] = f.cv[p] = f.st[p] = NaN; continue; }
      f.cu[p] = ch(R.cur[0], R.cur[1], i); f.cv[p] = ch(R.cur[0], R.cur[1], i + 1); f.st[p] = ch(R.sst[0], R.sst[1], i + 2);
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
    st.fields[key] = loadImageData(fieldURL(model, kind, step)).then(img => decode(kind, img))
      .catch(e => { delete st.fields[key]; throw e; });
    const keys = Object.keys(st.fields);
    if (keys.length > 90) delete st.fields[keys[0]];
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

function scalarOf(layer, f) {
  if (layer === "wind") {
    const su = sampler(f.u, f), sv = sampler(f.v, f);
    return (la, lo) => Math.hypot(su(la, lo), sv(la, lo));
  }
  if (layer === "gust") return sampler(f.g, f);
  if (layer === "current") {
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
  if (Ly0.nofill) { fctx.clearRect(0, 0, w, h); return; }        // 흐름 탭: 색 없이 화살표·입자만
  const f = Ly0.obs ? sstField : (st.cur && st.cur[Ly0.src]);      // 수온 탭: HYCOM 수온 + 관측소
  if (!f) { fctx.clearRect(0, 0, w, h); return; }
  const val = scalarOf(st.layer, f), lut = lutFor(st.layer), Ly = LAYERS[st.layer];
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
  if (kind === "ocean" && st.cur.ocean) {
    const f = st.cur.ocean, u = sampler(f.cu, f)(lat, lon), v = sampler(f.cv, f)(lat, lon);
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
  const kind = LAYERS[st.layer].arrows;
  if (!kind || !st.cur) return;
  const gap = LAYERS[st.layer].nofill ? 46 : 58, z = map.getZoom();
  const showLabel = LAYERS[st.layer].nofill && z >= 7;
  const lut = lutFor(st.layer === "flow" ? "wind" : st.layer), Ly = LAYERS[st.layer === "flow" ? "wind" : st.layer];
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
  } else if (kind === "ocean" && st.cur.ocean) {
    const f = st.cur.ocean, su = sampler(f.cu, f), sv = sampler(f.cv, f);
    flow = (la, lo) => [su(la, lo) * 22, sv(la, lo) * 22];   // 해류는 느려서 화면에서 잘 보이게 확대
  } else if (kind === "wave" && st.cur.wave) {
    const f = st.cur.wave, sd = sampler(f.d, f), sp = sampler(f.p, f);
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
  if (running) return;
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
function dm() { return LAYERS[st.layer].ocean && st.meta.models.hycom ? "hycom" : st.model; }
function modelTimes(model) {
  const m = st.meta.models[model]; const t0 = Date.parse(m.runTime);
  return m.steps.map(s => ({ step: s, t: t0 + s * 3600e3 }));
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
}
function refreshChips() {
  const ms = st.meta.models;
  document.querySelectorAll("#models .chip").forEach(b => {
    const id = b.dataset.id, m = ms[id];
    b.classList.toggle("on", id === st.model);
    b.disabled = !m || (st.layer === "wave" && !m.wave) || !!LAYERS[st.layer].ocean;
    b.title = !m ? "아직 데이터 없음" : (st.layer === "wave" && !m.wave ? "파도 예보 없음" : MODEL_INFO[id].desc);
  });
  document.querySelectorAll("#layers .chip").forEach(b => {
    const id = b.dataset.id;
    b.classList.toggle("on", id === st.layer);
    b.disabled = (id === "wave" && !ms[st.model].wave) || ((id === "current" || id === "sst") && !ms.hycom && id === "current");
  });
  if (LAYERS[st.layer].ocean) {
    $("runinfo").textContent = `HYCOM 해양모델 1/12° · ${fmtTime(Date.parse(ms.hycom.runTime))} 기준`;
  } else {
    const m = ms[st.model];
    $("runinfo").textContent = `${MODEL_INFO[st.model].name} ${MODEL_INFO[st.model].desc} · ${fmtTime(Date.parse(m.runTime))} 실행`;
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
    s.style.left = ((tf(Ly, v) - tf(Ly, Ly.lo)) / (tf(Ly, Ly.hi) - tf(Ly, Ly.lo)) * 100) + "%"; s.textContent = v;
    t.appendChild(s);
  }
  const u = document.createElement("span"); u.className = "unit"; u.textContent = Ly.name + " (" + Ly.unit + ")";
  t.appendChild(u);
}

function buildSlider() {
  const times = modelTimes(dm());
  slider.max = times.length - 1;
  const idx = nearestIdx(times, st.time ?? Date.now());
  slider.value = idx; st.time = times[idx].t;
  const marks = $("daymarks"); marks.innerHTML = "";
  const t0 = times[0].t, t1 = times[times.length - 1].t;
  const days = (t1 - t0) / 86400e3;
  const every = days > 8 && innerWidth < 600 ? 2 : 1;   // 기간이 길고 화면이 좁으면 하루씩 건너뛰어 표시
  let nDay = 0;
  for (const x of times) {
    const d = kst(x.t);
    if (d.getUTCHours() < 6 && (x === times[0] || kst(times[times.indexOf(x) - 1].t).getUTCDate() !== d.getUTCDate())) {
      if (nDay++ % every) continue;
      const s = document.createElement("span");
      s.style.left = ((x.t - t0) / (t1 - t0) * 100) + "%";
      s.textContent = every > 1 ? `${d.getUTCDate()}일` : `${d.getUTCDate()}일(${DAYS[d.getUTCDay()]})`;
      marks.appendChild(s);
    }
  }
}

let loadSeq = 0;
async function loadCurrent() {
  const seq = ++loadSeq;
  const model = dm();
  const times = modelTimes(model), it = times[Math.min(+slider.value, times.length - 1)];
  st.time = it.t;
  setTimeLabel();
  const m = st.meta.models[model];
  const kinds = m.kind === "ocean" ? ["ocean"] : ["wind", "met"].concat(m.wave ? ["wave"] : []);
  const slow = setTimeout(() => { if (seq === loadSeq) msg("불러오는 중…"); }, 400);
  try {
    const res = await Promise.all(kinds.map(k => getField(model, k, it.step)));
    if (seq !== loadSeq) return;
    st.cur = {}; kinds.forEach((k, i) => st.cur[k] = res[i]);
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
  st.model = id; store.set("model", id);
  if (st.layer === "wave" && !st.meta.models[id].wave) st.layer = "wind";
  refreshChips(); buildSlider(); drawLegend(); loadCurrent(); updatePopup();
}
function setLayer(id) {
  if (LAYERS[id].ocean && !st.meta.models.hycom) return;
  const before = dm();
  st.layer = id; store.set("layer", id);
  if (id === "sst" && st.playing) $("play").click();
  showSST(id === "sst");
  refreshChips(); drawLegend();
  if (dm() !== before) { buildSlider(); loadCurrent(); }   // 기상 모델 ↔ 해양 모델 전환
  else { drawField(); buildFlow(); setTimeLabel(); }
}
function setTimeLabel() {
  if (st.layer === "sst") {
    $("timelabel").textContent = sstData ? `실시간 관측 · ${fmtKst(sstData.generated)} 기준` : "실시간 관측 불러오는 중…";
  } else if (st.time != null) {
    $("timelabel").textContent = fmtTime(st.time);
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

slider.addEventListener("input", () => { loadCurrent(); updatePopup(); });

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
let popup = null, popLL = null;
function dirName(deg) { return DIRS[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16]; }
function arrow(fromDeg) { return `<span class="arrow" style="transform:rotate(${fromDeg + 180}deg)">↑</span>`; }
const fx = (v, d = 1) => (v === v && v != null ? v.toFixed(d) : "-");

async function valuesAt(model, step, lat, lon) {
  const m = st.meta.models[model];
  const kinds = ["wind", "met"].concat(m.wave ? ["wave"] : []);
  const fs = await Promise.all(kinds.map(k => getField(model, k, step).catch(() => null)));
  const o = {};
  const w = fs[0], me = fs[1], wv = fs[2];
  if (w) {
    const u = sampler(w.u, w)(lat, lon), v = sampler(w.v, w)(lat, lon);
    o.ws = Math.hypot(u, v); o.wd = (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360; o.gust = sampler(w.g, w)(lat, lon);
  }
  if (me) { o.t = sampler(me.t, me)(lat, lon); o.pr = sampler(me.pr, me)(lat, lon); }
  if (wv) {
    o.h = sampler(wv.hs, wv)(lat, lon); o.per = sampler(wv.p, wv)(lat, lon);
    if (!(o.h >= 0)) { o.h = NaN; }
    const sd = sampler(wv.d, wv); o.dir = sd(lat, lon);
  }
  return o;
}

async function oceanAt(t, lat, lon) {
  if (!st.meta.models.hycom) return null;
  const times = modelTimes("hycom"), i = nearestIdx(times, t);
  if (Math.abs(times[i].t - t) > 2 * 3600e3) return null;
  try {
    const f = await getField("hycom", "ocean", times[i].step);
    const u = sampler(f.cu, f)(lat, lon), v = sampler(f.cv, f)(lat, lon), s = sampler(f.st, f)(lat, lon);
    if (u !== u) return null;
    return { sp: Math.hypot(u, v), to: (Math.atan2(u, v) * 180 / Math.PI + 360) % 360, sst: s };
  } catch (e) { return null; }
}
const waveCell = v => (v.h === v.h && v.h != null)
  ? `${fx(v.h)}m ${fx(v.per, 0)}s` : "-";
const waveDirCell = v => (v.dir === v.dir && v.dir != null && v.h === v.h)
  ? `${arrow(v.dir)} ${dirName(v.dir)}` : "-";

async function updatePopup() {
  if (!popup || !popLL || !map.hasLayer(popup)) return;
  const { lat, lng } = popLL;
  const rows = [];
  for (const id of MODEL_ORDER) {
    const m = st.meta.models[id]; if (!m) continue;
    const times = modelTimes(id), i = nearestIdx(times, st.time);
    if (Math.abs(times[i].t - st.time) > 2 * 3600e3) continue;
    rows.push([id, await valuesAt(id, times[i].step, lat, lng)]);
  }
  const ts = modelTimes(st.model), i0 = nearestIdx(ts, st.time), hrs = [];
  for (let j = 0; j < 9 && ts[i0 + j]; j++) hrs.push([ts[i0 + j], await valuesAt(st.model, ts[i0 + j].step, lat, lng)]);
  const hasWave = rows.some(([, v]) => v.h === v.h && v.h != null);
  let html = `<div class="pop"><h4>${lat.toFixed(2)}°N ${lng.toFixed(2)}°E · ${fmtTime(st.time)}</h4><table>
    <tr><th>모델</th><th>바람</th><th>돌풍</th><th>기온</th><th>강수</th>${hasWave ? "<th>파고·주기</th><th>파향</th>" : ""}</tr>`;
  for (const [id, v] of rows) {
    html += `<tr class="${id === st.model ? "cur" : ""}"><td>${MODEL_INFO[id].name}</td>
      <td>${v.ws === v.ws ? arrow(v.wd) + " " + fx(v.ws) : "-"}</td><td>${fx(v.gust)}</td><td>${fx(v.t)}°</td><td>${fx(v.pr)}</td>
      ${hasWave ? `<td>${waveCell(v)}</td><td>${waveDirCell(v)}</td>` : ""}</tr>`;
  }
  const oc = await oceanAt(st.time, lat, lng);
  if (oc) html += `</table><div class="sub ocean">해류 <b>${fx(oc.sp, 2)} m/s</b> ${arrow((oc.to + 180) % 360)} ${dirName(oc.to)}쪽으로 · 표층 수온 <b>${fx(oc.sst)}°</b> <span>(HYCOM)</span></div><table>`;
  html += `</table><div class="sub">${MODEL_INFO[st.model].name} 시간별 (바람 m/s · 파도)</div><table>
    <tr><th>시각</th><th>바람</th><th>돌풍</th><th>강수</th>${st.meta.models[st.model].wave ? "<th>파고</th><th>파향</th>" : ""}</tr>`;
  for (const [t, v] of hrs) {
    html += `<tr><td>${fmtTime(t.t, false)}</td><td>${v.ws === v.ws ? arrow(v.wd) + " " + fx(v.ws) : "-"}</td><td>${fx(v.gust)}</td><td>${fx(v.pr)}</td>
      ${st.meta.models[st.model].wave ? `<td>${waveCell(v)}</td><td>${waveDirCell(v)}</td>` : ""}</tr>`;
  }
  html += `</table><div class="sub">풍향·파향은 '오는 방향' 이름, 화살표는 '흘러가는 쪽' · 강수 mm/h</div></div>`;
  popup.setContent(html);
}

map.on("click", e => {
  popLL = e.latlng;
  popup = L.popup({ maxWidth: 360, autoPanPaddingTopLeft: [10, 70], autoPanPaddingBottomRight: [10, 170] })
    .setLatLng(e.latlng).setContent("불러오는 중…").openOn(map);
  updatePopup();
});

// ───────── 지도 이벤트 ─────────
map.on("movestart zoomstart", () => { stopParticles(); });
map.on("zoomstart", () => { fieldCanvas.style.display = "none"; arrowCanvas.style.display = "none"; });
map.on("moveend zoomend", () => { drawField(); startParticles(); });
window.addEventListener("resize", () => { resizeParticles(); map.invalidateSize(); drawField(); });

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
  st.model = ms[store.get("model")] ? store.get("model") : avail[0];
  st.layer = LAYERS[store.get("layer")] ? store.get("layer") : "wind";
  if (st.layer === "wave" && !ms[st.model].wave) st.layer = "wind";
  if (LAYERS[st.layer].ocean && !ms.hycom) st.layer = "wind";
  const g = st.meta.grid;
  L.rectangle([[g.lat0, g.lon0], [g.lat1, g.lon1]], { color: "#ffffff", weight: 1, opacity: 0.25, fill: false, interactive: false }).addTo(map);
  map.setMaxBounds([[g.lat0 - 4, g.lon0 - 6], [g.lat1 + 4, g.lon1 + 6]]);
  refreshChips(); buildSlider(); drawLegend(); resizeParticles();
  if (st.layer === "sst") showSST(true);
  await loadCurrent();
  startParticles();
})();

window.__baram = { st, map, stopParticles, startParticles, setLayer, setModel, setBasemap };
})();
