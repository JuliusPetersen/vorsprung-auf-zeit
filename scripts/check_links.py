"""Fetches every source once, stores the HTTP status in .cache/links.json and prints problems.

A 403 or 429 is reported and left alone: the page blocks scripts, it has to be opened by hand.
Usage: python3 scripts/check_links.py
"""
import csv, json, pathlib, re, subprocess
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "links.json"
urls = set()
for name, cols in (("register.csv", ("quelle", "quelle_2")), ("meldungen.csv", ("quelle",))):
    for r in csv.DictReader(open(ROOT / "data" / name)):
        urls |= {r[c] for c in cols if r.get(c)}
urls |= {u.replace("&amp;", "&") for u in re.findall(r'href="(https?://[^"]+)"', (ROOT / "public" / "index.html").read_text())}
seen = json.loads(CACHE.read_text()) if CACHE.exists() else {}


def status(url):
    out = subprocess.run(["curl", "-sL", "-o", "/dev/null", "-m", "25", "-w", "%{http_code} %{url_effective}", url],
                         capture_output=True, text=True).stdout
    return url, out


with ThreadPoolExecutor(4) as pool:
    seen.update(pool.map(status, [u for u in sorted(urls) if not seen.get(u, "").startswith("200")]))
CACHE.write_text(json.dumps(seen, indent=0))
bad = {u: s for u, s in seen.items() if u in urls and not s.startswith("200")}
print(len(urls), "Links,", len(bad), "nicht 200")
for u, s in sorted(bad.items()):
    print(s[:4], u)
