#!/usr/bin/env python3
"""
바람지도 데이터 수집기
- ECMWF(IFS 0.1°), GFS 0.25° + GFS-Wave, DWD ICON(전 지구) 예보를 받아
  한반도·동해 영역만 잘라 0.1° 격자로 맞춘 뒤 PNG로 인코딩한다.
- 예보 기간: ECMWF 15일, GFS 16일, ICON 7.5일, HYCOM(해류·조류·수온, 1시간) 약 7.5일
- 결과: site/data/<model>/<run>/{wind,met,wave}_<step>.png + site/data/meta.json

PNG 인코딩 (RGBA, A=255 유효 / A=0 결측)
  wind : R=u, G=v  (-40~40 m/s),  B=돌풍(0~50 m/s)
  met  : R=기온(-40~45 °C),  G=강수강도 sqrt 스케일(0~50 mm/h)
  met  : ... B=전운량(0~100 %)
  wave : R=유의파고(0~15 m), G=파향(0~360°, 오는 방향), B=주기(0~25 s)
  swell, swell2, swell3, wwave(풍랑) (GFS-Wave만): R=높이(0~15 m), G=방향(오는 방향), B=주기(0~25 s)
  acc  : R=실행 시작부터 누적 강수 sqrt 스케일(0~600 mm)
  atm  : R=해면기압(960~1050 hPa), G=이슬점(-45~35 °C), B=CAPE sqrt 스케일(0~4000 J/kg)

사용법:
  python fetch/fetch.py                # 전체 모델
  python fetch/fetch.py --models gfs   # 일부 모델만
  MAX_STEPS=5 python fetch/fetch.py    # 테스트용(앞쪽 5개 시간만)
  STEPS_OVERRIDE=0,3,150,156 python fetch/fetch.py   # 테스트용(지정 시간만)
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import io
import json
import math
import os
import warnings
import shutil
import sys
import tempfile
import time

import eccodes
import numpy as np
import requests
from PIL import Image
from scipy.ndimage import map_coordinates

# ───────────────────────── 설정 ─────────────────────────
LAT0, LAT1 = 31.0, 45.0      # 남→북
LON0, LON1 = 121.0, 137.0    # 서→동
RES = 0.1
NY = int(round((LAT1 - LAT0) / RES)) + 1
NX = int(round((LON1 - LON0) / RES)) + 1
TLAT = LAT1 - np.arange(NY) * RES          # 이미지 위쪽이 북쪽
TLON = LON0 + np.arange(NX) * RES
GLAT, GLON = np.meshgrid(TLAT, TLON, indexing="ij")

# 모델별 예보 시간 (각 모델이 공개하는 최대 기간까지)
#   ECMWF : 0~144h 3시간 간격, 150~360h 6시간 간격 (15일, 00·12UTC 실행)
#   GFS   : 0~120h 1시간 간격, 123~240h 3시간, 246~384h 6시간 간격 (16일)
#   ICON  : 0~78h 1시간 간격, 81~180h 3시간 간격 (7.5일, 00·12UTC 실행)
MODEL_STEPS = {
    "ecmwf": list(range(0, 145, 3)) + list(range(150, 361, 6)),
    "gfs": list(range(0, 121, 1)) + list(range(123, 241, 3)) + list(range(246, 385, 6)),
    "icon": list(range(0, 79, 1)) + list(range(81, 181, 3)),
    "hycom": list(range(0, 181, 1)),   # 해류·조류·수온 (HYCOM 1시간, 약 7.5일)
}
# 테스트용: MAX_STEPS=5 → 앞 5개만, STEPS_OVERRIDE=0,3,144,150 → 지정한 시간만
_MAX = int(os.environ.get("MAX_STEPS", "0")) or None
_OVR = os.environ.get("STEPS_OVERRIDE", "").strip()
for _k, _v in MODEL_STEPS.items():
    if _OVR:
        _v = [x for x in _v if x in {int(t) for t in _OVR.split(",")}]
    if _MAX:
        _v = _v[:_MAX]
    MODEL_STEPS[_k] = _v

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "site", "data")

DATA_VER = 4                                # 저장 형식이 바뀌면 올려서 전부 다시 받게 함

RANGES = {
    "uv": (-40.0, 40.0), "gust": (0.0, 50.0), "t": (-40.0, 45.0),
    "cur": (-2.5, 2.5), "sst": (-2.0, 34.0),
    "msl": (960.0, 1050.0), "td": (-45.0, 35.0), "cape_max": 4000.0, "acc_max": 600.0,
    "pr_max": 50.0, "swh": (0.0, 15.0), "dir": (0.0, 360.0), "per": (0.0, 25.0),
}

# 전체 수집 시간 한도: GitHub Actions 60분 제한 안에 배포까지 끝내도록 45분에서 멈춤
START = time.time()
GLOBAL_LIMIT = float(os.environ.get("FETCH_LIMIT_MIN", "45")) * 60
MODEL_LIMIT = {"ecmwf": 15 * 60, "gfs": 15 * 60, "icon": 10 * 60, "hycom": 10 * 60}


def out_of_time(model_start=None, model=None):
    if time.time() - START > GLOBAL_LIMIT:
        return True
    if model_start and model and time.time() - model_start > MODEL_LIMIT.get(model, 900):
        return True
    return False


S = requests.Session()
S.headers["User-Agent"] = "baram-map/1.0 (personal weather map)"


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def get(url, headers=None, tries=4, timeout=120, max_time=None):
    """다운로드. 서버가 아주 느리게 보내도 max_time(초)을 넘기면 끊고 다시 시도"""
    max_time = max_time or timeout * 1.5
    last = None
    for i in range(tries):
        if out_of_time():
            break
        try:
            t0 = time.time()
            with S.get(url, headers=headers or {}, timeout=min(timeout, 60), stream=True) as r:
                if r.status_code == 404:
                    return None
                r.raise_for_status()
                buf = bytearray()
                for chunk in r.iter_content(1 << 16):
                    buf += chunk
                    if time.time() - t0 > max_time:
                        raise TimeoutError(f"{max_time:.0f}초 넘게 걸림")
                return bytes(buf)
        except Exception as e:  # noqa
            last = e
            time.sleep(2 + 3 * i)
    raise RuntimeError(f"다운로드 실패: {url} ({last})")


def exists(url):
    try:
        r = S.head(url, timeout=30, allow_redirects=True)
        return r.status_code == 200
    except Exception:
        return False


# ───────────────────────── GRIB 처리 ─────────────────────────
def grib_messages(blob):
    """GRIB 바이트에서 메시지를 (keys dict, values ndarray) 로 순회"""
    with tempfile.NamedTemporaryFile(suffix=".grib2", delete=False) as f:
        f.write(blob)
        path = f.name
    try:
        with open(path, "rb") as f:
            while True:
                g = eccodes.codes_grib_new_from_file(f)
                if g is None:
                    break
                try:
                    k = {}
                    for key in ("shortName", "gridType", "typeOfLevel", "stepType", "stepRange", "level"):
                        try:
                            k[key] = eccodes.codes_get(g, key)
                        except Exception:
                            k[key] = None
                    if k["gridType"] == "regular_ll":
                        for key in ("Ni", "Nj", "latitudeOfFirstGridPointInDegrees",
                                    "longitudeOfFirstGridPointInDegrees",
                                    "iDirectionIncrementInDegrees", "jDirectionIncrementInDegrees",
                                    "jScansPositively"):
                            k[key] = eccodes.codes_get(g, key)
                    vals = eccodes.codes_get_values(g).astype(np.float32)
                    try:
                        if eccodes.codes_get(g, "bitmapPresent"):
                            mv = eccodes.codes_get(g, "missingValue")
                            vals[vals == mv] = np.nan
                    except Exception:
                        pass
                    yield k, vals
                finally:
                    eccodes.codes_release(g)
    finally:
        os.unlink(path)


def _interp(arr, yi, xi):
    """NaN을 고려한 쌍선형 보간"""
    valid = np.isfinite(arr)
    if valid.all():
        return map_coordinates(arr, [yi, xi], order=1, mode="nearest").astype(np.float32)
    a = np.where(valid, arr, 0.0)
    num = map_coordinates(a, [yi, xi], order=1, mode="nearest")
    den = map_coordinates(valid.astype(np.float32), [yi, xi], order=1, mode="nearest")
    out = np.where(den > 0.5, num / np.maximum(den, 1e-6), np.nan)
    return out.astype(np.float32)


def regrid_ll(k, vals):
    """regular_ll 필드를 목표 격자(0.1°)로 보간"""
    ni, nj = k["Ni"], k["Nj"]
    arr = vals.reshape(nj, ni)
    lat_first = k["latitudeOfFirstGridPointInDegrees"]
    lon_first = k["longitudeOfFirstGridPointInDegrees"]
    dx = k["iDirectionIncrementInDegrees"]
    dy = k["jDirectionIncrementInDegrees"]
    if k["jScansPositively"]:
        yi = (GLAT - lat_first) / dy
    else:
        yi = (lat_first - GLAT) / dy
    lon_span = ni * dx
    xi = (GLON - lon_first) % 360.0
    if lon_span < 359.0:          # 부분 영역이면 그대로
        xi = (GLON - lon_first) / dx
    else:
        xi = xi / dx
    return _interp(arr, yi, xi)


class IconGrid:
    """ICON 비정형(삼각형) 격자 → 목표 격자 보간용 가중치"""

    def __init__(self, clat, clon):
        from scipy.spatial import Delaunay
        clon = ((clon + 180.0) % 360.0) - 180.0
        pad = 1.0
        sel = np.where((clat > LAT0 - pad) & (clat < LAT1 + pad) &
                       (clon > LON0 - pad) & (clon < LON1 + pad))[0]
        self.sel = sel
        pts = np.column_stack([clon[sel], clat[sel]])
        tri = Delaunay(pts)
        q = np.column_stack([GLON.ravel(), GLAT.ravel()])
        simp = tri.find_simplex(q)
        T = tri.transform[simp, :2]
        r = q - tri.transform[simp, 2]
        b = np.einsum("ijk,ik->ij", T, r)
        self.w = np.column_stack([b, 1 - b.sum(axis=1)]).astype(np.float32)
        self.idx = tri.simplices[simp]
        self.bad = simp < 0

    def apply(self, vals):
        v = vals[self.sel][self.idx]
        out = (v * self.w).sum(axis=1)
        out[self.bad] = np.nan
        return out.reshape(NY, NX).astype(np.float32)


# ───────────────────────── PNG 인코딩 ─────────────────────────
def q8(x, lo, hi):
    y = (np.clip(x, lo, hi) - lo) / (hi - lo) * 255.0
    return np.nan_to_num(np.round(y), nan=0).astype(np.uint8)


def save_png(path, r, g, b, valid):
    a = np.where(valid, 255, 0).astype(np.uint8)
    img = np.dstack([r, g, b, a])
    Image.fromarray(img, "RGBA").save(path, compress_level=6)


ACC = {}   # 실행 폴더별 누적 강수 상태 (시간 순서대로 호출된다고 가정)


def write_step(outdir, step, f):
    """f: dict(u,v,gust,t,pr,[swh,dir,per])"""
    stt = ACC.setdefault(outdir, {"prev": None, "acc": np.zeros((NY, NX), np.float32)})
    if stt["prev"] is not None and step > stt["prev"]:
        stt["acc"] = stt["acc"] + np.nan_to_num(f["pr"]) * (step - stt["prev"])
    stt["prev"] = step
    accs = np.sqrt(np.clip(stt["acc"], 0, RANGES["acc_max"]) / RANGES["acc_max"])
    z = np.zeros((NY, NX), np.uint8)
    save_png(os.path.join(outdir, f"acc_{step:03d}.png"), q8(accs, 0, 1), z, z, np.isfinite(f["t"]))
    ok = np.isfinite(f["u"]) & np.isfinite(f["v"])
    gust = f.get("gust")
    if gust is None or not np.isfinite(gust).any():
        gust = np.hypot(f["u"], f["v"]) * 1.4
    save_png(os.path.join(outdir, f"wind_{step:03d}.png"),
             q8(f["u"], *RANGES["uv"]), q8(f["v"], *RANGES["uv"]),
             q8(gust, *RANGES["gust"]), ok)
    pr = np.sqrt(np.clip(np.nan_to_num(f["pr"]), 0, RANGES["pr_max"]) / RANGES["pr_max"])
    cc = f.get("cc")
    cc = np.zeros((NY, NX), np.float32) if cc is None else np.nan_to_num(cc)
    save_png(os.path.join(outdir, f"met_{step:03d}.png"),
             q8(f["t"], *RANGES["t"]), q8(pr, 0, 1),
             q8(cc, 0, 100), np.isfinite(f["t"]))
    if f.get("msl") is not None:
        msl = f["msl"]
        td = f.get("td") if f.get("td") is not None else np.full((NY, NX), np.nan, np.float32)
        cape = f.get("cape") if f.get("cape") is not None else np.zeros((NY, NX), np.float32)
        cs = np.sqrt(np.clip(np.nan_to_num(cape), 0, RANGES["cape_max"]) / RANGES["cape_max"])
        save_png(os.path.join(outdir, f"atm_{step:03d}.png"),
                 q8(msl, *RANGES["msl"]), q8(np.nan_to_num(td, nan=-45.0), *RANGES["td"]), q8(cs, 0, 1),
                 np.isfinite(msl))
    for key in ("swell", "swell2", "swell3", "wwave"):
        if key in f:
            h, d, p = f[key]
            ok = np.isfinite(h) & np.isfinite(d) & (h > 0.02)
            save_png(os.path.join(outdir, f"{key}_{step:03d}.png"),
                     q8(h, *RANGES["swh"]), q8(np.nan_to_num(d) % 360.0, *RANGES["dir"]),
                     q8(p, *RANGES["per"]), ok)
    if "swh" in f:
        wv = np.isfinite(f["swh"]) & (f["swh"] >= 0)
        save_png(os.path.join(outdir, f"wave_{step:03d}.png"),
                 q8(f["swh"], *RANGES["swh"]), q8(f["dir"] % 360.0, *RANGES["dir"]),
                 q8(f["per"], *RANGES["per"]), wv)


def angle_regrid(k, deg):
    """방향(각도)은 sin/cos로 나눠 보간"""
    rad = np.deg2rad(deg)
    s = regrid_ll(k, np.sin(rad))
    c = regrid_ll(k, np.cos(rad))
    return (np.rad2deg(np.arctan2(s, c)) + 360.0) % 360.0


# ───────────────────────── 실행시각 유틸 ─────────────────────────
def candidate_runs(every=6, back=6, only=None):
    now = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0)
    h = now.hour - now.hour % every
    t = now.replace(hour=h)
    out = []
    while len(out) < back:
        if only is None or t.hour in only:
            out.append(t)
        t -= dt.timedelta(hours=every)
    return out


def run_id(t):
    return t.strftime("%Y%m%d%HZ")


# ───────────────────────── ECMWF ─────────────────────────
ECMWF_ROOTS = [
    "https://data.ecmwf.int/forecasts",
    "https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com",
]
EC_OPER = ["10u", "10v", "10fg", "2t", "tp", "tcc", "msl", "2d", "mucape"]
EC_WAVE = ["swh", "mwd", "mwp"]


def ec_url(root, t, stream, step, ext):
    d, hh = t.strftime("%Y%m%d"), t.strftime("%H")
    base = f"{root}/{d}/{hh}z/ifs/0p1/{stream}/{d}{hh}0000-{step}h-{stream}-fc-sfc"
    return base + ext


def ec_find_run():
    last = MODEL_STEPS["ecmwf"][-1]
    for t in candidate_runs(6, 8, only=(0, 12)):
        for root in ECMWF_ROOTS:
            if exists(ec_url(root, t, "oper", last, ".index")) and \
               exists(ec_url(root, t, "wave", last, ".index")):
                return t, root
    return None, None


def ec_fetch_fields(root, t, stream, step, params):
    idx = get(ec_url(root, t, stream, step, ".index"))
    if idx is None:
        return None
    rows = [json.loads(l) for l in idx.decode().splitlines() if l.strip()]
    rows = [r for r in rows if r["param"] in params]
    blob = b""
    for r in sorted(rows, key=lambda r: r["_offset"]):
        a, n = r["_offset"], r["_length"]
        part = get(ec_url(root, t, stream, step, ".grib2"),
                   headers={"Range": f"bytes={a}-{a + n - 1}"})
        blob += part
    out = {}
    for k, v in grib_messages(blob):
        if k["shortName"] in ("mwd",):
            out[k["shortName"]] = angle_regrid(k, v)
        else:
            out[k["shortName"]] = regrid_ll(k, v)
    return out


def do_ecmwf():
    t, root = ec_find_run()
    if t is None:
        log("ECMWF: 완료된 실행을 찾지 못함")
        return None
    rid = run_id(t)
    if already_have("ecmwf", rid):
        log("ECMWF: 이미 최신", rid)
        return keep_meta("ecmwf")
    outdir = prepare("ecmwf", rid)
    log("ECMWF 실행", rid, root)

    t_start = time.time()

    def one(step):
        if out_of_time(t_start, "ecmwf"):
            return step, None, None
        try:
            o = ec_fetch_fields(root, t, "oper", step, EC_OPER)
        except Exception as e:
            log("ECMWF", step, "실패:", e); return step, None, None
        try:
            w = ec_fetch_fields(root, t, "wave", step, EC_WAVE)
        except Exception as e:
            log("ECMWF 파도", step, "실패:", e); w = None
        return step, o, w

    steps = MODEL_STEPS["ecmwf"]
    prev_tp, prev_step = None, None
    done = []
    with cf.ThreadPoolExecutor(6) as ex:
        results = dict((s, (o, w)) for s, o, w in ex.map(one, steps))
    for step in steps:
        o, w = results[step]
        if o is None or "10u" not in o or "2t" not in o:
            continue
        tp = o.get("tp")
        if prev_tp is None or step == 0 or tp is None:
            pr = np.zeros((NY, NX), np.float32)
        else:   # 누적 강수(m) 차이 → 시간당 mm
            pr = np.clip((tp - prev_tp) * 1000.0 / (step - prev_step), 0, None)
        if tp is not None:
            prev_tp, prev_step = tp, step
        f = dict(u=o["10u"], v=o["10v"], gust=o.get("10fg"),
                 t=o["2t"] - 273.15, pr=pr,
                 cc=(o["tcc"] * 100.0) if "tcc" in o else None,
                 msl=(o["msl"] / 100.0) if "msl" in o else None,
                 td=(o["2d"] - 273.15) if "2d" in o else None,
                 cape=o.get("mucape"))
        if w:
            f.update(swh=w["swh"], dir=w["mwd"], per=w["mwp"])
        write_step(outdir, step, f)
        done.append(step)
    log("ECMWF 완료", len(done), "개 시간")
    return finish("ecmwf", rid, done, wave=True)


# ───────────────────────── GFS ─────────────────────────
NOMADS = "https://nomads.ncep.noaa.gov"
BOX = "&subregion=&toplat=46&bottomlat=30&leftlon=120&rightlon=138"


def gfs_atm_url(t, step):
    d, hh = t.strftime("%Y%m%d"), t.strftime("%H")
    return (f"{NOMADS}/cgi-bin/filter_gfs_0p25.pl?dir=%2Fgfs.{d}%2F{hh}%2Fatmos"
            f"&file=gfs.t{hh}z.pgrb2.0p25.f{step:03d}"
            "&var_UGRD=on&var_VGRD=on&var_GUST=on&var_TMP=on&var_PRATE=on&var_TCDC=on"
            "&var_PRMSL=on&var_DPT=on&var_CAPE=on"
            "&lev_10_m_above_ground=on&lev_2_m_above_ground=on&lev_surface=on"
            "&lev_entire_atmosphere=on&lev_mean_sea_level=on" + BOX)


def gfs_wave_url(t, step):
    d, hh = t.strftime("%Y%m%d"), t.strftime("%H")
    return (f"{NOMADS}/cgi-bin/filter_gfswave.pl?dir=%2Fgfs.{d}%2F{hh}%2Fwave%2Fgridded"
            f"&file=gfswave.t{hh}z.global.0p25.f{step:03d}.grib2"
            "&var_HTSGW=on&var_PERPW=on&var_DIRPW=on"
            "&var_SWELL=on&var_SWDIR=on&var_SWPER=on&var_WVHGT=on&var_WVDIR=on&var_WVPER=on"
            "&lev_surface=on&lev_1_in_sequence=on&lev_2_in_sequence=on&lev_3_in_sequence=on" + BOX)


def gfs_find_run():
    last = MODEL_STEPS["gfs"][-1]
    for t in candidate_runs(6, 6):
        d, hh = t.strftime("%Y%m%d"), t.strftime("%H")
        a = f"{NOMADS}/pub/data/nccf/com/gfs/prod/gfs.{d}/{hh}/atmos/gfs.t{hh}z.pgrb2.0p25.f{last:03d}.idx"
        w = f"{NOMADS}/pub/data/nccf/com/gfs/prod/gfs.{d}/{hh}/wave/gridded/gfswave.t{hh}z.global.0p25.f{last:03d}.grib2.idx"
        if exists(a) and exists(w):
            return t
    return None


def do_gfs():
    t = gfs_find_run()
    if t is None:
        log("GFS: 완료된 실행을 찾지 못함")
        return None
    rid = run_id(t)
    if already_have("gfs", rid):
        log("GFS: 이미 최신", rid)
        return keep_meta("gfs")
    outdir = prepare("gfs", rid)
    log("GFS 실행", rid)
    done = []

    t_start = time.time()

    def one(step):
        if out_of_time(t_start, "gfs"):
            return step, None
        try:
            atm = get(gfs_atm_url(t, step))
        except Exception as e:
            log("GFS", step, "실패:", e); return step, None
        time.sleep(0.6)                    # NOMADS 요청 제한(분당 120회) 배려: 2개 동시 × 0.6초 쉬기
        try:
            wav = get(gfs_wave_url(t, step))
        except Exception as e:
            log("GFS 파도", step, "실패:", e); wav = None
        time.sleep(0.6)
        if atm is None:
            return step, None
        return step, parse_gfs(atm, wav)

    with cf.ThreadPoolExecutor(2) as ex:
        for step, f in ex.map(one, MODEL_STEPS["gfs"]):
            if f is None:
                continue
            write_step(outdir, step, f)
            done.append(step)
    done.sort()
    log("GFS 완료", len(done), "개 시간")
    res = finish("gfs", rid, done, wave=True)
    if res:
        res["swell"] = True
    return res


def parse_gfs(atm, wav):
        f = {}
        for k, v in grib_messages(atm):
            sn, lv, st = k["shortName"], k["typeOfLevel"], k["stepType"]
            if sn == "10u":
                f["u"] = regrid_ll(k, v)
            elif sn == "10v":
                f["v"] = regrid_ll(k, v)
            elif sn == "2t":
                f["t"] = regrid_ll(k, v) - 273.15
            elif sn == "gust":
                f["gust"] = regrid_ll(k, v)
            elif sn == "prate" and st == "instant":
                f["pr"] = np.clip(regrid_ll(k, v) * 3600.0, 0, None)
            elif sn == "tcc" and st == "instant":
                f["cc"] = regrid_ll(k, v)
            elif sn == "prmsl":
                f["msl"] = regrid_ll(k, v) / 100.0
            elif sn == "2d":
                f["td"] = regrid_ll(k, v) - 273.15
            elif sn == "cape" and lv == "surface":
                f["cape"] = regrid_ll(k, v)
        if "u" not in f or "t" not in f:
            return None
        f.setdefault("pr", np.zeros((NY, NX), np.float32))
        if wav:
            sw = {}
            for k, v in grib_messages(wav):
                sn = k["shortName"]
                if sn in ("shts", "swdir", "mpts"):
                    n = int(k.get("level") or 1)
                    sw[(sn, n)] = angle_regrid(k, v) if sn == "swdir" else regrid_ll(k, v)
                    continue
                if sn in ("shww", "wvdir", "mpww"):
                    sw[(sn, 0)] = angle_regrid(k, v) if sn == "wvdir" else regrid_ll(k, v)
                    continue
                if sn == "swh":
                    f["swh"] = regrid_ll(k, v)
                elif sn == "perpw":
                    f["per"] = regrid_ll(k, v)
                elif sn == "dirpw":
                    f["dir"] = angle_regrid(k, v)
            if not all(x in f for x in ("swh", "per", "dir")):
                for x in ("swh", "per", "dir"):
                    f.pop(x, None)
            for n, key in ((1, "swell"), (2, "swell2"), (3, "swell3")):
                if all((x, n) in sw for x in ("shts", "swdir", "mpts")):
                    f[key] = (sw[("shts", n)], sw[("swdir", n)], sw[("mpts", n)])
            if all((x, 0) in sw for x in ("shww", "wvdir", "mpww")):
                f["wwave"] = (sw[("shww", 0)], sw[("wvdir", 0)], sw[("mpww", 0)])
        return f


# ───────────────────────── ICON ─────────────────────────
DWD = "https://opendata.dwd.de/weather/nwp/v1/m/icon/p"


def icon_url(param, t, step):
    r = t.strftime("%Y-%m-%dT%H") + "%3A00"
    return f"{DWD}/{param}/r/{r}/s/PT{step:03d}H00M.grib2"


def icon_find_run():
    last = MODEL_STEPS["icon"][-1]
    for t in candidate_runs(6, 6):
        if exists(icon_url("TOT_PREC", t, last)) and exists(icon_url("U_10M", t, last)):
            return t
    return None


def icon_single(param, t, step):
    b = get(icon_url(param, t, step), timeout=60, tries=3, max_time=60)
    if b is None:
        return None
    for _, v in grib_messages(b):
        return v
    return None


def do_icon():
    t = icon_find_run()
    if t is None:
        log("ICON: 완료된 실행을 찾지 못함")
        return None
    rid = run_id(t)
    if already_have("icon", rid):
        log("ICON: 이미 최신", rid)
        return keep_meta("icon")
    log("ICON 실행", rid, "- 격자 정보 받는 중")
    clat = icon_single("CLAT", t, 0)
    clon = icon_single("CLON", t, 0)
    if clat is None or clon is None:
        log("ICON: CLAT/CLON 없음")
        return None
    grid = IconGrid(clat.astype(np.float64), clon.astype(np.float64))
    outdir = prepare("icon", rid)
    params = ["U_10M", "V_10M", "VMAX_10M", "T_2M", "TOT_PREC", "CLCT", "PMSL", "TD_2M", "CAPE_ML"]

    t_start = time.time()

    def one(step):
        res = {}
        if out_of_time(t_start, "icon"):
            return step, {p: None for p in params}
        for p in params:
            try:
                v = icon_single(p, t, step)
            except Exception as e:
                log("ICON", p, step, "실패:", e); v = None
            res[p] = None if v is None else grid.apply(v)
        return step, res

    steps = MODEL_STEPS["icon"]
    done = []
    prev, prev_step = None, None
    with cf.ThreadPoolExecutor(4) as ex:
        results = dict(ex.map(one, steps))
    for step in steps:
        r = results[step]
        if r["U_10M"] is None or r["T_2M"] is None:
            continue
        tp = r["TOT_PREC"]
        if prev is None or step == 0 or tp is None:
            pr = np.zeros((NY, NX), np.float32)
        else:   # 누적 강수(kg/m² = mm) 차이 → 시간당 mm
            pr = np.clip((tp - prev) / (step - prev_step), 0, None)
        if tp is not None:
            prev, prev_step = tp, step
        f = dict(u=r["U_10M"], v=r["V_10M"], gust=r["VMAX_10M"],
                 t=r["T_2M"] - 273.15, pr=pr, cc=r.get("CLCT"),
                 msl=(r["PMSL"] / 100.0) if r.get("PMSL") is not None else None,
                 td=(r["TD_2M"] - 273.15) if r.get("TD_2M") is not None else None,
                 cape=r.get("CAPE_ML"))
        write_step(outdir, step, f)
        done.append(step)
    log("ICON 완료", len(done), "개 시간")
    return finish("icon", rid, done, wave=False)


# ───────────────────────── HYCOM 해류·수온 ─────────────────────────
#   미 해군 HYCOM ESPC-D-V02 (1/12°) 표층 해류(ssu, ssv)와 표층 수온(sst)
#   ocean PNG: R=동서 해류, G=남북 해류 (-2.5~2.5 m/s), B=수온(-2~34 °C), A=바다(255)/육지(0)
HYCOM = ("https://ncss.hycom.org/thredds/ncss/grid/FMRC_ESPC-D-V02_ice/"
         "FMRC_ESPC-D-V02_ice_best.ncd")


def regrid_axes(arr, lats, lons):
    """오름차순 위경도 축을 가진 격자를 목표 격자로 보간 (NaN 고려)"""
    yi = (GLAT - lats[0]) / (lats[1] - lats[0])
    xi = (GLON - lons[0]) / (lons[1] - lons[0])
    return _interp(arr.astype(np.float32), yi, xi)


def do_hycom():
    """1시간 간격 표층 해류를 받아 25시간 이동평균(해류)과 나머지(조류)로 나눔.
    ocean PNG: R,G=해류(조석 제거), B=수온 / tide PNG: R,G=조류, B=실제 흐름 속력(0~2.5)"""
    import netCDF4
    now = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0)
    t0 = now.replace(hour=now.hour - now.hour % 12) - dt.timedelta(hours=12)
    rid = run_id(t0)
    if already_have("hycom", rid):
        log("HYCOM: 이미 최신", rid)
        return keep_meta("hycom")
    log("HYCOM 해류·조류·수온", rid)
    outdir = prepare("hycom", rid)
    last = MODEL_STEPS["hycom"][-1]
    hours = {}                     # 기준시각 대비 시간 → (U, V, T)
    chunk = 24
    deadline = time.time() + 600

    def grab(c0):
        if time.time() > deadline or out_of_time():
            return c0, None
        ts = t0 + dt.timedelta(hours=c0)
        url = (f"{HYCOM}?var=ssu&var=ssv&var=sst&north={LAT1 + 0.2}&south={LAT0 - 0.2}"
               f"&west={LON0 - 0.2}&east={LON1 + 0.2}&horizStride=1"
               f"&time_start={ts.strftime('%Y-%m-%dT%H:00:00Z')}"
               f"&time_end={(ts + dt.timedelta(hours=chunk - 1)).strftime('%Y-%m-%dT%H:00:00Z')}"
               f"&timeStride=1&accept=netcdf4")
        try:
            return c0, get(url, timeout=120, tries=2, max_time=240)
        except Exception as e:
            log("HYCOM 구간 실패:", ts, e)
            return c0, None

    with cf.ThreadPoolExecutor(3) as ex:      # 하루치씩 3개 동시에
        for c0, blob in ex.map(grab, range(-12, last + 13, chunk)):
            if not blob or blob[:4] != b"\x89HDF":
                continue
            ds = netCDF4.Dataset(f"mem{c0}.nc", memory=blob)
            lats = np.array(ds["lat"][:], dtype=np.float64)
            lons = np.array(ds["lon"][:], dtype=np.float64)
            times = netCDF4.num2date(ds["time"][:], ds["time"].units,
                                     only_use_cftime_datetimes=False, only_use_python_datetimes=True)
            for i, tt in enumerate(times):
                tt = tt.replace(tzinfo=dt.timezone.utc)
                h = int(round((tt - t0).total_seconds() / 3600))
                if h in hours or h < -12 or h > last + 12:
                    continue
                u = np.ma.filled(ds["ssu"][i].astype(np.float32), np.nan)
                v = np.ma.filled(ds["ssv"][i].astype(np.float32), np.nan)
                t = np.ma.filled(ds["sst"][i].astype(np.float32), np.nan)
                land = ~(np.isfinite(u) & np.isfinite(v))
                u[land] = np.nan; v[land] = np.nan; t[land] = np.nan
                hours[h] = (regrid_axes(u, lats, lons), regrid_axes(v, lats, lons), regrid_axes(t, lats, lons))
            ds.close()
    if time.time() > deadline:
        log("HYCOM: 시간 초과, 받은 만큼만 사용")
    hs = sorted(hours)
    log("HYCOM 받은 시간", len(hs), "개")
    done = []
    for step in range(0, last + 1):
        if step not in hours:
            continue
        win = [hours[h] for h in range(step - 12, step + 13) if h in hours]
        if len(win) < 13:              # 조석 한 주기도 안 되면 건너뜀 (예보 끝부분)
            continue
        U, V, T = hours[step]
        with np.errstate(invalid="ignore"), warnings.catch_warnings():
            warnings.simplefilter("ignore", RuntimeWarning)
            mu = np.nanmean(np.stack([w[0] for w in win]), axis=0)
            mv = np.nanmean(np.stack([w[1] for w in win]), axis=0)
        ok = np.isfinite(U) & np.isfinite(V)
        save_png(os.path.join(outdir, f"ocean_{step:03d}.png"),
                 q8(mu, *RANGES["cur"]), q8(mv, *RANGES["cur"]), q8(T, *RANGES["sst"]), ok)
        save_png(os.path.join(outdir, f"tide_{step:03d}.png"),
                 q8(U - mu, *RANGES["cur"]), q8(V - mv, *RANGES["cur"]),
                 q8(np.hypot(U, V), 0, RANGES["cur"][1]), ok)
        done.append(step)
    log("HYCOM 완료", len(done), "개 시간")
    if len(done) < 24 and OLD_META.get("hycom"):     # 거의 못 받았으면 예전 자료 유지
        log("HYCOM: 받은 자료가 적어 예전 자료 유지")
        shutil.rmtree(outdir, ignore_errors=True)
        return OLD_META.get("hycom")
    res = finish("hycom", rid, done, wave=False)
    if res:
        res["kind"] = "ocean"
        res["tide"] = True
    return res


# ───────────────────────── 메타 관리 ─────────────────────────
OLD_META = {}


def load_old_meta():
    global OLD_META
    p = os.path.join(DATA, "meta.json")
    if os.path.exists(p):
        try:
            OLD_META = json.load(open(p, encoding="utf-8")).get("models", {})
        except Exception:
            OLD_META = {}


def already_have(model, rid):
    m = OLD_META.get(model)
    return bool(m and m.get("run") == rid and m.get("ver") == DATA_VER and
                os.path.isdir(os.path.join(DATA, model, rid)) and
                len(m.get("steps", [])) >= len(MODEL_STEPS[model]) * 0.9)


def keep_meta(model):
    return OLD_META.get(model)


def prepare(model, rid):
    d = os.path.join(DATA, model, rid)
    if os.path.isdir(d):
        shutil.rmtree(d)
    os.makedirs(d, exist_ok=True)
    return d


def finish(model, rid, steps, wave):
    if not steps:
        return OLD_META.get(model)
    mdir = os.path.join(DATA, model)
    old = OLD_META.get(model)
    if (len(steps) < 0.5 * len(MODEL_STEPS.get(model, steps)) and old and old.get("run") != rid
            and os.path.isdir(os.path.join(mdir, old["run"]))):
        log(f"{model}: 새 자료가 절반도 안 돼서 이전 자료 유지")
        shutil.rmtree(os.path.join(mdir, rid), ignore_errors=True)
        return old
    for old in os.listdir(mdir):          # 방금 받은 실행만 남기고 나머지 폴더 삭제
        if old != rid and os.path.isdir(os.path.join(mdir, old)):
            shutil.rmtree(os.path.join(mdir, old), ignore_errors=True)
    t = dt.datetime.strptime(rid, "%Y%m%d%HZ")
    return {"run": rid, "runTime": t.strftime("%Y-%m-%dT%H:00:00Z"),
            "steps": steps, "wave": wave, "cloud": model != "hycom", "atm": model != "hycom",
            "acc": model != "hycom", "ver": DATA_VER,
            "updated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}


# ───────────────────────── main ─────────────────────────
MODELS = {"ecmwf": do_ecmwf, "gfs": do_gfs, "icon": do_icon, "hycom": do_hycom}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", default="ecmwf,gfs,icon,hycom")
    args = ap.parse_args()
    os.makedirs(DATA, exist_ok=True)
    load_old_meta()
    models = dict(OLD_META)
    for name in [m.strip() for m in args.models.split(",") if m.strip()]:
        if out_of_time():
            log(f"{name}: 시간 한도로 건너뜀 (이전 자료 유지)")
            continue
        try:
            res = MODELS[name]()
            if res:
                models[name] = res
        except Exception as e:
            log(f"{name} 실패:", e)
            if OLD_META.get(name):
                models[name] = OLD_META[name]
    # 존재하지 않는 폴더를 가리키는 메타는 제거
    for name in list(models):
        m = models[name]
        if not m or not os.path.isdir(os.path.join(DATA, name, m["run"])):
            models.pop(name, None)
    meta = {
        "grid": {"lat0": LAT0, "lat1": LAT1, "lon0": LON0, "lon1": LON1,
                 "nx": NX, "ny": NY, "res": RES},
        "ranges": RANGES,
        "models": models,
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    with open(os.path.join(DATA, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    log("meta.json 저장:", ", ".join(f"{k}={v['run']}" for k, v in models.items()))
    if not models:
        sys.exit(1)


if __name__ == "__main__":
    main()
