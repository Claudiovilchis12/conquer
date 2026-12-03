"""Inline the Conquer tester app (beta/) into one HTML page for the Claude artifact host.
Usage: python3 scripts/build_beta.py beta dist/conquer-beta.html   (publish it with beta/pdf/ alongside)"""
import base64, re, sys, pathlib
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
html = (src / "index.html").read_text()
css = (src / "styles.css").read_text() + "\n" + (src / "onboarding.css").read_text()
icon = "data:image/svg+xml;base64," + base64.b64encode((src / "icon.svg").read_bytes()).decode()
png = "data:image/png;base64," + base64.b64encode((src / "icon-192.png").read_bytes()).decode()
html = re.sub(r'\s*<link rel="manifest"[^>]*>', "", html)
html = html.replace('href="icon.svg"', f'href="{icon}"').replace('href="icon-192.png"', f'href="{png}"')
html = html.replace('<link rel="stylesheet" href="styles.css">', f"<style>\n{css}</style>").replace('\n  <link rel="stylesheet" href="onboarding.css">', "")
for js in ("geo.js", "jobs.js", "feed_snapshot.js", "lists_snapshot.js", "logos.js", "taxonomy.js", "roles.js", "docs.js", "onboarding.js", "apply.js", "app.js"):
    code = (src / js).read_text().replace("</script", "<\\/script")
    html = html.replace(f'<script src="{js}"></script>', f"<script>\n{code}</script>")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html)
print(out, len(html))
