"""Merge the new nationwide collection (data/raw.tsv) with the existing snapshot rows
and write feed_snapshot.js.  Raw line: title|company|location|pay|posted ISO|code-or-url|tag"""
import json, re, sys, datetime, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SNAP = datetime.date(2026, 12, 1)

def old_rows():
    s = (ROOT / "data/feed_snapshot_orig.js").read_text()
    body = s.split("window.CONQUER_SNAPSHOT = ", 1)[1].rstrip().rstrip(";")
    return json.loads(body)

def hourly(pay):
    p = pay.replace(",", "")
    nums = [float(x) for x in re.findall(r"\d+(?:\.\d+)?", p)]
    if not nums:
        return ""
    if "year" in p:
        if nums[0] > 70000:      # Indeed's full-time estimates, not intern pay
            return ""
        nums = [n / 2080 for n in nums]
    elif "month" in p:
        nums = [n / 173 for n in nums]
    nums = [round(n) for n in nums]
    return f"${nums[0]}–{nums[1]}/hr" if len(nums) > 1 and nums[1] != nums[0] else f"${nums[0]}/hr"

def term_of(t):
    t = t.lower()
    out = [x for x in ("spring 2027", "summer 2027", "fall 2027") if x in t]
    if not out and "summer" in t:
        out = ["summer 2027"]
    if "winter/spring 2027" in t or "winter-summer 2027" in t:
        out = ["spring 2027", "summer 2027"]
    return ", ".join(x.title() for x in out) or "Not specified"

def summary(title, company, loc, term):
    kind = "co-op" if re.search(r"co-?op", title, re.I) else "internship"
    when = f"{term} " if term != "Not specified" else ""
    t = f"{when}{kind} with {company} in {loc}. Open the listing for duties and requirements."
    return t[0].upper() + t[1:]

def main():
    rows, seen = [], set()
    for ln in (ROOT / "data/raw.tsv").read_text().splitlines():
        if not ln.strip():
            continue
        title, company, loc, pay, posted, code, tag = (ln.split("|") + [""] * 7)[:7]
        key = (company.lower(), re.sub(r"\W+", "", title.lower()), loc.lower())
        if key in seen:
            continue
        seen.add(key)
        url = code if code.startswith("http") else f"https://to.indeed.com/{code}"
        source = "Indeed" if "indeed" in url else "ZipRecruiter" if "ziprecruiter" in url else "Company site"
        d = datetime.date.fromisoformat(posted)
        term = term_of(title)
        rid = ("in-" + code) if not code.startswith("http") else "cs-" + re.sub(r"\W", "", url)[-14:]
        rows.append([rid, title, company, loc, hourly(pay), source, d.strftime("%b %-d, %Y"), (SNAP - d).days,
                     url, "", summary(title, company, loc, term), term])
    old = old_rows()
    for r in old:
        key = (r[2].lower(), re.sub(r"\W+", "", r[1].lower()), r[3].lower())
        if key not in seen:
            seen.add(key)
            rows.append(r)
    out = ["// Snapshot of internships for Conquer testers (collected 2026-12-01 across US metros, all STEM + health majors).",
           "// Signed-in testers also get the daily refreshed feed from the artifact database (feed/current).",
           "// Row: [id, title, company, location, pay, source, posted, daysAtSnapshot, url, industry, summary, term]",
           'window.CONQUER_SNAPSHOT_DATE = "2026-12-01";',
           "window.CONQUER_SNAPSHOT = ["]
    out += [json.dumps(r, ensure_ascii=False) + "," for r in rows]
    out[-1] = out[-1].rstrip(",")
    out.append("];")
    (ROOT / "beta/feed_snapshot.js").write_text("\n".join(out) + "\n")
    states = {r[3].split(",")[-1].strip()[:2] for r in rows}
    print(len(rows), "jobs,", len(states), "states")

if __name__ == "__main__":
    main()
