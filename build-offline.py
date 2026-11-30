#!/usr/bin/env python3
"""المروة - تجهيز النسخة الكاملة بدون إنترنت.
شغّله مرة واحدة على جهاز عليه إنترنت، من داخل نفس الفولدر:
    python build-offline.py      (على ويندوز: py build-offline.py)
بيعمل: quran.json (المصحف كاملاً) + fonts.css + فولدر fonts + precache.json
وبعد كده ارفع الفولدر كله على GitHub، والتطبيق هيشتغل بدون إنترنت من أول فتح."""
import hashlib, json, os, re, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"}
QURAN = "https://api.alquran.cloud/v1/quran/quran-uthmani"
FONTS = ("https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Aref+Ruqaa:wght@400;700"
         "&family=Cairo:wght@400;600;700&family=Reem+Kufi:wght@500;700&display=swap")

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()

def main():
    print("1/3 تحميل المصحف…")
    raw = get(QURAN)
    data = json.loads(raw)
    ss = data["data"]["surahs"]
    total = sum(len(x["ayahs"]) for x in ss)
    juz = {a["juz"] for x in ss for a in x["ayahs"]}
    if len(ss) != 114 or total != 6236 or juz != set(range(1, 31)):
        sys.exit("المصحف المحمّل ناقص (%d سورة، %d آية). حاول مرة أخرى." % (len(ss), total))
    with open(os.path.join(HERE, "quran.json"), "wb") as f:
        f.write(raw)
    print("   تمام: 114 سورة، 6236 آية، 30 جزءًا")

    print("2/3 تحميل الخطوط…")
    css = get(FONTS).decode("utf8")
    os.makedirs(os.path.join(HERE, "fonts"), exist_ok=True)
    files = []
    def fix(m):
        url = m.group(1)
        name = hashlib.sha1(url.encode()).hexdigest()[:12] + ".woff2"
        path = os.path.join(HERE, "fonts", name)
        if not os.path.exists(path):
            with open(path, "wb") as f:
                f.write(get(url))
        files.append("./fonts/" + name)
        return "url(fonts/%s)" % name
    css = re.sub(r"url\((https://fonts\.gstatic\.com/[^)]+)\)", fix, css)
    with open(os.path.join(HERE, "fonts.css"), "w", encoding="utf8") as f:
        f.write(css)
    print("   تمام: %d ملف خط" % len(files))

    print("3/3 قائمة التخزين للعمل بدون إنترنت…")
    with open(os.path.join(HERE, "precache.json"), "w") as f:
        json.dump(files, f)
    print("خلصنا. ارفع الفولدر كله على GitHub (index.html و sw.js و quran.json و fonts.css و precache.json ومجلد fonts).")

if __name__ == "__main__":
    main()
