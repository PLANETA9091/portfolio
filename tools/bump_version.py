#!/usr/bin/env python3
"""Stamp script URLs in index.html with a hash of each file, so browsers fetch new versions."""
import hashlib, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / "index.html").read_text()
for name in ("script.js", "contrib-data.js"):
    digest = hashlib.sha1((root / name).read_bytes()).hexdigest()[:10]
    html = re.sub(r'src="' + re.escape(name) + r'(\?v=[^"]*)?"', f'src="{name}?v={digest}"', html)
(root / "index.html").write_text(html)
print("stamped")
