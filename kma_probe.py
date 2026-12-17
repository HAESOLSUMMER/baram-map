#!/usr/bin/env python3
"""
기상청 API허브 KIM 모델 자료 확인용 스크립트 (내 PC에서 한 번만 실행)

  1) https://apihub.kma.go.kr 가입 → 수치모델 API 활용신청 → 인증키 발급
  2) pip install requests eccodes
  3) python kma_probe.py 내인증키

실행하면 kma_probe_out/report.txt 가 만들어집니다.
그 파일 내용을 Claude에게 붙여 주면 KMA 모델을 지도에 연결해 드립니다.
(리포트에는 인증키가 '****'로 가려져서 들어갑니다)
"""
import datetime as dt
import os
import sys

import requests

KEY = (sys.argv[1] if len(sys.argv) > 1 else os.environ.get("KMA_AUTH_KEY", "")).strip()
if not KEY:
    sys.exit("사용법: python kma_probe.py 인증키")

OUT = "kma_probe_out"
os.makedirs(OUT, exist_ok=True)
report = open(os.path.join(OUT, "report.txt"), "w", encoding="utf-8")


def say(*a):
    s = " ".join(str(x) for x in a).replace(KEY, "****")
    print(s)
    report.write(s + "\n")


def runs():
    now = dt.datetime.utcnow() - dt.timedelta(hours=7)
    t = now.replace(hour=0 if now.hour < 12 else 12, minute=0, second=0, microsecond=0)
    return [t, t - dt.timedelta(hours=12)]


BASE = "https://apihub.kma.go.kr/api/typ06"

for t in runs():
    tm10, tm12 = t.strftime("%Y%m%d%H"), t.strftime("%Y%m%d%H%M")
    say("=" * 70)
    say("기준시각(UTC):", tm10)
    for nwp in ("r030", "g128"):
        for sel in ("model", "mode"):
            url = (f"{BASE}/cgi-bin/url/nph-nwp_header?{sel}=kim&nwp={nwp}&sub=unis"
                   f"&tmfc={tm12}&ef=24&help=1&authKey={KEY}")
            try:
                r = requests.get(url, timeout=60)
                txt = r.content.decode("euc-kr", errors="replace")
                say(f"\n--- header {nwp} ({sel}=kim) HTTP {r.status_code} ---")
                say(txt[:6000])
                if r.ok and "MESSAGE COUNT" in txt:
                    break
            except Exception as e:
                say("header 오류:", e)

    for nwp in ("r030",):
        url = (f"{BASE}/url/nwp_vars_down.php?nwp={nwp}&sub=unis&tmfc={tm10}&ef=24"
               f"&dataType=GRIB&authKey={KEY}")
        say(f"\n--- GRIB 다운로드 시도 {nwp} unis ef=24 ---")
        try:
            r = requests.get(url, timeout=300)
            say("HTTP", r.status_code, "크기", len(r.content), "앞부분", r.content[:120])
            if r.ok and r.content[:4] == b"GRIB":
                path = os.path.join(OUT, f"{nwp}_{tm10}_unis_h024.grib2")
                open(path, "wb").write(r.content)
                try:
                    import eccodes
                    with open(path, "rb") as f:
                        n = 0
                        while True:
                            g = eccodes.codes_grib_new_from_file(f)
                            if g is None:
                                break
                            n += 1
                            info = []
                            for k in ("shortName", "name", "typeOfLevel", "level", "stepType",
                                      "stepRange", "gridType", "Ni", "Nj", "Nx", "Ny",
                                      "discipline", "parameterCategory", "parameterNumber"):
                                try:
                                    info.append(f"{k}={eccodes.codes_get(g, k)}")
                                except Exception:
                                    pass
                            say(n, " ".join(info))
                            eccodes.codes_release(g)
                except ImportError:
                    say("eccodes 가 없어서 내용은 못 읽음 (pip install eccodes)")
                say("\n성공! 이 리포트를 Claude에게 보내 주세요.")
                report.close()
                sys.exit(0)
        except Exception as e:
            say("다운로드 오류:", e)

say("\nGRIB 다운로드는 실패했어요. 위 내용 그대로 Claude에게 보내 주세요.")
report.close()
