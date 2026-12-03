#!/usr/bin/env python3
"""Turn the big public internship lists into Conquer job rows.

Sources (the same daily-updated data files AutoInternshipClaude reads, MIT, (c) 2026 Thang Phung):
  - SimplifyJobs/Summer2027-Internships  .github/scripts/listings.json
  - vanshb03/Summer2027-Internships      .github/scripts/listings.json
A job on both lists is kept once (SimplifyJobs first).

Keeps: active + visible, a current term (not one that has already ended), at least one U.S. or remote
location, posted in the last MAX_DAYS days, not a LinkedIn link (those need a sign-in and break often).

Usage:
  python3 scripts/import_lists.py beta/lists_snapshot.js            # download, write the JS file
  python3 scripts/import_lists.py beta/lists_snapshot.js --cache /tmp/lists   # reuse simplify.json / vansh.json there
Writes `window.CONQUER_LISTS_DATE` and `window.CONQUER_LISTS` (rows, see ROW below). Prints a JSON summary.
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.request

SOURCES = [
    ("Simplify", "simplify.json",
     "https://raw.githubusercontent.com/SimplifyJobs/Summer2027-Internships/dev/.github/scripts/listings.json"),
    ("vanshb03", "vansh.json",
     "https://raw.githubusercontent.com/vanshb03/Summer2027-Internships/dev/.github/scripts/listings.json"),
]
MAX_DAYS = 75
MAX_ROWS = 4000
# ROW: [id, title, company, location, term, postedDay (days since 1970), url, category, otherLocations]

US_STATES = set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND "
                "OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR".split())
SHORT = {"nyc": "New York, NY", "new york city": "New York, NY", "sf": "San Francisco, CA", "bay area": "San Francisco, CA",
         "sf bay area": "San Francisco, CA", "south sf": "South San Francisco, CA", "la": "Los Angeles, CA", "dc": "Washington, DC", "washington dc": "Washington, DC",
         "washington, d.c.": "Washington, DC", "remote": "Remote", "remote in usa": "Remote", "remote, us": "Remote",
         "remote us": "Remote", "united states": "Remote (US)", "usa": "Remote (US)", "us": "Remote (US)"}
NON_US = re.compile(r"\b(canada|uk|united kingdom|london|toronto|vancouver|montreal|ontario|quebec|british columbia|"
                    r"india|bangalore|bengaluru|hyderabad|germany|berlin|munich|france|paris|ireland|dublin|singapore|"
                    r"japan|tokyo|china|shanghai|beijing|hong kong|taiwan|israel|tel aviv|netherlands|amsterdam|"
                    r"switzerland|zurich|poland|warsaw|spain|madrid|mexico|brazil|australia|sydney|korea|seoul|"
                    r"sweden|stockholm|denmark|copenhagen|italy|milan|romania|czech|prague|portugal|lisbon|"
                    r"belgium|brussels|hungary|budapest|austria|vienna|finland|norway|greece|turkey|argentina|chile|colombia|costa rica|"
                    r"philippines|vietnam|malaysia|indonesia|uae|dubai|south africa|egypt|nigeria|kenya|"
                    r"[a-z]+, (on|bc|qc|ab|mb|ns)$)\b", re.I)


def fetch(name, url, cache):
    path = os.path.join(cache, name) if cache else None
    if path and os.path.exists(path):
        return json.load(open(path, encoding="utf-8"))
    with urllib.request.urlopen(url, timeout=60) as r:
        data = r.read()
    if path:
        os.makedirs(cache, exist_ok=True)
        open(path, "wb").write(data)
    return json.loads(data)


def place(loc):
    """A U.S. location in 'City, ST' form, 'Remote', or None for a place outside the U.S."""
    s = re.sub(r"\s+", " ", str(loc or "")).strip()
    if not s:
        return None
    low = s.lower()
    if low in SHORT:
        return SHORT[low]
    if NON_US.search(low) and not re.search(r"\b(usa|us|united states)\b", low):
        return None
    if "remote" in low:
        return "Remote"
    m = re.match(r"^(.+?),\s*([A-Za-z]{2})(?:,?\s*(?:usa|us|united states))?$", s, re.I)
    if m and m.group(2).upper() in US_STATES:
        return f"{m.group(1).strip()}, {m.group(2).upper()}"
    m = re.match(r"^(.+?),\s*(?:usa|us|united states)$", s, re.I)
    if m:
        return m.group(1).strip()
    return s  # unknown form (a bare city): keep it; the app's map resolves what it can


def term_ok(terms, today):
    """True when a term listed is still to come (or none is listed)."""
    if not terms:
        return True
    for t in terms:
        m = re.search(r"(spring|summer|fall|winter)\s*(\d{4})", str(t), re.I)
        if not m:
            return True
        season, year = m.group(1).lower(), int(m.group(2))
        end_month = {"winter": 2, "spring": 5, "summer": 8, "fall": 12}[season]
        if dt.date(year, end_month, 28) >= today:
            return True
    return False


def norm_key(company, title):
    k = lambda s: re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()
    return k(company) + "|" + re.sub(r"\b(intern(ship)?|summer|fall|spring|winter|20\d\d|co-?op)\b", "", k(title)).strip()


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    out_path = sys.argv[1]
    cache = sys.argv[sys.argv.index("--cache") + 1] if "--cache" in sys.argv else None
    today = dt.date.today()
    today_day = (today - dt.date(1970, 1, 1)).days
    rows, seen, counts = [], set(), {}
    for label, cache_name, url in SOURCES:
        try:
            data = fetch(cache_name, url, cache)
        except Exception as e:  # one list failing should not stop the other
            counts[label] = f"error: {e}"
            continue
        kept = 0
        for x in data:
            if not x.get("active") or not x.get("is_visible", True):
                continue
            link = x.get("url") or ""
            if not link.startswith("http") or "linkedin.com" in link:
                continue
            posted = int((x.get("date_posted") or 0) // 86400)
            if today_day - posted > MAX_DAYS:
                continue
            terms = x.get("terms") or ([x["season"]] if x.get("season") else [])
            if not term_ok(terms, today):
                continue
            places = []
            for p in x.get("locations") or []:
                q = place(p)
                if q and q not in places:
                    places.append(q)
            if not places:
                continue
            key = norm_key(x.get("company_name"), x.get("title"))
            if key in seen:
                continue
            seen.add(key)
            terms = [t for t in terms if re.search(r"\d{4}", str(t))]
            term = next((t for t in terms if term_ok([t], today)), "")
            rid = ("sj-" if label == "Simplify" else "vb-") + re.sub(r"[^a-z0-9]", "", str(x.get("id", "")).lower())[:14]
            rows.append([rid, x.get("title", "").strip(), x.get("company_name", "").strip(), places[0], term, posted,
                         link, x.get("category") or "", places[1:6]])
            kept += 1
        counts[label] = kept
    rows.sort(key=lambda r: -r[5])
    rows = rows[:MAX_ROWS]
    head = ("// Internships from the public SimplifyJobs and vanshb03 Summer 2027 lists (the sources AutoInternshipClaude uses).\n"
            "// Built by scripts/import_lists.py. Do not edit by hand.\n"
            "// Row: [id, title, company, location, term, postedDay, url, category, otherLocations]\n")
    body = (f"window.CONQUER_LISTS_DATE = {json.dumps(today.isoformat())};\n"
            "window.CONQUER_LISTS = [\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n];\n")
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    open(out_path, "w", encoding="utf-8").write(head + body)
    print(json.dumps({"ok": True, "rows": len(rows), "per_source": counts, "bytes": len(head) + len(body),
                      "file": out_path}))


if __name__ == "__main__":
    main()
