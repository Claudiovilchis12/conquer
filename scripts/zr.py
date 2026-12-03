import sys, base64, re, urllib.parse
for tok in sys.stdin.read().split():
    t = urllib.parse.unquote(tok)
    raw = base64.urlsafe_b64decode(t + "=" * (-len(t) % 4))
    m = re.search(rb"https?://[\x21-\x7e]+", raw)
    u = m.group(0).decode() if m else ""
    u = re.sub(r"[?&](utm_source|source|iis|iisn|src)=[^&#]*", "", u)
    print(u)
