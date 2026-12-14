"""
Daily OpenDART Batch Sync Script
- Fetches official financials (fnlttSinglAcnt.json) and latest annual report info (list.json)
  for the 20 core companies (KOSPI Top 10 + KOSDAQ Top 10).
- Computes deterministic YoY growth rates, operating margins (%p), and turnaround/deficit flags.
- Writes Single Source of Truth JSON to frontend/src/data/syncedDartData.json.
"""

import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
LISTED_PATH = ROOT_DIR / "frontend" / "src" / "data" / "listedCompanies.json"
OUTPUT_PATH = ROOT_DIR / "frontend" / "src" / "data" / "syncedDartData.json"

CORE_COMPANIES = [
    # KOSPI 10
    {"market": "kospi", "rank": 1, "name": "삼성전자", "code": "005930"},
    {"market": "kospi", "rank": 2, "name": "SK하이닉스", "code": "000660"},
    {"market": "kospi", "rank": 3, "name": "SK스퀘어", "code": "402340"},
    {"market": "kospi", "rank": 4, "name": "LG에너지솔루션", "code": "373220"},
    {"market": "kospi", "rank": 5, "name": "삼성전기", "code": "009150"},
    {"market": "kospi", "rank": 6, "name": "삼성바이오로직스", "code": "207940"},
    {"market": "kospi", "rank": 7, "name": "현대차", "code": "005380"},
    {"market": "kospi", "rank": 8, "name": "셀트리온", "code": "068270"},
    {"market": "kospi", "rank": 9, "name": "삼성물산", "code": "028260"},
    {"market": "kospi", "rank": 10, "name": "기아", "code": "000270"},
    # KOSDAQ 10
    {"market": "kosdaq", "rank": 1, "name": "알테오젠", "code": "196170"},
    {"market": "kosdaq", "rank": 2, "name": "에코프로", "code": "086520"},
    {"market": "kosdaq", "rank": 3, "name": "에코프로비엠", "code": "247540"},
    {"market": "kosdaq", "rank": 4, "name": "레인보우로보틱스", "code": "277810"},
    {"market": "kosdaq", "rank": 5, "name": "주성엔지니어링", "code": "036930"},
    {"market": "kosdaq", "rank": 6, "name": "심텍", "code": "222800"},
    {"market": "kosdaq", "rank": 7, "name": "이오테크닉스", "code": "039030"},
    {"market": "kosdaq", "rank": 8, "name": "삼천당제약", "code": "000250"},
    {"market": "kosdaq", "rank": 9, "name": "HLB", "code": "028300"},
    {"market": "kosdaq", "rank": 10, "name": "리노공업", "code": "058470"},
]


def clean_num(val_str) -> int:
    if not val_str or val_str == "-":
        return 0
    try:
        return int(str(val_str).replace(",", "").strip())
    except ValueError:
        return 0


def calc_growth(curr: int, prior: int) -> float:
    if prior == 0:
        return 0.0
    return round(((curr - prior) / abs(prior)) * 100, 2)


def fetch_json(url: str, timeout: int = 12):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_financials(api_key: str, corp_code: str, year: int):
    url = (
        f"https://opendart.fss.or.kr/api/fnlttSinglAcnt.json"
        f"?crtfc_key={api_key}&corp_code={corp_code}&bsns_year={year}&reprt_code=11011"
    )
    data = fetch_json(url)
    if data.get("status") != "000" or not data.get("list"):
        return None

    rows = data["list"]
    cfs_rows = [r for r in rows if r.get("fs_div") == "CFS"]
    target_rows = cfs_rows if cfs_rows else rows
    fs_div = "CFS" if cfs_rows else "OFS"

    rev_c = rev_p = op_c = op_p = np_c = np_p = 0
    int_inc_c = int_inc_p = 0
    revenue_label = "매출액"
    is_financial = False

    for r in target_rows:
        nm = (r.get("account_nm") or "").strip()
        th = clean_num(r.get("thstrm_amount"))
        fr = clean_num(r.get("frmtrm_amount"))

        if ("매출액" in nm or "수익(매출액)" in nm or nm == "영업수익") and rev_c == 0:
            rev_c, rev_p = th, fr
        elif nm == "이자수익" and int_inc_c == 0:
            int_inc_c, int_inc_p = th, fr
        elif "영업이익" in nm and op_c == 0:
            op_c, op_p = th, fr
        elif "당기순이익" in nm and np_c == 0:
            np_c, np_p = th, fr

    if rev_c == 0 and int_inc_c != 0:
        rev_c, rev_p = int_inc_c, int_inc_p
        revenue_label = "이자수익"
        is_financial = True

    if rev_c == 0 and op_c == 0:
        return None

    rev_g = calc_growth(rev_c, rev_p)
    op_g = calc_growth(op_c, op_p)
    np_g = calc_growth(np_c, np_p)

    opm_c = round((op_c / rev_c) * 100, 2) if rev_c > 0 else 0.0
    opm_p = round((op_p / rev_p) * 100, 2) if rev_p > 0 else 0.0
    opm_diff = round(opm_c - opm_p, 2)

    # Display formatting for cards/tables
    rev_disp = f"{'+' if rev_g > 0 else ''}{rev_g:.1f}%" if rev_p > 0 else "확인 중"
    rev_dir = 1 if rev_g > 0 else (-1 if rev_g < 0 else 0)

    if op_p < 0 and op_c >= 0:
        op_disp, op_dir = "흑자전환", 1
        mg_disp, mg_dir = "전기 적자", 0
    elif op_p >= 0 and op_c < 0:
        op_disp, op_dir = "적자전환", -1
        mg_disp, mg_dir = "적자전환", -1
    elif op_p < 0 and op_c < 0:
        op_disp = "적자확대" if op_c < op_p else "적자지속"
        op_dir = -1
        mg_disp, mg_dir = "적자지속", -1
    else:
        op_disp = f"{'+' if op_g > 0 else ''}{op_g:.1f}%"
        op_dir = 1 if op_g > 0 else (-1 if op_g < 0 else 0)
        mg_disp = f"{'+' if opm_diff > 0 else ''}{opm_diff:.1f}%p"
        mg_dir = 1 if opm_diff > 0 else (-1 if opm_diff < 0 else 0)

    return {
        "bsns_year": year,
        "corp_code": corp_code,
        "fs_div": fs_div,
        "revenue_label": revenue_label,
        "is_financial": is_financial,
        "revenue": {"current": rev_c, "prior": rev_p, "growth_rate": rev_g},
        "operating_profit": {"current": op_c, "prior": op_p, "growth_rate": op_g},
        "net_profit": {"current": np_c, "prior": np_p, "growth_rate": np_g},
        "operating_margin": {"current": opm_c, "prior": opm_p, "diff_pp": opm_diff},
        "display": {
            "rev": rev_disp,
            "revD": rev_dir,
            "op": op_disp,
            "opD": op_dir,
            "mg": mg_disp,
            "mgD": mg_dir,
        },
    }


def fetch_filing_info(api_key: str, corp_code: str, year: int):
    try:
        url = (
            f"https://opendart.fss.or.kr/api/list.json"
            f"?crtfc_key={api_key}&corp_code={corp_code}&bgn_de={year}0101&pblntf_ty=A"
        )
        data = fetch_json(url, timeout=10)
        if data.get("status") != "000" or not data.get("list"):
            return None
        for item in data["list"]:
            if "사업보고서" in (item.get("report_nm") or ""):
                return {
                    "rcept_no": item.get("rcept_no"),
                    "report_nm": item.get("report_nm"),
                    "rcept_dt": item.get("rcept_dt"),
                }
        first = data["list"][0]
        return {
            "rcept_no": first.get("rcept_no"),
            "report_nm": first.get("report_nm"),
            "rcept_dt": first.get("rcept_dt"),
        }
    except Exception:
        return None


def main():
    api_key = os.getenv("OPENDART_API_KEY", "").strip()
    if not api_key:
        print("ERROR: OPENDART_API_KEY environment variable is required.", file=sys.stderr)
        sys.exit(1)

    with open(LISTED_PATH, "r", encoding="utf-8") as f:
        listed = json.load(f)
    code_to_corp = {c.get("code") or c.get("stock_code"): c.get("corp") or c.get("corp_code") for c in listed}

    # Load previous synced data for graceful fallback on individual failures
    prev_companies = {}
    if OUTPUT_PATH.exists():
        try:
            prev_companies = json.loads(OUTPUT_PATH.read_text(encoding="utf-8")).get("companies", {})
        except Exception:
            prev_companies = {}

    kst = timezone(timedelta(hours=9))
    now_kst = datetime.now(kst)
    results = {}
    success_count = 0

    for item in CORE_COMPANIES:
        code = item["code"]
        name = item["name"]
        corp_code = code_to_corp.get(code)
        if not corp_code:
            print(f"[SKIP] {name} ({code}): corp_code not found")
            continue

        fin = None
        actual_year = 2025
        for yr in (2025, 2024):
            try:
                fin = fetch_financials(api_key, corp_code, yr)
                if fin:
                    actual_year = yr
                    break
            except Exception as e:
                print(f"[WARN] {name} ({yr}) fetch error: {e}")

        if fin:
            filing = fetch_filing_info(api_key, corp_code, actual_year)
            results[code] = {
                "name": name,
                "code": code,
                "corp_code": corp_code,
                "market": item["market"],
                "rank": item["rank"],
                "year": actual_year,
                "financials": fin,
                "filing_info": filing or {"rcept_no": None, "report_nm": f"FY{actual_year} 사업보고서"},
            }
            success_count += 1
            print(f"[OK] {name} ({code}) FY{actual_year}: rev={fin['display']['rev']}, op={fin['display']['op']}, mg={fin['display']['mg']}")
        elif code in prev_companies:
            results[code] = prev_companies[code]
            print(f"[FALLBACK] {name} ({code}): kept previous synced record")
        else:
            print(f"[FAIL] {name} ({code}): no data available")

        time.sleep(0.2)

    payload = {
        "updated_at": now_kst.strftime("%Y-%m-%d %H:%M KST"),
        "updated_mmdd": int(now_kst.strftime("%m%d")),
        "source": "OpenDART Daily Batch Sync (GitHub Actions)",
        "total_synced": success_count,
        "companies": results,
    }

    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSynced {success_count}/{len(CORE_COMPANIES)} companies -> {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
