"""Convert data.js → data.json by stripping comments and parsing manually."""
import re, json
from pathlib import Path

ROOT = Path(__file__).parent
raw = (ROOT / "data.js").read_text(encoding="utf-8")
m = re.search(r"window\.L19_DATA\s*=\s*(\{.*\});", raw, re.S)
js = m.group(1)

# strip //-comments (after a comma or on their own line)
js = re.sub(r"//[^\n]*", "", js)
# strip /*…*/
js = re.sub(r"/\*.*?\*/", "", js, flags=re.S)
# unquoted keys → quoted (letters/underscore)
js = re.sub(r'([\{\,]\s*)([a-zA-Z_]\w*)\s*:', r'\1"\2":', js)
# unquoted numeric keys → quoted
js = re.sub(r'([\{\,]\s*)(\d+)\s*:', r'\1"\2":', js)
# trailing commas
js = re.sub(r',\s*([\]\}])', r'\1', js)

data = json.loads(js)
(ROOT / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote data.json. scenarios={len(data['scenarios'])} interviews={len(data['interviews'])}")
