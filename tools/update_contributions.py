#!/usr/bin/env python3
"""Fetch the public GitHub contribution calendar and write contrib-data.js for the site.

Usage: python3 tools/update_contributions.py [github-username]
"""
import json, re, sys, urllib.request, datetime, pathlib

user = sys.argv[1] if len(sys.argv) > 1 else "PLANETA9091"
url = f"https://github.com/users/{user}/contributions"
req = urllib.request.Request(url, headers={"User-Agent": "planeta-site-updater"})
html = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")

days = []
for tag in re.findall(r"<td[^>]*>", html):
    d = re.search(r'data-date="(\d{4}-\d{2}-\d{2})"', tag)
    l = re.search(r'data-level="(\d)"', tag)
    if d and l:
        days.append([d.group(1), int(l.group(1))])
days.sort()
if not days:
    sys.exit("no contribution days found; the page layout may have changed")

out = {"user": user, "updated": datetime.date.today().isoformat(), "days": days}
path = pathlib.Path(__file__).resolve().parent.parent / "contrib-data.js"
path.write_text("window.PLANETA_CONTRIB = " + json.dumps(out, separators=(",", ":")) + ";\n")
print(f"wrote {len(days)} days to {path}")
