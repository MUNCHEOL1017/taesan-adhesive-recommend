#!/usr/bin/env python3
"""publish-blog-post.py — 태산솔루션 기술 블로그(/blog/) 글 페이지 생성기.

원고 텍스트([제목]/[본문]/[태그])와 배너 PNG만 주면, 사이트 디자인·SEO 메타·JSON-LD·
목록(/blog/)·sitemap.xml·rss.xml까지 한 번에 맞춰 만든다. 커밋·푸시는 하지 않는다.

  python3 scripts/publish-blog-post.py \
    --txt ../documents/blog-posts/2026-12-25_loctite-401-guide.txt \
    --banner ../downloads/blog_banners/2026-12-25_loctite-401-guide.png \
    --slug loctite-401-guide --category "제품 가이드" --product 401

  python3 scripts/publish-blog-post.py --rebuild   # 글 페이지만 그대로, 목록·사이트맵·RSS 재생성

하는 일
  1. blog/{date}-{slug}/index.html — 글 페이지 (BlogPosting + BreadcrumbList JSON-LD)
  2. images/blog/{date}-{slug}.png — 배너 복사 (1200×675)
  3. blog/posts.json — 매니페스트 갱신 (날짜 내림차순)
  4. blog/index.html — 글 목록 카드 그리드 재생성
  5. sitemap.xml · rss.xml — generate-seo-pages.py 의 write_sitemap/write_rss 재사용

접착제 전용 규칙: 제목·본문·태그에 태양광·발전소·REC·볼타·오토솔라 가 있으면 중단한다.
"""
import argparse
import datetime
import html
import importlib.util
import json
import os
import re
import shutil
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
BASE = "https://taesansolution.co.kr"
BLOG_DIR = os.path.join(ROOT, "blog")
MANIFEST = os.path.join(BLOG_DIR, "posts.json")
IMG_REL = "images/blog"
IMG_DIR = os.path.join(ROOT, "images", "blog")
CSS_VER = "20261225a"

BANNED = re.compile(r"태양광|발전소|볼타|오토솔라|AutoSolar|(?<![A-Za-z])REC(?![A-Za-z])")

GA4 = """  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-TZK7ZNYJS6"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-TZK7ZNYJS6');
  </script>"""

NAVER = """  <!-- Naver Analytics (wcslog.js) -->
  <script type="text/javascript" src="https://wcs.pstatic.net/wcslog.js"></script>
  <script type="text/javascript">
    if (!wcs_add) var wcs_add = {};
    wcs_add["wa"] = "36fb39fe10af4e";
    if (window.wcs) {
      wcs_do();
    }
  </script>"""

HEADER = """  <header class="p-top">
    <div class="p-wrap p-top-row">
      <a class="p-logo" href="/"><span class="p-logo-mark">TS</span><span>태산솔루션<small>산업용 접착제</small></span></a>
      <nav class="p-nav" aria-label="주요 메뉴">
        <a href="/#products">전체 제품</a>
        <a href="/#docs">기술자료실</a>
        <a href="/blog/" aria-current="page">기술 블로그</a>
        <a href="/recommend/">맞춤 제품 추천</a>
      </nav>
    </div>
  </header>"""

FOOTER = """  <footer class="p-footer">
    <div class="p-wrap">
      <p><strong>주식회사 태산솔루션</strong> · 대표 박문철 · 사업자등록번호 510-87-01114</p>
      <p>대전광역시 서구 도안북로 88(도안동) 목원대학교 창업진흥센터 O1관 312호</p>
      <p>전화 010-9485-9738 · 팩스 042-367-0042 · 운영시간 평일 09:00 ~ 18:00 · taesanrec333@naver.com</p>
      <p class="p-fine"><b>사업자 거래처 대상 공급 · 세금계산서 발행.</b> 산업용 화학제품은 용도에 따라 구매 제한이 있을 수 있으며, 사용 전 TDS·SDS(MSDS)를 확인하고 용도에 맞는지 시험해 주세요. 의료기기·식품·음용수·인체 접촉 용도의 적합성은 보증하지 않습니다. 단가와 납기는 견적 시 안내드리며 재고·시세에 따라 달라질 수 있습니다. 제품 사진: Henkel. 사진의 용량·포장은 실제 납품품과 다를 수 있습니다.<br>LOCTITE와 TECHNOMELT는 Henkel의 상표입니다.</p>
      <p class="p-fine"><a href="/privacy.html">개인정보처리방침</a> · <a href="/">홈으로</a> · <a href="/blog/">기술 블로그</a> · <a href="/#cases">적용 사례</a></p>
    </div>
  </footer>"""


def esc(v):
    return html.escape(str(v), quote=True)


def jld(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def date_kr(date):
    y, m, d = date.split("-")
    return f"{y}. {int(m)}. {int(d)}."


# ---------------------------------------------------------------------------
# 본문 텍스트 → HTML
# ---------------------------------------------------------------------------
PRODUCT_SLUG = {
    "401": "401", "402": "402", "403": "403", "406": "406", "435": "435", "454": "454",
    "460": "460", "480": "480", "495": "495", "222": "222", "242": "242", "243": "243",
    "263": "263", "270": "270", "272": "272", "277": "277", "290": "290", "609": "609",
    "620": "620", "638": "638", "641": "641", "648": "648", "565": "565", "577": "577",
    "567": "567", "510": "510", "518": "518", "E-60HP": "e60hp", "E-30CL": "e30cl",
    "SF 770": "sf770", "SF 7649": "sf7649", "PA 657": "pa657", "PA 678": "pa678",
    "PA 646": "pa646", "SUPRA 100": "supra100",
}
LINK_RE = re.compile(
    r"(TECHNOMELT\s+(?:PA\s+\d{3}|SUPRA\s+100))|(LOCTITE(?:\s+EA)?\s+(?:E-60HP|E-30CL|SF\s+\d{4}|\d{3}(?!\d)))"
)


def inline(text):
    """이스케이프한 뒤, 아는 제품명만 /products/{id}/ 로 링크."""
    s = esc(text)

    def rep(m):
        phrase = m.group(0)
        key = re.sub(r"^(LOCTITE(?:\s+EA)?|TECHNOMELT)\s+", "", phrase)
        key = re.sub(r"\s+", " ", key)
        slug = PRODUCT_SLUG.get(key)
        if slug and os.path.exists(os.path.join(ROOT, "products", slug, "index.html")):
            return f'<a href="/products/{slug}/">{phrase}</a>'
        return phrase

    return LINK_RE.sub(rep, s)


def chips_html(line, kind=""):
    main, arrow = line, None
    if "→" in line:
        main, arrow = line.split("→", 1)
    parts = [p.strip() for p in main.split(" / ") if p.strip()]
    chips = "".join(f'<span class="b-chip">{esc(p)}</span>' for p in parts)
    tail = f' <span class="b-arrow">→ {inline(arrow.strip())}</span>' if arrow else ""
    cls = "b-chips warn" if kind == "warn" else "b-chips"
    return f'<div class="{cls}">{chips}{tail}</div>'


def is_contact_heading(heading):
    return "문의" in heading and "견적" in heading


def render_blocks(lines):
    out = []
    para = []
    i, n = 0, len(lines)

    def flush():
        if not para:
            return
        text = " ".join(para).strip()
        if text:
            if text.startswith("주식회사 태산솔루션 ·"):
                out.append(f'<p class="b-sig">{esc(text)}</p>')
            else:
                out.append(f"<p>{inline(text)}</p>")
        para.clear()

    while i < n:
        s = lines[i].strip()
        if not s:
            flush()
            i += 1
            continue
        if s.startswith('"') or s.startswith("“"):
            flush()
            q = []
            while i < n and (
                lines[i].strip().startswith('"') or lines[i].strip().startswith("“")
            ):
                q.append(lines[i].strip())
                i += 1
            out.append('<blockquote class="b-quote">' + "<br>".join(esc(x) for x in q) + "</blockquote>")
            continue
        if s.startswith("- "):
            flush()
            items = []
            while i < n and lines[i].strip().startswith("- "):
                items.append(lines[i].strip()[2:].strip())
                i += 1
            out.append("<ul>" + "".join(f"<li>{inline(it)}</li>" for it in items) + "</ul>")
            continue
        if re.match(r"^\d+\)\s", s):
            flush()
            items = []
            while i < n and re.match(r"^\d+\)\s", lines[i].strip()):
                items.append(re.sub(r"^\d+\)\s+", "", lines[i].strip()))
                i += 1
            out.append("<ol>" + "".join(f"<li>{inline(it)}</li>" for it in items) + "</ol>")
            continue
        if s[0] in "①②③④⑤⑥⑦⑧⑨⑩":
            flush()
            items = []
            while i < n and lines[i].strip() and lines[i].strip()[0] in "①②③④⑤⑥⑦⑧⑨⑩":
                items.append(lines[i].strip()[1:].strip())
                i += 1
            out.append('<ol class="b-steps">' + "".join(f"<li>{inline(it)}</li>" for it in items) + "</ol>")
            continue
        if re.match(r"^\d{2}\.\s", s):
            flush()
            items = []
            while i < n and re.match(r"^\d{2}\.\s", lines[i].strip()):
                items.append(re.sub(r"^\d{2}\.\s+", "", lines[i].strip()))
                i += 1
            out.append('<ol class="b-num">' + "".join(f"<li>{inline(it)}</li>" for it in items) + "</ol>")
            continue
        if re.match(r"^\d+\.\s", s):
            flush()
            items = []
            while i < n and re.match(r"^\d+\.\s", lines[i].strip()):
                items.append(re.sub(r"^\d+\.\s+", "", lines[i].strip()))
                i += 1
            out.append('<ol class="b-list-num">' + "".join(f"<li>{inline(it)}</li>" for it in items) + "</ol>")
            continue
        if s.startswith("✔"):
            flush()
            out.append(f'<h3 class="b-sub good">{esc(s.lstrip("✔").strip())}</h3>')
            i += 1
            if i < n and lines[i].strip() and " / " in lines[i].strip():
                out.append(chips_html(lines[i].strip(), "good"))
                i += 1
            continue
        if s.startswith("⚠"):
            flush()
            out.append(f'<h3 class="b-sub warn">{esc(s.lstrip("⚠").strip())}</h3>')
            i += 1
            if i < n and lines[i].strip() and " / " in lines[i].strip():
                out.append(chips_html(lines[i].strip(), "warn"))
                i += 1
            continue
        if s.startswith("※"):
            flush()
            note = [s]
            i += 1
            while (
                i < n
                and lines[i].strip()
                and not re.match(r"^[■✔⚠※·👉\-]", lines[i].strip())
                and not re.match(r"^\d+[\.\)]\s", lines[i].strip())
                and lines[i].strip()[0] not in "①②③④⑤⑥⑦⑧⑨⑩"
            ):
                note.append(lines[i].strip())
                i += 1
            out.append(f'<p class="b-note">{esc(" ".join(note))}</p>')
            continue
        if s.startswith("· "):
            flush()
            out.append(f'<p class="b-dot">{esc(s)}</p>')
            i += 1
            continue
        if s.startswith("👉"):
            flush()
            rest = s.lstrip("👉").strip()
            safe = re.sub(
                r"(https?://[^\s]+)",
                r'<a href="\1">\1</a>',
                esc(rest),
            )
            out.append(f'<p class="b-link">👉 {safe}</p>')
            i += 1
            continue
        para.append(s)
        i += 1
    flush()
    return out


def contact_html(heading, bullets):
    lis = []
    for it in bullets:
        if ":" in it:
            k, v = it.split(":", 1)
            k, v = k.strip(), v.strip()
        else:
            k, v = "", it.strip()
        if v.startswith("http"):
            vh = f'<a href="{esc(v)}">{esc(v)}</a>'
        elif "전화" in k:
            vh = f'<a href="tel:{esc(v)}">{esc(v)}</a>'
        elif "이메일" in k:
            vh = f'<a href="mailto:{esc(v)}">{esc(v)}</a>'
        else:
            vh = esc(v)
        lis.append(f'<li><span class="b-k">{esc(k)}</span><span class="b-v">{vh}</span></li>')
    return (
        f'<section class="b-contact" aria-label="{esc(heading)}"><h2>{esc(heading)}</h2>'
        f'<ul>{"".join(lis)}</ul></section>'
    )


def split_sections(body_lines):
    preamble, sections, cur = [], [], None
    for line in body_lines:
        s = line.strip()
        if s.startswith("■"):
            cur = {"heading": s.lstrip("■").strip(), "lines": []}
            sections.append(cur)
        elif cur is None:
            preamble.append(line)
        else:
            cur["lines"].append(line)
    return preamble, sections


def render_section(sec):
    heading, lines = sec["heading"], sec["lines"]
    if is_contact_heading(heading):
        bullets, k = [], 0
        while k < len(lines) and not lines[k].strip():
            k += 1
        while k < len(lines) and lines[k].strip().startswith("- "):
            bullets.append(lines[k].strip()[2:].strip())
            k += 1
        parts = [contact_html(heading, bullets)] + render_blocks(lines[k:])
        return "\n".join(parts)
    if "기술 사양" in heading:
        k = 0
        while k < len(lines) and not lines[k].strip():
            k += 1
        items = []
        while k < len(lines) and lines[k].strip().startswith("- "):
            items.append(lines[k].strip()[2:].strip())
            k += 1
        rows = []
        for it in items:
            if ":" in it:
                key, val = it.split(":", 1)
                rows.append(f"<tr><th>{esc(key.strip())}</th><td>{esc(val.strip())}</td></tr>")
            else:
                rows.append(f'<tr><td colspan="2">{esc(it)}</td></tr>')
        parts = [f"<h2>{esc(heading)}</h2>", '<table class="b-spec"><tbody>' + "".join(rows) + "</tbody></table>"]
        return "\n".join(parts + render_blocks(lines[k:]))
    return "\n".join([f"<h2>{esc(heading)}</h2>"] + render_blocks(lines))


def body_to_html(body_lines):
    preamble, sections = split_sections(body_lines)
    parts = render_blocks(preamble)
    for sec in sections:
        parts.append(render_section(sec))
    return "\n".join(p for p in parts if p.strip())


def plain_text(html_body):
    t = re.sub(r"<br\s*/?>", " ", html_body)
    t = re.sub(r"<[^>]+>", " ", t)
    t = html.unescape(t)
    return re.sub(r"\s+", " ", t).strip()


# ---------------------------------------------------------------------------
# 원고 파일 읽기
# ---------------------------------------------------------------------------
def parse_post_file(path):
    raw = open(path, encoding="utf-8-sig").read().replace("\r\n", "\n")
    title, tags, body = None, [], []
    mode = None
    for line in raw.split("\n"):
        s = line.strip()
        if s == "[제목]":
            mode = "title"
            continue
        if s == "[본문]":
            mode = "body"
            continue
        if s == "[태그]":
            mode = "tags"
            continue
        if mode == "title":
            if s and title is None:
                title = s
        elif mode == "body":
            body.append(line.rstrip())
        elif mode == "tags":
            if s:
                tags += [t.strip() for t in re.split(r"[,，]", s) if t.strip()]
    if not title or not any(x.strip() for x in body):
        raise SystemExit(f"원고 형식이 올바르지 않습니다([제목]/[본문] 확인): {path}")
    return title, body, tags


def pick_excerpt(preamble_lines):
    paras, cur = [], []
    for line in preamble_lines:
        s = line.strip()
        if not s:
            if cur:
                paras.append(" ".join(cur))
                cur = []
            continue
        if s.startswith('"') or s.startswith("“"):
            continue
        cur.append(s)
    if cur:
        paras.append(" ".join(cur))
    for p in paras:
        if len(p) >= 50:
            return p
    return paras[0] if paras else ""


# ---------------------------------------------------------------------------
# 페이지 템플릿
# ---------------------------------------------------------------------------
def card_html(post):
    return f"""      <article class="b-card">
        <a class="b-card-link" href="/blog/{esc(post['dir'])}/">
          <div class="b-card-thumb"><img src="{esc(post['image'])}" alt="{esc(post.get('image_alt') or post['title'])}" width="1200" height="675" loading="lazy"></div>
          <div class="b-card-body">
            <p class="b-card-meta"><span class="b-cat-pill">{esc(post.get('category', '기술 가이드'))}</span><time datetime="{esc(post['date'])}">{date_kr(post['date'])}</time></p>
            <h2>{esc(post['title'])}</h2>
            <p class="b-card-ex">{esc(post.get('excerpt', ''))}</p>
            <span class="b-card-more">글 읽기 →</span>
          </div>
        </a>
      </article>"""


def listing_page(posts):
    canon = f"{BASE}/blog/"
    desc = "현장에서 자주 묻는 산업용 접착제 질문을 제품별 가이드, 사용 팁, TDS·SDS 안내로 정리한 태산솔루션 기술 블로그입니다. 록타이트(LOCTITE)·테크노멀트(TECHNOMELT) 정품 B2B 공급."
    ld_blog = {
        "@context": "https://schema.org",
        "@type": "Blog",
        "@id": f"{BASE}/blog/#blog",
        "name": "태산솔루션 기술 블로그",
        "url": canon,
        "description": desc,
        "inLanguage": "ko",
        "publisher": {"@type": "Organization", "name": "주식회사 태산솔루션", "url": f"{BASE}/"},
        "blogPost": [
            {
                "@type": "BlogPosting",
                "headline": p["title"],
                "url": f"{BASE}/blog/{p['dir']}/",
                "datePublished": f"{p['date']}T09:00:00+09:00",
                "image": BASE + p["image"],
            }
            for p in posts
        ],
    }
    ld_crumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "홈", "item": f"{BASE}/"},
            {"@type": "ListItem", "position": 2, "name": "기술 블로그", "item": canon},
        ],
    }
    cards = "\n".join(card_html(p) for p in posts)
    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>기술 블로그 | 록타이트·테크노멀트 산업용 접착제 가이드 | 태산솔루션</title>
  <meta name="description" content="{esc(desc)}">
  <meta name="theme-color" content="#142850">
  <link rel="canonical" href="{canon}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/icon-180.png">
  <link rel="alternate" type="application/rss+xml" title="태산솔루션 RSS" href="{BASE}/rss.xml">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:site_name" content="태산솔루션">
  <meta property="og:title" content="기술 블로그 | 록타이트·테크노멀트 산업용 접착제 가이드 | 태산솔루션">
  <meta property="og:description" content="{esc(desc)}">
  <meta property="og:url" content="{canon}">
  <meta property="og:image" content="{BASE}/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/products/products.css?v=20261222a">
  <link rel="stylesheet" href="/blog/blog.css?v={CSS_VER}">
  <script type="application/ld+json">{jld(ld_blog)}</script>
  <script type="application/ld+json">{jld(ld_crumb)}</script>
{GA4}
</head>
<body>
{HEADER}

  <main class="p-wrap p-main">
    <nav class="p-crumb" aria-label="현재 위치">
      <a href="/">홈</a><span aria-hidden="true">›</span>
      <strong>기술 블로그</strong>
    </nav>

    <section class="b-heading">
      <p class="b-eyebrow">TECH BLOG · INDUSTRIAL ADHESIVES</p>
      <h1>산업용 접착제 <em>기술 블로그</em></h1>
      <p class="b-lead">현장에서 자주 묻는 질문을 제품별 가이드, 사용 팁, TDS·SDS 안내로 정리합니다. 록타이트(LOCTITE)·테크노멀트(TECHNOMELT) 정품 B2B 공급은 주식회사 태산솔루션.</p>
    </section>

    <div class="b-grid">
{cards}
    </div>

    <section class="b-cta">
      <div>
        <h2>어떤 제품이 맞을지 모르겠다면</h2>
        <p>붙이는 재질과 사용 환경을 고르면 30초면 맞는 제품을 추천해 드립니다. 결과에서 바로 견적·자료 요청까지 이어집니다.</p>
      </div>
      <div class="p-help-actions">
        <a class="p-btn primary" href="/recommend/">맞춤 제품 추천받기 →</a>
        <a class="p-btn ghost" href="/#products">전체 제품 보기</a>
        <a class="p-btn ghost" href="/#docs">TDS·SDS 자료 요청</a>
      </div>
    </section>
  </main>

{FOOTER}
{NAVER}
</body>
</html>
"""


def article_page(post, body_html, others):
    dir_ = post["dir"]
    canon = f"{BASE}/blog/{dir_}/"
    title = post["title"]
    seo_title = re.sub(r"^\[[^\]]+\]\s*", "", title)
    short = seo_title.split(" — ")[0].strip()
    desc = post.get("desc") or post.get("excerpt", "")
    image_abs = BASE + post["image"]
    date = post["date"]
    tags_html = "".join(f'<span class="b-tag">#{esc(t)}</span>' for t in post.get("tags", []))
    ld_post = {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "headline": title,
        "description": desc,
        "image": [image_abs],
        "datePublished": f"{date}T09:00:00+09:00",
        "dateModified": f"{date}T09:00:00+09:00",
        "inLanguage": "ko",
        "author": {"@type": "Organization", "name": "주식회사 태산솔루션", "url": f"{BASE}/"},
        "publisher": {
            "@type": "Organization",
            "name": "주식회사 태산솔루션",
            "logo": {"@type": "ImageObject", "url": f"{BASE}/og.png"},
        },
        "mainEntityOfPage": {"@type": "WebPage", "@id": canon},
        "isPartOf": {"@type": "Blog", "@id": f"{BASE}/blog/#blog", "name": "태산솔루션 기술 블로그", "url": f"{BASE}/blog/"},
        "articleSection": post.get("category", "기술 가이드"),
        "keywords": ", ".join(post.get("tags", [])),
    }
    ld_crumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "홈", "item": f"{BASE}/"},
            {"@type": "ListItem", "position": 2, "name": "기술 블로그", "item": f"{BASE}/blog/"},
            {"@type": "ListItem", "position": 3, "name": short, "item": canon},
        ],
    }
    product = post.get("product")
    cta_extra = (
        f'\n        <a class="p-btn ghost" href="/products/{esc(product)}/">LOCTITE {esc(product)} 제품 정보</a>'
        if product
        else '\n        <a class="p-btn ghost" href="/#products">전체 제품 보기</a>'
    )
    more = ""
    if others:
        cards = "\n".join(card_html(p) for p in others[:3])
        more = f"""
    <section class="b-more" aria-labelledby="bMoreTitle">
      <h2 id="bMoreTitle">다른 글 보기</h2>
      <div class="b-grid">
{cards}
      </div>
    </section>"""
    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(seo_title)} | 태산솔루션 기술 블로그</title>
  <meta name="description" content="{esc(desc)}">
  <meta name="theme-color" content="#142850">
  <link rel="canonical" href="{canon}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/icon-180.png">
  <link rel="alternate" type="application/rss+xml" title="태산솔루션 RSS" href="{BASE}/rss.xml">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:site_name" content="태산솔루션">
  <meta property="og:title" content="{esc(title)}">
  <meta property="og:description" content="{esc(desc)}">
  <meta property="og:url" content="{canon}">
  <meta property="og:image" content="{esc(image_abs)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="675">
  <meta property="article:published_time" content="{date}T09:00:00+09:00">
  <meta property="article:section" content="{esc(post.get('category', '기술 가이드'))}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{esc(title)}">
  <meta name="twitter:description" content="{esc(desc)}">
  <link rel="stylesheet" href="/products/products.css?v=20261222a">
  <link rel="stylesheet" href="/blog/blog.css?v={CSS_VER}">
  <script type="application/ld+json">{jld(ld_post)}</script>
  <script type="application/ld+json">{jld(ld_crumb)}</script>
{GA4}
</head>
<body>
{HEADER}

  <main class="p-wrap p-main">
    <nav class="p-crumb" aria-label="현재 위치">
      <a href="/">홈</a><span aria-hidden="true">›</span>
      <a href="/blog/">기술 블로그</a><span aria-hidden="true">›</span>
      <strong>{esc(short)}</strong>
    </nav>

    <article class="b-article">
      <header class="b-head">
        <p class="b-cat">{esc(post.get('category', '기술 가이드'))}</p>
        <h1>{esc(title)}</h1>
        <p class="b-meta"><time datetime="{esc(date)}">{date_kr(date)}</time> · 주식회사 태산솔루션</p>
      </header>
      <figure class="b-hero">
        <img src="{esc(post['image'])}" alt="{esc(post.get('image_alt') or title)}" width="1200" height="675">
      </figure>
      <div class="b-body">
{body_html}
      </div>
      <div class="b-tags" aria-label="태그">
        <span class="b-tags-label">태그</span> {tags_html}
      </div>
    </article>

    <section class="b-cta">
      <div>
        <h2>어떤 제품이 맞을지 모르겠다면</h2>
        <p>붙이는 재질과 사용 환경을 고르면 30초면 맞는 제품을 추천해 드립니다. 결과에서 바로 견적·자료 요청까지 이어집니다.</p>
      </div>
      <div class="p-help-actions">
        <a class="p-btn primary" href="/recommend/">맞춤 제품 추천받기 →</a>{cta_extra}
        <a class="p-btn ghost" href="/#docs">TDS·SDS 자료 요청</a>
      </div>
    </section>
{more}
    <p style="text-align:center;margin-top:18px"><a class="b-more-all" href="/blog/">← 기술 블로그 전체 글 보기</a></p>
  </main>

{FOOTER}
{NAVER}
</body>
</html>
"""


# ---------------------------------------------------------------------------
# 매니페스트 · 피드
# ---------------------------------------------------------------------------
def load_manifest():
    if os.path.exists(MANIFEST):
        with open(MANIFEST, encoding="utf-8") as f:
            return json.load(f)
    return []


def save_manifest(posts):
    posts.sort(key=lambda p: (p["date"], p["dir"]), reverse=True)
    os.makedirs(BLOG_DIR, exist_ok=True)
    tmp = MANIFEST + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(posts, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, MANIFEST)
    return posts


def write_listing(posts):
    with open(os.path.join(BLOG_DIR, "index.html"), "w", encoding="utf-8") as f:
        f.write(listing_page(posts))


def regenerate_feeds():
    spec = importlib.util.spec_from_file_location(
        "generate_seo_pages", os.path.join(SCRIPT_DIR, "generate-seo-pages.py")
    )
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.write_sitemap(), mod.write_rss()


def rebuild(posts):
    write_listing(posts)
    n_sitemap, n_rss = regenerate_feeds()
    print(f"blog listing cards: {len(posts)}")
    print(f"sitemap urls: {n_sitemap}")
    print(f"rss items: {n_rss}")


# ---------------------------------------------------------------------------
# 메인
# ---------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--txt")
    ap.add_argument("--banner")
    ap.add_argument("--date", help="YYYY-MM-DD (기본: 원고 파일명 앞 날짜)")
    ap.add_argument("--slug")
    ap.add_argument("--category", default="기술 가이드")
    ap.add_argument("--product", help="대표 제품 id (예: 401) → /products/401/ 링크")
    ap.add_argument("--desc", help="meta description (기본: 첫 문단 발췌)")
    ap.add_argument("--excerpt", help="카드 발췌 (기본: 첫 문단)")
    ap.add_argument("--image-alt", help="배너 대체 텍스트 (기본: 제목)")
    ap.add_argument("--rebuild", action="store_true", help="목록·사이트맵·RSS만 재생성")
    args = ap.parse_args()

    posts = load_manifest()
    if args.rebuild:
        rebuild(posts)
        return

    if not (args.txt and args.banner and args.slug):
        ap.error("--txt --banner --slug 는 필수입니다 (또는 --rebuild)")

    date = args.date
    if not date:
        m = re.match(r"^(\d{4}-\d{2}-\d{2})", os.path.basename(args.txt))
        if not m:
            ap.error("--date 를 지정해 주세요 (원고 파일명에 날짜가 없습니다)")
        date = m.group(1)
    datetime.date.fromisoformat(date)

    title, body_lines, tags = parse_post_file(args.txt)
    body_html = body_to_html(body_lines)
    preamble, _ = split_sections(body_lines)
    excerpt = args.excerpt or pick_excerpt(preamble)
    desc = args.desc or excerpt
    image_alt = args.image_alt or re.sub(r"^\[[^\]]+\]\s*", "", title)

    # 접착제 전용 규칙
    full_text = " ".join([title, " ".join(tags), plain_text(body_html)])
    hit = BANNED.search(full_text)
    if hit:
        raise SystemExit(f"중단: 접착제 전용 규칙 위반 단어 '{hit.group(0)}' 가 원고에 있습니다: {args.txt}")

    # 배너 이미지 복사
    if not os.path.exists(args.banner):
        raise SystemExit(f"배너 파일이 없습니다: {args.banner}")
    os.makedirs(IMG_DIR, exist_ok=True)
    dir_ = f"{date}-{args.slug}"
    img_name = f"{dir_}.png"
    img_rel = f"/{IMG_REL}/{img_name}"
    shutil.copyfile(args.banner, os.path.join(IMG_DIR, img_name))

    post = {
        "date": date,
        "slug": args.slug,
        "dir": dir_,
        "title": title,
        "category": args.category,
        "excerpt": excerpt,
        "desc": desc,
        "image": img_rel,
        "image_alt": image_alt,
        "tags": tags,
    }
    if args.product:
        post["product"] = args.product

    # 기존 글 교체 또는 추가
    posts = [p for p in posts if p["dir"] != dir_]
    posts.append(post)
    posts = save_manifest(posts)

    others = [p for p in posts if p["dir"] != dir_]
    page = article_page(post, body_html, others)

    # 내부 제품 링크 검증
    for slug in set(re.findall(r'href="/products/([^/"]+)/"', page)):
        if not os.path.exists(os.path.join(ROOT, "products", slug, "index.html")):
            raise SystemExit(f"중단: 없는 제품 페이지로 연결됩니다: /products/{slug}/")

    out_dir = os.path.join(BLOG_DIR, dir_)
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "index.html"), "w", encoding="utf-8") as f:
        f.write(page)

    rebuild(posts)
    print(f"published: /blog/{dir_}/")
    print(f"image: /{IMG_REL}/{img_name}")
    print(f"tags: {', '.join(tags)}")


if __name__ == "__main__":
    main()
