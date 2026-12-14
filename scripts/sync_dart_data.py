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


def extract_year_accounts(rows):
    """Extract 당기(thstrm), 전기(frmtrm), 전전기(bfefrmtrm) revenue/op/np from OpenDART rows."""
    cfs_rows = [r for r in rows if r.get("fs_div") == "CFS"]
    target_rows = cfs_rows if cfs_rows else rows
    fs_div = "CFS" if cfs_rows else "OFS"

    rev = [0, 0, 0]
    int_inc = [0, 0, 0]
    op = [0, 0, 0]
    np_ = [0, 0, 0]

    for r in target_rows:
        nm = (r.get("account_nm") or "").strip()
        vals = [
            clean_num(r.get("thstrm_amount")),
            clean_num(r.get("frmtrm_amount")),
            clean_num(r.get("bfefrmtrm_amount")),
        ]
        if ("매출액" in nm or "수익(매출액)" in nm or nm == "영업수익") and rev[0] == 0:
            rev = vals
        elif nm == "이자수익" and int_inc[0] == 0:
            int_inc = vals
        elif "영업이익" in nm and op[0] == 0:
            op = vals
        elif "당기순이익" in nm and np_[0] == 0:
            np_ = vals

    revenue_label = "매출액"
    is_financial = False
    if rev[0] == 0 and int_inc[0] != 0:
        rev = int_inc
        revenue_label = "이자수익"
        is_financial = True

    return {
        "fs_div": fs_div,
        "revenue_label": revenue_label,
        "is_financial": is_financial,
        "rev": rev,
        "op": op,
        "np": np_,
    }


def fetch_raw_year(api_key: str, corp_code: str, year: int):
    url = (
        f"https://opendart.fss.or.kr/api/fnlttSinglAcnt.json"
        f"?crtfc_key={api_key}&corp_code={corp_code}&bsns_year={year}&reprt_code=11011"
    )
    data = fetch_json(url)
    if data.get("status") != "000" or not data.get("list"):
        return None
    parsed = extract_year_accounts(data["list"])
    if parsed["rev"][0] == 0 and parsed["op"][0] == 0:
        return None
    return parsed


def fetch_5year_history(api_key: str, corp_code: str, latest_year: int, latest_parsed: dict):
    """Build real 5-year OpenDART history (latest_year-4 .. latest_year) with just 1 extra call."""
    by_year = {}
    # From latest_year call: (latest_year, latest_year-1, latest_year-2)
    for idx, yr in enumerate((latest_year, latest_year - 1, latest_year - 2)):
        r_v, o_v, n_v = latest_parsed["rev"][idx], latest_parsed["op"][idx], latest_parsed["np"][idx]
        if r_v != 0 or o_v != 0:
            by_year[yr] = {"revenue": r_v, "operating_profit": o_v, "net_profit": n_v}

    # Fetch older window (latest_year - 3) to get latest_year-3, latest_year-4, latest_year-5
    older_base = latest_year - 3
    try:
        older = fetch_raw_year(api_key, corp_code, older_base)
        if older:
            for idx, yr in enumerate((older_base, older_base - 1, older_base - 2)):
                r_v, o_v, n_v = older["rev"][idx], older["op"][idx], older["np"][idx]
                if yr not in by_year and (r_v != 0 or o_v != 0):
                    by_year[yr] = {"revenue": r_v, "operating_profit": o_v, "net_profit": n_v}
    except Exception:
        pass

    target_years = list(range(latest_year - 4, latest_year + 1))
    history = []
    for yr in target_years:
        cur = by_year.get(yr)
        if not cur:
            continue
        prev = by_year.get(yr - 1)
        rev_c = cur["revenue"]
        op_c = cur["operating_profit"]
        np_c = cur["net_profit"]
        opm_c = round((op_c / rev_c) * 100, 2) if rev_c > 0 else 0.0

        rev_g = calc_growth(rev_c, prev["revenue"]) if prev and prev["revenue"] != 0 else None
        opm_p = round((prev["operating_profit"] / prev["revenue"]) * 100, 2) if prev and prev["revenue"] > 0 else None
        opm_diff = round(opm_c - opm_p, 2) if opm_p is not None else None

        history.append({
            "year": yr,
            "revenue": rev_c,
            "operating_profit": op_c,
            "net_profit": np_c,
            "operating_margin": opm_c,
            "rev_growth": rev_g,
            "margin_diff": opm_diff,
        })
    return history


def build_financials_summary(corp_code: str, year: int, parsed: dict):
    rev_c, rev_p = parsed["rev"][0], parsed["rev"][1]
    op_c, op_p = parsed["op"][0], parsed["op"][1]
    np_c, np_p = parsed["np"][0], parsed["np"][1]

    rev_g = calc_growth(rev_c, rev_p)
    op_g = calc_growth(op_c, op_p)
    np_g = calc_growth(np_c, np_p)

    opm_c = round((op_c / rev_c) * 100, 2) if rev_c > 0 else 0.0
    opm_p = round((op_p / rev_p) * 100, 2) if rev_p > 0 else 0.0
    opm_diff = round(opm_c - opm_p, 2)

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
        "fs_div": parsed["fs_div"],
        "revenue_label": parsed["revenue_label"],
        "is_financial": parsed["is_financial"],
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

        parsed = None
        actual_year = 2025
        for yr in (2025, 2024):
            try:
                parsed = fetch_raw_year(api_key, corp_code, yr)
                if parsed:
                    actual_year = yr
                    break
            except Exception as e:
                print(f"[WARN] {name} ({yr}) fetch error: {e}")

        if parsed:
            fin = build_financials_summary(corp_code, actual_year, parsed)
            history_5y = fetch_5year_history(api_key, corp_code, actual_year, parsed)
            filing = fetch_filing_info(api_key, corp_code, actual_year)
            results[code] = {
                "name": name,
                "code": code,
                "corp_code": corp_code,
                "market": item["market"],
                "rank": item["rank"],
                "year": actual_year,
                "financials": fin,
                "history_5y": history_5y,
                "filing_info": filing or {"rcept_no": None, "report_nm": f"FY{actual_year} 사업보고서"},
            }
            success_count += 1
            print(f"[OK] {name} ({code}) FY{actual_year}: {len(history_5y)}y synced | rev={fin['display']['rev']}, op={fin['display']['op']}, mg={fin['display']['mg']}")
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
