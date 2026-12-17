#!/usr/bin/env python3
"""
국립수산과학원 RISA 실시간 수온 관측소 자료 수집
- RISA 메인 지도(https://www.nifs.go.kr/risa/main.do)가 쓰는 것과 같은 자료를 받아
  site/data/risa.json 으로 저장한다.
- 사용법: python fetch/risa.py
"""
import datetime as dt
import json
import os
import sys
import time

import requests

URL = "https://www.nifs.go.kr/risa/selectMainMiniMap.do"
REFERER = "https://www.nifs.go.kr/risa/actionMainMiniMap.do"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "site", "data", "risa.json")
KST = dt.timezone(dt.timedelta(hours=9))


def num(v):
    try:
        f = float(str(v).strip())
    except (TypeError, ValueError):
        return None
    if f == 0.0 or f < -5 or f > 40:      # 0.0 은 RISA에서도 '점검 중'으로 처리
        return None
    return round(f, 1)


def fetch():
    last = None
    for i in range(4):
        try:
            r = requests.post(URL, data={}, timeout=60, headers={
                "User-Agent": "Mozilla/5.0 (baram-map personal weather map)",
                "X-Requested-With": "XMLHttpRequest",
                "Referer": REFERER,
                "Content-Type": "application/x-www-form-urlencoded",
            })
            r.raise_for_status()
            return r.json()["obsvtrList"]
        except Exception as e:  # noqa
            last = e
            time.sleep(3 + 5 * i)
    raise RuntimeError(f"RISA 자료를 받지 못함: {last}")


def main():
    rows = fetch()
    now = dt.datetime.now(KST)
    out = []
    for x in rows:
        try:
            lat, lon = float(x["lat"]), float(x["lot"])
        except (TypeError, ValueError, KeyError):
            continue
        try:
            t = dt.datetime.strptime(x.get("obsrvnDt", ""), "%Y/%m/%d %H:%M").replace(tzinfo=KST)
        except ValueError:
            t = None
        s, m, d = num(x.get("sTmp")), num(x.get("mTmp")), num(x.get("dTmp"))
        stale = (x.get("rprYn") == "Y" or t is None or (now - t) > dt.timedelta(days=1) or s is None)
        out.append({
            "id": x.get("obsvtrCd"),
            "name": x.get("obsvtrKornNm"),
            "sea": x.get("obsrvnGroupNm"),
            "org": x.get("otsdInstOgdp") or "국립수산과학원",
            "lat": round(lat, 5), "lon": round(lon, 5),
            "time": t.strftime("%Y-%m-%dT%H:%M:00+09:00") if t else None,
            "s": s, "m": m, "d": d,
            "stale": stale,
        })
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"generated": now.strftime("%Y-%m-%dT%H:%M:%S+09:00"),
                   "source": "국립수산과학원 RISA", "stations": out},
                  f, ensure_ascii=False, separators=(",", ":"))
    ok = sum(1 for o in out if not o["stale"])
    print(f"RISA 관측소 {len(out)}곳 저장 (정상 {ok}곳)")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        # 수온 자료가 실패해도 예보 갱신은 계속되도록 0으로 종료
        print("RISA 실패:", e)
        sys.exit(0)
