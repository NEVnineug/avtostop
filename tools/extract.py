"""Extract structured content from a local mirror of the original avtostop.net.ua.

Usage:  python3 -I tools/extract.py <mirror_html_dir> <price_html> <out_dir> [<wp_posts_json>]

News listing pages are read from <mirror_html_dir>/news-p*.html.

The mirror dir holds one <slug>.html per URL (home.html for "/").
Produces content/pages.json  (all pages, posts, prices, galleries)
         content/images.json (original image URL -> local file name)
"""
import html as H
import json
import os
import re
import sys

SRC, PRICE_HTML, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
SITE = "https://avtostop.net.ua"
images = {}


def img_local(url):
    """Map an original upload URL to its full-size version and a local name."""
    url = url.split("?")[0]
    full = re.sub(r"-\d{2,4}x\d{2,4}(?=\.\w+$)", "", url)
    name = full.rsplit("/", 1)[-1]
    base = re.sub(r"\.\w+$", "", name).lower()
    base = re.sub(r"[^a-z0-9]+", "-", base).strip("-")[:70]
    if full in images:
        return images[full]
    if base in images.values():  # same file name from another upload folder
        ym = re.search(r"/uploads/(\d{4})/(\d{2})/", full)
        base = "%s-%s%s" % (base, ym.group(1), ym.group(2)) if ym else base + "-2"
    images[full] = base
    return base


def text(s):
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", H.unescape(s)).strip()


def section(m, cls):
    """Return inner html of the first element whose class attribute starts with cls."""
    i = m.find('class="' + cls)
    if i < 0:
        return ""
    start = m.rfind("<", 0, i)
    tag = re.match(r"<(\w+)", m[start:]).group(1)
    depth, pos = 0, start
    pat = re.compile(r"<(/?)%s\b[^>]*>" % tag)
    for t in pat.finditer(m, start):
        depth += -1 if t.group(1) else 1
        if depth == 0:
            body = m[m.find(">", start) + 1 : t.start()]
            return body
    return m[start:]


ALLOWED = {"h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "b", "em", "i", "a", "br", "table", "tr", "td", "th", "thead", "tbody", "blockquote"}


def clean(body, gallery):
    body = re.sub(r"<(script|style|svg|noscript|button|form|iframe)[\s\S]*?</\1>", "", body)
    # collect inline images into the gallery
    for src in re.findall(r'<img[^>]+src="([^"]+)"', body):
        if "/uploads/" in src:
            n = img_local(src)
            if n not in gallery:
                gallery.append(n)
    body = re.sub(r"<img[^>]*>", "", body)

    def tag(m):
        close, name, attrs = m.group(1), m.group(2).lower(), m.group(3) or ""
        if name == "b":
            name = "strong"
        if name == "h1":
            name = "h2"
        if name not in ALLOWED:
            return " "
        if close:
            return "</%s>" % name
        if name == "a":
            href = re.search(r'href="([^"]*)"', attrs)
            href = H.unescape(href.group(1)) if href else ""
            href = href.replace(SITE, "")
            return '<a href="%s">' % href
        return "<%s>" % name

    body = re.sub(r"<(/?)(\w+)([^>]*)>", tag, body)
    # normalise entities in text nodes only (unescape, then re-escape markup chars)
    parts = re.split(r"(<[^>]+>)", body)
    for i, s in enumerate(parts):
        if not s.startswith("<"):
            s = H.unescape(s).replace("\xa0", " ")
            parts[i] = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    body = "".join(parts)
    body = re.sub(r"[ \t\r\n]+", " ", body)
    # strip empty elements repeatedly
    for _ in range(4):
        body = re.sub(r"<(p|li|strong|em|h2|h3|h4|ul|a)[^>]*>\s*(<br>\s*)*</\1>", "", body)
    body = re.sub(r"(<br>\s*){2,}", "<br>", body)
    body = re.sub(r"\s*(</?(?:p|ul|ol|li|h2|h3|h4|table|tr|td|th|blockquote)>)\s*", r"\1", body)
    return body.strip()


def prices(m):
    groups = []
    for g in re.split(r'<p class="price-group-title"', m)[1:]:
        title = text(re.search(r">([\s\S]*?)</p>", g).group(1))
        items = [
            [re.sub(r"\s+", " ", H.unescape(re.sub(r"<[^>]+>", "", n))).strip(), text(c)]
            for n, c in re.findall(r'<p class="service-name">([\s\S]*?)</p>[\s\S]*?<div class="cost-num">([\s\S]*?)</div>', g)
        ]
        if items:
            groups.append({"title": title, "items": items})
    return groups


def meta(h, prop, attr="name"):
    r = re.search(r'<meta %s="%s" content="([^"]*)"' % (attr, prop), h)
    return H.unescape(r.group(1)) if r else ""


pages = {}
for fn in sorted(os.listdir(SRC)):
    if not fn.endswith(".html"):
        continue
    slug = fn[:-5]
    h = open(os.path.join(SRC, fn), encoding="utf-8").read()
    if "<main" not in h:
        continue
    m = h[h.find("<main") : h.find("</main>")]
    m = re.sub(r'\sdata-od-[\w-]+(="[^"]*")?', "", m)
    title = re.search(r"<title>([\s\S]*?)</title>", h)
    p = {
        "slug": slug,
        "metaTitle": H.unescape(title.group(1)).strip() if title else "",
        "metaDesc": meta(h, "description"),
        "ogImage": "",
        "h1": "",
        "kind": "",
        "prices": [],
        "body": "",
        "gallery": [],
        "related": [],
        "date": meta(h, "article:published_time", "property")[:10],
    }
    og = meta(h, "og:image", "property")
    if og and "/uploads/" in og:
        p["ogImage"] = img_local(og)
    h1 = re.search(r"<h1[^>]*>([\s\S]*?)</h1>", m)
    p["h1"] = text(h1.group(1)) if h1 else ""

    if 'class="service-header"' in m:
        p["kind"] = "service"
        p["prices"] = prices(section(m, "price-section"))
        p["body"] = clean(section(m, "product-text"), p["gallery"])
        for s in re.findall(r'<div class="swiper-slide avtostop-slide">[\s\S]*?<img[^>]+src="([^"]+)"', m):
            n = img_local(s)
            if n not in p["gallery"]:
                p["gallery"].append(n)
        opis = section(m, "opis-service")
        if opis:
            t2 = re.search(r"<h2[^>]*>([\s\S]*?)</h2>", opis)
            p["relatedTitle"] = text(t2.group(1)) if t2 else ""
            for href, inner in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)</a>', opis):
                t = text(inner)
                if t:
                    p["related"].append({"href": href.replace(SITE, ""), "title": t})
    elif 'class="news-section"' in m:
        p["kind"] = "post"
        p["body"] = clean(section(m, "news-text"), p["gallery"])
        im = re.search(r'news-img-container[\s\S]*?<img[^>]+src="([^"]+)"', m)
        if im:
            p["cover"] = img_local(im.group(1))
    elif 'class="about-section"' in m:
        p["kind"] = "text"
        p["body"] = clean(section(m, "about-text"), p["gallery"])
        for s in re.findall(r'<div class="swiper-slide[^"]*">[\s\S]*?<img[^>]+src="([^"]+)"', m):
            n = img_local(s)
            if n not in p["gallery"]:
                p["gallery"].append(n)
    else:
        p["kind"] = "other"
    pages[slug] = p

# Full price list page
h = open(PRICE_HTML, encoding="utf-8").read()
price_blocks = []
for b in re.split(r'<h2 class="price-block-title">', h)[1:]:
    price_blocks.append({"title": text(b[: b.find("</h2>")]), "groups": prices(b)})

# News & promo listing (full texts live there) + blog posts via REST
news = []
for i in range(1, 30):
    fn = os.path.join(SRC, "news-p%d.html" % i)
    if not os.path.exists(fn):
        break
    h = open(fn, encoding="utf-8").read()
    for li in re.split(r'<li class="news', h)[1:]:
        a = re.search(r'<h2 class="post-title"><a href="([^"]+)">([\s\S]*?)</a>', li)
        if not a:
            continue
        gal = []
        cover = re.search(r'news-img-container[\s\S]*?<img[^>]+src="([^"]+)"', li)
        txt = li[li.find("</h2>") + 5 :]
        txt = txt[: txt.find("</li>")] if "</li>" in txt else txt
        news.append({
            "slug": a.group(1).replace(SITE, "").strip("/"),
            "title": text(a.group(2)),
            "cover": img_local(cover.group(1)) if cover else "",
            "body": clean(txt, gal),
        })
if len(sys.argv) > 4:
    rest = {p["slug"]: p for p in json.load(open(sys.argv[4]))}
    for slug, p in pages.items():
        if p["kind"] == "post" and slug in rest:
            gal = []
            p["body"] = clean(rest[slug]["content"]["rendered"], gal)
            for g in gal:
                if g not in p["gallery"] and g != p.get("cover"):
                    p["gallery"].append(g)

os.makedirs(OUT, exist_ok=True)
json.dump(news, open(os.path.join(OUT, "news.json"), "w"), ensure_ascii=False, indent=1)
json.dump({"pages": pages, "priceBlocks": price_blocks}, open(os.path.join(OUT, "pages.json"), "w"), ensure_ascii=False, indent=1)
json.dump(images, open(os.path.join(OUT, "images.json"), "w"), ensure_ascii=False, indent=1)
kinds = {}
for p in pages.values():
    kinds[p["kind"]] = kinds.get(p["kind"], 0) + 1
print(kinds, "images:", len(images))
