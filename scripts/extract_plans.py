# -*- coding: utf-8 -*-
"""
Safely extract structured learning plan data from the 4 reference Python scripts
using AST parsing / isolated function extraction (NEVER importing or executing
playwright / PDF rendering).

Generates:
  - src/data/gaoshu.ts
  - src/data/linalg.ts
  - src/data/cet6.ts
  - src/data/wps.ts
"""

from __future__ import annotations

import ast
import datetime
import json
import os
import re
from pathlib import Path
from typing import Any

SCRIPTS_DIR = Path(os.environ.get("PLAN_SCRIPTS_DIR", "./reference_scripts"))
OUT_DIR = Path(__file__).resolve().parent.parent / "src" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

WEEKDAY_MAP = {
    "周一": 0,
    "周二": 1,
    "周三": 2,
    "周四": 3,
    "周五": 4,
    "周六": 5,
    "周日": 6,
}

WEEKDAY_CN = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"]


def parse_weekdays(day_pattern: str) -> list[int]:
    """Parse Chinese weekday pattern like '周一–周三', '周五', '周二 06/15' into [0..6]."""
    # Range like '周一–周三' or '周一-周三'
    m_range = re.search(r"(周[一二三四五六日])\s*[–-]\s*(周[一二三四五六日])", day_pattern)
    if m_range:
        start_wd = WEEKDAY_MAP[m_range.group(1)]
        end_wd = WEEKDAY_MAP[m_range.group(2)]
        return list(range(start_wd, end_wd + 1))

    found = [WEEKDAY_MAP[tok] for tok in re.findall(r"周[一二三四五六日]", day_pattern)]
    if not found:
        raise ValueError(f"Unable to parse weekdays from pattern: {day_pattern!r}")
    return found


def parse_mmdd_range(date_range: str, year: int = 2027) -> tuple[str, str]:
    m = re.match(r"(\d{2})/(\d{2})[–-](\d{2})/(\d{2})", date_range.strip())
    if not m:
        raise ValueError(f"Unexpected date_range format: {date_range!r}")
    m1, d1, m2, d2 = map(int, m.groups())
    return (
        datetime.date(year, m1, d1).isoformat(),
        datetime.date(year, m2, d2).isoformat(),
    )


def parse_day_card_dates(date_str: str, year: int = 2027) -> tuple[str, str | None]:
    # Examples: "01月19日", "02月13日–14日"
    m_range = re.match(r"(\d{2})月(\d{2})日[–-](\d{2})日", date_str.strip())
    if m_range:
        mm, d1, d2 = map(int, m_range.groups())
        return (
            datetime.date(year, mm, d1).isoformat(),
            datetime.date(year, mm, d2).isoformat(),
        )
    m_single = re.match(r"(\d{2})月(\d{2})日", date_str.strip())
    if m_single:
        mm, dd = map(int, m_single.groups())
        return datetime.date(year, mm, dd).isoformat(), None
    raise ValueError(f"Unexpected day_card date_str: {date_str!r}")


def week_code_for_date(date_iso: str) -> str:
    d = datetime.date.fromisoformat(date_iso)
    start = datetime.date(2027, 1, 19)
    # W01 is 2027-01-19..2027-01-24 (6 days), then 7-day weeks starting Mon 2027-01-25
    if d <= datetime.date(2027, 1, 24):
        return "W01"
    w_idx = ((d - datetime.date(2027, 1, 25)).days // 7) + 2
    return f"W{w_idx:02d}"


def strip_inline_html(text: str) -> str:
    return re.sub(r"</?strong>", "", text)


def extract_math_plan(script_path: Path, subject_key: str) -> dict[str, Any]:
    src = script_path.read_text(encoding="utf-8")
    tree = ast.parse(src, filename=str(script_path))

    roadmap_raw: list[tuple[str, str, str, str, str]] = []
    spring_pages_raw: list[Any] = []
    day_cards: list[dict[str, Any]] = []
    direct_week_cards: list[dict[str, Any]] = []

    for node in tree.body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name):
            name = node.targets[0].id
            if name == "roadmap_rows":
                roadmap_raw = ast.literal_eval(node.value)
            elif name == "spring_pages":
                spring_pages_raw = ast.literal_eval(node.value)

    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            if node.func.id == "day_card":
                args = [ast.literal_eval(a) for a in node.args]
                # Signature: (date_str, weekday, tag, title, course, q, must, note, method, duration="", badge_cls="")
                while len(args) < 11:
                    args.append("")
                date_label, weekday, tag, title, course, practice, must, note, method, duration, badge_cls = args[:11]
                start_iso, end_iso = parse_day_card_dates(date_label)
                day_cards.append({
                    "dateStr": start_iso,
                    **({"endDateStr": end_iso} if end_iso else {}),
                    "dateLabel": date_label,
                    "weekday": weekday,
                    "weekCode": week_code_for_date(start_iso),
                    "tag": strip_inline_html(tag),
                    "title": strip_inline_html(title),
                    "course": strip_inline_html(course),
                    "practice": strip_inline_html(practice),
                    "must": strip_inline_html(must),
                    "note": strip_inline_html(note),
                    "method": strip_inline_html(method),
                    "duration": duration,
                    "badgeCls": badge_cls,
                })
            elif node.func.id == "week_mini_card":
                # Skip the loop call week_mini_card(*wc)
                if node.args and isinstance(node.args[0], ast.Starred):
                    continue
                args = [ast.literal_eval(a) for a in node.args]
                wcode, date_range, phase_tag, title, course, practice, sched_rows, checkpoint, parallel_tip = args
                s_iso, e_iso = parse_mmdd_range(date_range)
                direct_week_cards.append({
                    "weekCode": wcode,
                    "dateRange": date_range,
                    "startDate": s_iso,
                    "endDate": e_iso,
                    "phaseTag": phase_tag,
                    "title": title,
                    "course": course,
                    "practice": practice,
                    "scheduleRows": [
                        {
                            "dayPattern": d,
                            "weekdays": parse_weekdays(d),
                            "task": t,
                            "duration": tm,
                        }
                        for d, t, tm in sched_rows
                    ],
                    "checkpoint": checkpoint,
                    "parallelTip": parallel_tip,
                })

    week_cards: list[dict[str, Any]] = []
    for _pnum, _ptitle, _psub, wcards in spring_pages_raw:
        for wc in wcards:
            wcode, date_range, phase_tag, title, course, practice, sched_rows, checkpoint, parallel_tip = wc
            s_iso, e_iso = parse_mmdd_range(date_range)
            week_cards.append({
                "weekCode": wcode,
                "dateRange": date_range,
                "startDate": s_iso,
                "endDate": e_iso,
                "phaseTag": phase_tag,
                "title": title,
                "course": course,
                "practice": practice,
                "scheduleRows": [
                    {
                        "dayPattern": d,
                        "weekdays": parse_weekdays(d),
                        "task": t,
                        "duration": tm,
                    }
                    for d, t, tm in sched_rows
                ],
                "checkpoint": checkpoint,
                "parallelTip": parallel_tip,
            })

    week_cards.extend(direct_week_cards)
    week_cards.sort(key=lambda w: w["startDate"])
    day_cards.sort(key=lambda d: d["dateStr"])

    roadmap = [
        {
            "weekCode": w,
            "dateRange": d,
            "phase": ph,
            "content": content,
            "checkpoint": ck,
        }
        for w, d, ph, content, ck in roadmap_raw
    ]

    # Validate 160-day contiguous coverage (2027-01-19 .. 2027-06-27)
    covered_dates: set[str] = set()
    for dc in day_cards:
        s = datetime.date.fromisoformat(dc["dateStr"])
        e = datetime.date.fromisoformat(dc.get("endDateStr", dc["dateStr"]))
        cur = s
        while cur <= e:
            iso = cur.isoformat()
            assert iso not in covered_dates, f"{subject_key}: duplicate date {iso} in day_cards"
            covered_dates.add(iso)
            cur += datetime.timedelta(days=1)

    for wc in week_cards:
        s = datetime.date.fromisoformat(wc["startDate"])
        e = datetime.date.fromisoformat(wc["endDate"])
        cur = s
        while cur <= e:
            iso = cur.isoformat()
            assert iso not in covered_dates, f"{subject_key}: duplicate date {iso} in week_cards"
            covered_dates.add(iso)
            # Ensure every weekday 0..6 has a matching schedule row
            wd = cur.weekday()
            matches = [r for r in wc["scheduleRows"] if wd in r["weekdays"]]
            assert len(matches) >= 1, f"{subject_key} {wc['weekCode']} missing weekday {wd} ({iso})"
            cur += datetime.timedelta(days=1)

    assert len(roadmap) == 23, f"{subject_key}: expected 23 roadmap weeks, got {len(roadmap)}"
    assert len(day_cards) == 47, f"{subject_key}: expected 47 day cards, got {len(day_cards)}"
    assert len(week_cards) == 16, f"{subject_key}: expected 16 week cards, got {len(week_cards)}"
    assert len(covered_dates) == 160, f"{subject_key}: expected 160 covered days, got {len(covered_dates)}"
    assert min(covered_dates) == "2027-01-19"
    assert max(covered_dates) == "2027-06-27"

    return {
        "roadmap": roadmap,
        "dayCards": day_cards,
        "weekCards": week_cards,
    }


def exec_isolated_build_days(script_path: Path) -> list[dict[str, Any]]:
    """Compile and execute ONLY pure data-building definitions from cet6 / ncre scripts."""
    src = script_path.read_text(encoding="utf-8")
    tree = ast.parse(src, filename=str(script_path))

    allowed_assigns = {"START_DATE", "END_DATE", "WEEKDAY_CN"}
    allowed_funcs = {"fmt_date", "build_days"}

    selected_body: list[ast.stmt] = []
    for node in tree.body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name):
            if node.targets[0].id in allowed_assigns:
                selected_body.append(node)
        elif isinstance(node, ast.FunctionDef) and node.name in allowed_funcs:
            selected_body.append(node)

    mod = ast.Module(body=selected_body, type_ignores=[])
    ast.fix_missing_locations(mod)
    ns: dict[str, Any] = {"datetime": datetime}
    exec(compile(mod, filename=str(script_path), mode="exec"), ns)
    return ns["build_days"]()


def extract_cet6_video_index(script_path: Path) -> dict[str, str]:
    src = script_path.read_text(encoding="utf-8")
    # Match rows inside Page 5 Video Index table
    pairs = re.findall(
        r"<tr><td><strong>([^<]+)</strong></td><td>([^<]+)</td><td>([^<]+)</td></tr>",
        src,
    )
    vid_map: dict[str, str] = {}
    for code, title, usage in pairs:
        if code in {"G0", "L1", "L3", "L4", "L5", "L6", "R1", "R2", "R3", "R4", "W1", "W2", "W3", "W4", "T1", "T2", "T3", "T4", "FL27"}:
            vid_map[code] = f"{title}（{usage}）"
    assert len(vid_map) == 19, f"Expected 19 CET-6 video index entries, got {len(vid_map)}"
    return vid_map


def extract_cet6(script_path: Path) -> dict[str, Any]:
    raw_days = exec_isolated_build_days(script_path)
    vid_map = extract_cet6_video_index(script_path)
    assert len(raw_days) == 145, f"Expected 145 CET-6 days, got {len(raw_days)}"

    days = []
    for r in raw_days:
        vid_code = r["vid"]
        days.append({
            "idx": r["idx"],
            "date": r["date"].isoformat(),
            "dateLabel": r["date_label"].replace("□ ", ""),
            "vid": vid_code,
            "vidDesc": vid_map.get(vid_code, vid_code),
            "task": r["task"],
            "vocab": r["vocab"],
            "out": r["out"],
            "type": r["type"],
        })

    assert days[0]["date"] == "2027-01-19" and days[0]["idx"] == 1
    assert days[-1]["date"] == "2027-06-12" and days[-1]["idx"] == 145
    mock_dates = [d["date"] for d in days if d["type"] == "mock"]
    assert mock_dates == ["2027-02-01", "2027-03-01", "2027-03-29", "2027-04-26", "2027-05-22", "2027-06-05"], mock_dates
    return {"videoIndex": vid_map, "days": days}


def extract_wps(script_path: Path) -> list[dict[str, Any]]:
    raw_days = exec_isolated_build_days(script_path)
    assert len(raw_days) == 68, f"Expected 68 WPS days, got {len(raw_days)}"

    start = datetime.date(2027, 1, 19)
    days = []
    for r in raw_days:
        d = start + datetime.timedelta(days=r["idx"] - 1)
        days.append({
            "idx": r["idx"],
            "date": d.isoformat(),
            "dateLabel": r["date_label"].replace("□ ", ""),
            "tag": r["tag"],
            "res": r["res"],
            "task": r["task"],
            "out": r["out"],
            "type": r["type"],
        })

    assert days[0]["date"] == "2027-01-19" and days[0]["idx"] == 1
    assert days[-1]["date"] == "2027-03-27" and days[-1]["idx"] == 68
    mock_dates = [d["date"] for d in days if d["type"] == "mock"]
    assert mock_dates == ["2027-02-15", "2027-03-01", "2027-03-08", "2027-03-15", "2027-03-22"], mock_dates
    return days


def write_ts(filename: str, content: str) -> None:
    target = OUT_DIR / filename
    target.write_text(content, encoding="utf-8")
    print(f"Wrote {target} ({target.stat().st_size} bytes)")


def main() -> None:
    gaoshu = extract_math_plan(SCRIPTS_DIR / "generate_plan_pdf.py", "gaoshu")
    linalg = extract_math_plan(SCRIPTS_DIR / "generate_linalg_pdf.py", "linalg")
    cet6 = extract_cet6(SCRIPTS_DIR / "generate_cet6_pdf.py")
    wps = extract_wps(SCRIPTS_DIR / "generate_ncre_pdf.py")

    write_ts(
        "gaoshu.ts",
        "// Auto-generated by scripts/extract_plans.py from generate_plan_pdf.py\n"
        "import type { MathDayDetail, MathRoadmapWeek, MathWeekDetail } from '../types/plan';\n\n"
        f"export const GAOSHU_ROADMAP: MathRoadmapWeek[] = {json.dumps(gaoshu['roadmap'], ensure_ascii=False, indent=2)};\n\n"
        f"export const GAOSHU_DAY_CARDS: MathDayDetail[] = {json.dumps(gaoshu['dayCards'], ensure_ascii=False, indent=2)};\n\n"
        f"export const GAOSHU_WEEK_CARDS: MathWeekDetail[] = {json.dumps(gaoshu['weekCards'], ensure_ascii=False, indent=2)};\n",
    )

    write_ts(
        "linalg.ts",
        "// Auto-generated by scripts/extract_plans.py from generate_linalg_pdf.py\n"
        "import type { MathDayDetail, MathRoadmapWeek, MathWeekDetail } from '../types/plan';\n\n"
        f"export const LINALG_ROADMAP: MathRoadmapWeek[] = {json.dumps(linalg['roadmap'], ensure_ascii=False, indent=2)};\n\n"
        f"export const LINALG_DAY_CARDS: MathDayDetail[] = {json.dumps(linalg['dayCards'], ensure_ascii=False, indent=2)};\n\n"
        f"export const LINALG_WEEK_CARDS: MathWeekDetail[] = {json.dumps(linalg['weekCards'], ensure_ascii=False, indent=2)};\n",
    )

    write_ts(
        "cet6.ts",
        "// Auto-generated by scripts/extract_plans.py from generate_cet6_pdf.py\n"
        "import type { Cet6DayRecord } from '../types/plan';\n\n"
        f"export const CET6_VIDEO_INDEX: Record<string, string> = {json.dumps(cet6['videoIndex'], ensure_ascii=False, indent=2)};\n\n"
        f"export const CET6_DAYS: Cet6DayRecord[] = {json.dumps(cet6['days'], ensure_ascii=False, indent=2)};\n",
    )

    write_ts(
        "wps.ts",
        "// Auto-generated by scripts/extract_plans.py from generate_ncre_pdf.py\n"
        "import type { WpsDayRecord } from '../types/plan';\n\n"
        f"export const WPS_DAYS: WpsDayRecord[] = {json.dumps(wps, ensure_ascii=False, indent=2)};\n",
    )

    print("All 4 plans extracted & verified successfully!")


if __name__ == "__main__":
    main()
