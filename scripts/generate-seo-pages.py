#!/usr/bin/env python3
"""generate-seo-pages.py — 정적 제품 상세 페이지 76개 · 사례 섹션 · 사이트맵 · RSS 생성.

사이트가 쓰는 데이터(products.js / details.js / features.js / box.js)와
case_studies.json만 읽어서, GitHub Pages가 그대로 서빙할 정적 파일을 만든다.

  python3 scripts/generate-seo-pages.py

하는 일
  1. products/{id}/index.html  — 76개 제품 상세 페이지 (Product + BreadcrumbList JSON-LD)
  2. index.html                — ① 전체 제품 목록(<details>) 각 항목에 /products/{id}/ 링크
                                 ② #cases 적용 사례·거래 안내 섹션(매거진 그리드 갤러리 · A안)
                                 ③ ItemList JSON-LD 의 각 제품 url 을 상세 페이지로
                                 ④ RSS <link rel="alternate">
  3. sitemap.xml               — 78개 URL ( / + /recommend/ + 76 제품 )
  4. rss.xml                   — 78개 항목 RSS 2.0
  5. robots.txt                — Yeti 명시 + Sitemap

가격·재고·평점·납기 같은 데이터에 없는 값이나 확인되지 않은 대리점 표기는 절대 만들지 않는다.
"""
import datetime
import html
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape as xml_escape

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from js_data import load_site_data  # noqa: E402

ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
BASE = "https://taesansolution.co.kr"
TODAY = "2026-12-19"
HOME_UPDATED = "2026-12-23"  # 홈 SEO 메타(헨켈 공식대리점) 업데이트일
GA4_ID = "G-TZK7ZNYJS6"
NAVER_WA = "36fb39fe10af4e"

esc = html.escape


def e(v):
    return esc(str(v), quote=True)


def jld(obj):
    """JSON-LD 를 <script> 안에 안전하게 넣는다."""
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


# ---------------------------------------------------------------------------
# 데이터
# ---------------------------------------------------------------------------
data = load_site_data(ROOT)
SHOP = data["SHOP"]
PRODUCTS = SHOP["products"]
CATS = {c["id"]: c for c in SHOP["categories"]}
DETAILS = data["DETAILS"]
BOX = data["BOX"]
FEATURES = data["FEATURES"]
BY_ID = {p["id"]: p for p in PRODUCTS}

with open(os.path.join(ROOT, "case_studies.json"), encoding="utf-8") as f:
    CASE_DATA = {c["id"]: c for c in json.load(f)["cases"]}

# 기술 블로그(/blog/) 글 목록 — publish-blog-post.py 가 갱신한다 (날짜 내림차순)
BLOG_MANIFEST = os.path.join(ROOT, "blog", "posts.json")
if os.path.exists(BLOG_MANIFEST):
    with open(BLOG_MANIFEST, encoding="utf-8") as f:
        BLOG_POSTS = json.load(f)
else:
    BLOG_POSTS = []

assert len(PRODUCTS) == 76, len(PRODUCTS)
assert len(BY_ID) == 76


def feat(p):
    return FEATURES.get(p["id"], {"cert": [], "key": p.get("tags", [])})


def display_name(p):
    """화면·타이틀에 쓰는 제품 전체 이름."""
    if p["cat"] == "tool":
        return f'{p["model"]} ({p["title"]})'
    return f'{p["brand"]} {p["model"]} {p["title"]}'


def short_name(p):
    """모델 표기 (예: LOCTITE 401)."""
    if p["cat"] == "tool":
        return p["model"]
    return f'{p["brand"]} {p["model"]}'


def sizes_text(p):
    return " · ".join(s["label"] for s in p["sizes"])


def page_url(p):
    return f'{BASE}/products/{p["id"]}/'


def img_abs(p):
    return f'{BASE}/{p["img"]}' if p.get("img") else None


def truncate(s, n):
    s = s.strip()
    if len(s) <= n:
        return s
    return s[: n - 1].rstrip(" ,·.") + "…"


def meta_description(p):
    d = DETAILS[p["id"]]
    intro = truncate(d["intro"], 78)
    parts = [f'{display_name(p)}. {intro}']
    if p.get("hasDocs"):
        parts.append(f'용량 {sizes_text(p)}. TDS·국문 SDS 자료 요청과 견적 상담은 (주)태산솔루션.')
    else:
        parts.append(f'용량 {sizes_text(p)}. 견적 상담은 (주)태산솔루션.')
    out = " ".join(parts)
    if len(out) > 158:
        out = out[:156].rstrip() + "…"
    return out


def page_title(p):
    if p.get("hasDocs"):
        return f'{display_name(p)} 규격·용도·TDS/SDS·견적 | (주)태산솔루션'
    return f'{display_name(p)} 규격·용도·견적 | (주)태산솔루션'


# ---------------------------------------------------------------------------
# 제품 상세 페이지
# ---------------------------------------------------------------------------
def ga4_snippet(indent="  "):
    lines = [
        "<!-- Google tag (gtag.js) -->",
        f'<script async src="https://www.googletagmanager.com/gtag/js?id={GA4_ID}"></script>',
        "<script>",
        "  window.dataLayer = window.dataLayer || [];",
        "  function gtag(){dataLayer.push(arguments);}",
        "  gtag('js', new Date());",
        f"  gtag('config', '{GA4_ID}');",
        "</script>",
    ]
    return "\n".join(indent + l for l in lines)


def naver_snippet(indent="  "):
    lines = [
        "<!-- Naver Analytics (wcslog.js) -->",
        '<script type="text/javascript" src="https://wcs.pstatic.net/wcslog.js"></script>',
        '<script type="text/javascript">',
        "  if (!wcs_add) var wcs_add = {};",
        f'  wcs_add["wa"] = "{NAVER_WA}";',
        "  if (window.wcs) {",
        "    wcs_do();",
        "  }",
        "</script>",
    ]
    return "\n".join(indent + l for l in lines)


def related_products(p, n=4):
    same = [q for q in PRODUCTS if q["cat"] == p["cat"] and q["id"] != p["id"]]
    same.sort(key=lambda q: 0 if q.get("best") else 1)  # 안정 정렬: best 먼저, 나머지는 원래 순서
    out = same[:n]
    if len(out) < n:
        # 도포 장비·부자재(2종)처럼 같은 분류가 부족하면 2액형 에폭시·구조용 제품으로 채운다.
        fill = [q for q in PRODUCTS if q["cat"] not in (p["cat"],) and q["id"] != p["id"]]
        fill = [q for q in fill if q["cat"] == "structural"] + [q for q in fill if q["cat"] != "structural"]
        for q in fill:
            if len(out) >= n:
                break
            if q not in out:
                out.append(q)
    return out, len(same) >= n


def rel_card(q):
    if q.get("img"):
        thumb = f'<img src="/{e(q["img"])}" alt="{e(q["brand"] + " " + q["model"])}" width="600" height="600" loading="lazy">'
    else:
        thumb = '<span class="p-noimg">사진 준비 중</span>'
    return f'''<a class="p-rel-card" href="/products/{e(q["id"])}/">
        <div class="p-rel-thumb">{thumb}</div>
        <div class="p-rel-body">
          <span class="p-rel-brand">{e(q["brand"])}</span>
          <strong>{e(q["title"])}</strong>
          <span class="p-rel-model">{e(q["model"])} · {e(sizes_text(q))}</span>
        </div>
      </a>'''


def product_page(p):
    d = DETAILS[p["id"]]
    f = feat(p)
    cat = CATS[p["cat"]]
    name = display_name(p)
    url = page_url(p)
    img = img_abs(p)
    has_docs = bool(p.get("hasDocs"))

    ld_product = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": name,
        "sku": p["model"],
        "category": cat["name"],
        "description": d["intro"],
        "url": url,
    }
    if p["cat"] != "tool":
        ld_product["brand"] = {"@type": "Brand", "name": p["brand"]}
    if img:
        ld_product["image"] = img
    if d.get("specs"):
        ld_product["additionalProperty"] = [
            {"@type": "PropertyValue", "name": k, "value": v} for k, v in d["specs"]
        ]

    ld_crumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "홈", "item": f"{BASE}/"},
            {"@type": "ListItem", "position": 2, "name": cat["name"], "item": f'{BASE}/?cat={cat["id"]}'},
            {"@type": "ListItem", "position": 3, "name": name, "item": url},
        ],
    }

    if img:
        og_image = (
            f'  <meta property="og:image" content="{e(img)}">\n'
            '  <meta property="og:image:width" content="600">\n'
            '  <meta property="og:image:height" content="600">\n'
        )
    else:
        og_image = (
            f'  <meta property="og:image" content="{BASE}/og.png">\n'
            '  <meta property="og:image:width" content="1200">\n'
            '  <meta property="og:image:height" content="630">\n'
        )

    # 사진 / 준비 중
    if p.get("img"):
        photo = f'<img src="/{e(p["img"])}" alt="{e(p["brand"] + " " + p["model"] + " " + p["title"])}" width="600" height="600">'
    else:
        photo = '<div class="p-noimg-box"><span>사진 준비 중</span><small>제품 이미지는 준비되는 대로 업데이트됩니다.</small></div>'

    badges = []
    if p.get("overseas"):
        badges.append('<i class="tag sea">해외배송</i>')
    for c in f.get("cert", []):
        badges.append(f'<i class="tag cert">{e(c)}</i>')
    for k in f.get("key", []):
        badges.append(f'<i class="tag">{e(k)}</i>')

    # CTA
    ctas = []
    if has_docs:
        ctas.append(
            f'<a class="p-btn primary" id="docRequestCta" href="/?doc={e(p["model"])}#docs" data-model="{e(p["model"])}">TDS·SDS 자료 요청</a>'
        )
    ctas.append(f'<a class="p-btn ghost" id="quoteCta" href="/?p={e(p["id"])}#products">견적 요청</a>')
    ctas.append('<a class="p-btn ghost" href="/recommend/">맞춤 제품 추천</a>')

    if has_docs:
        cta_note = (
            "요청하시면 헨켈 공식 기술자료(TDS, 영문)와 국문 물질안전보건자료(SDS)를 확인해 "
            "요청하신 이메일로 발송해 드립니다. 2액형 제품은 주제·경화제 SDS가 따로 있을 수 있고, "
            "RoHS 자료도 같은 요청으로 문의해 주시면 확인해 안내드립니다. 문서 파일은 복사·재배포하지 않습니다."
        )
    else:
        cta_note = (
            "이 제품은 기술자료 발송 대상 목록에 없습니다. 견적 요청 시 용도·수량을 함께 적어 주시면 "
            "규격과 공급 조건을 확인해 안내드립니다."
        )

    features_html = "".join(f"<li>{e(x)}</li>" for x in d.get("features", []))
    uses_html = "".join(f"<li>{e(x)}</li>" for x in d.get("uses", []))
    specs_html = "".join(f"<tr><th>{e(k)}</th><td>{e(v)}</td></tr>" for k, v in d.get("specs", []))
    how_html = "".join(f"<li>{e(x)}</li>" for x in d.get("how", []))

    box_of = BOX.get(p["id"], {})
    pack_rows = []
    for k in d.get("packs", []):
        label, form = k[0], k[1]
        qty = box_of.get(label)
        pack_rows.append(
            f'<tr><th>{e(label)}</th><td>{e(form)}</td><td>{e(str(qty) + "개") if qty else "문의"}</td></tr>'
        )
    packs_html = "".join(pack_rows)

    guide_callout = guide_callout_html(p)

    rels, all_same = related_products(p)
    rel_html = "\n      ".join(rel_card(q) for q in rels)
    rel_heading = "같은 분류의 다른 제품" if all_same else "함께 보면 좋은 제품"

    doc_click_script = ""
    if has_docs:
        doc_click_script = f'''
  <script>
    (function () {{
      var a = document.getElementById("docRequestCta");
      if (!a || !a.addEventListener) return;
      a.addEventListener("click", function () {{
        try {{
          if (typeof window.gtag === "function") {{
            window.gtag("event", "doc_request_click", {{ item_name: "{p["model"]}", source: "product_page" }});
          }}
        }} catch (err) {{ /* 무시 */ }}
      }});
    }})();
  </script>'''

    return f'''<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{e(page_title(p))}</title>
  <meta name="description" content="{e(meta_description(p))}">
  <meta name="theme-color" content="#142850">
  <link rel="canonical" href="{e(url)}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="product">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:site_name" content="태산솔루션">
  <meta property="og:title" content="{e(display_name(p))} | (주)태산솔루션">
  <meta property="og:description" content="{e(meta_description(p))}">
  <meta property="og:url" content="{e(url)}">
{og_image}  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{e(display_name(p))} | (주)태산솔루션">
  <meta name="twitter:description" content="{e(meta_description(p))}">
  <link rel="stylesheet" href="/products/products.css?v=20261222a">
  <script type="application/ld+json">{jld(ld_product)}</script>
  <script type="application/ld+json">{jld(ld_crumb)}</script>
{ga4_snippet()}
</head>
<body>
  <header class="p-top">
    <div class="p-wrap p-top-row">
      <a class="p-logo" href="/"><span class="p-logo-mark">TS</span><span>태산솔루션<small>산업용 접착제</small></span></a>
      <nav class="p-nav" aria-label="주요 메뉴">
        <a href="/#products">전체 제품</a>
        <a href="/#docs">기술자료실</a>
        <a href="/blog/">기술 블로그</a>
        <a href="/recommend/">맞춤 제품 추천</a>
      </nav>
    </div>
  </header>

  <main class="p-wrap p-main">
    <nav class="p-crumb" aria-label="현재 위치">
      <a href="/">홈</a><span aria-hidden="true">›</span>
      <a href="/?cat={e(cat["id"])}#products">{e(cat["name"])}</a><span aria-hidden="true">›</span>
      <strong>{e(name)}</strong>
    </nav>

    <article class="p-hero">
      <div class="p-photo">{photo}</div>
      <div class="p-info">
        <p class="p-brand">{e(cat["name"])}</p>
        <h1>{e(short_name(p))} <span>{e(p["title"])}</span></h1>
        <p class="p-lede">{e(d["intro"].split(".")[0].strip() + ".")}</p>
        <div class="p-badges">{"".join(badges)}</div>
        <dl class="p-meta">
          <div><dt>분류</dt><dd>{e(cat["name"])}</dd></div>
          <div><dt>제품 번호</dt><dd>{e(p["model"])}</dd></div>
          <div><dt>용량·포장</dt><dd>{e(sizes_text(p))}</dd></div>
        </dl>
        <div class="p-cta">
          {"".join(ctas)}
        </div>
        <p class="p-note">{e(cta_note)}</p>
      </div>
    </article>

    <div class="p-grid">
      <section class="p-card">
        <h2>제품 설명</h2>
        <p>{e(d["intro"])}</p>
        <ul class="p-list">{features_html}</ul>
      </section>
      <section class="p-card">
        <h2>사용 예시</h2>
        <ol class="p-uses">{uses_html}</ol>
      </section>
      <section class="p-card">
        <h2>기술 사양</h2>
        <table class="p-table"><tbody>{specs_html}</tbody></table>
        <p class="p-note">대표값이며 규격 보증값이 아닙니다. 적용 전 TDS 확인과 시험 접착을 권장합니다.</p>{guide_callout}
      </section>
      <section class="p-card">
        <h2>용량·패키징</h2>
        <table class="p-table p-pack"><thead><tr><th>용량</th><th>포장 형태</th><th>1박스 수량</th></tr></thead><tbody>{packs_html}</tbody></table>
        <p class="p-note">국내 공급 단위와 납기는 견적 시 확인해 드립니다. 10개 미만 주문은 배송비가 별도입니다.</p>
      </section>
      <section class="p-card p-wide">
        <h2>사용 방법</h2>
        <ol class="p-steps">{how_html}</ol>
      </section>
    </div>

    <section class="p-related" aria-labelledby="relTitle">
      <h2 id="relTitle">{e(rel_heading)}</h2>
      <div class="p-rel-grid">
      {rel_html}
      </div>
    </section>

    <section class="p-help">
      <div>
        <h2>어떤 제품이 맞을지 모르겠다면</h2>
        <p>붙이는 재질과 사용 환경을 고르면 30초면 맞는 제품을 추천해 드립니다. 결과에서 바로 견적·자료 요청까지 이어집니다.</p>
      </div>
      <div class="p-help-actions">
        <a class="p-btn primary" href="/recommend/">맞춤 제품 추천받기 →</a>
        <a class="p-btn ghost" href="/#docs">기술자료실 보기</a>
      </div>
    </section>
  </main>

  <footer class="p-footer">
    <div class="p-wrap">
      <p><strong>주식회사 태산솔루션</strong> · 대표 박문철 · 사업자등록번호 510-87-01114</p>
      <p>대전광역시 서구 도안북로 88(도안동) 목원대학교 창업진흥센터 O1관 312호</p>
      <p>전화 010-9485-9738 · 팩스 042-367-0042 · 운영시간 평일 09:00 ~ 18:00 · taesanrec333@naver.com</p>
      <p class="p-fine"><b>사업자 거래처 대상 공급 · 세금계산서 발행.</b> 산업용 화학제품은 용도에 따라 구매 제한이 있을 수 있으며, 사용 전 TDS·SDS(MSDS)를 확인하고 용도에 맞는지 시험해 주세요. 의료기기·식품·음용수·인체 접촉 용도의 적합성은 보증하지 않습니다. 단가와 납기는 견적 시 안내드리며 재고·시세에 따라 달라질 수 있습니다. 제품 사진: Henkel. 사진의 용량·포장은 실제 납품품과 다를 수 있습니다.<br>LOCTITE와 TECHNOMELT는 Henkel의 상표입니다.</p>
      <p class="p-fine"><a href="/privacy.html">개인정보처리방침</a> · <a href="/">홈으로</a> · <a href="/blog/">기술 블로그</a> · <a href="/#cases">적용 사례</a></p>
    </div>
  </footer>
{doc_click_script}
{naver_snippet()}
</body>
</html>
'''


# ---------------------------------------------------------------------------
# 홈 #cases 섹션
# ---------------------------------------------------------------------------
TRUST = [
    (
        "세금계산서",
        "전자세금계산서·거래명세서 발행",
        "사업자 거래처를 대상으로 공급하며 세금계산서를 발행합니다. 견적함에 사업자등록번호를 적어 요청하시면 확인 후 발행 절차를 안내드립니다. 거래명세서는 요청사항에 함께 적어 주세요.",
    ),
    (
        "기술자료",
        "TDS·국문 SDS·RoHS 자료 요청",
        "품번·제품명으로 요청하시면 헨켈 공식 기술자료(TDS, 영문)와 국문 물질안전보건자료(SDS)를 확인해 요청하신 이메일로 발송해 드립니다. 2액형 제품은 주제·경화제 SDS가 따로 있을 수 있고, RoHS 자료도 같은 요청으로 문의해 주시면 확인해 안내드립니다.",
    ),
    (
        "정기·대량 납품",
        "정기·대량 납품 견적 상담",
        "소량 주문부터 대량·정기 납품까지 견적함으로 문의해 주시면 품목·용량·수량을 확인한 뒤 조건을 안내드립니다. 구매 주기(월 정기·분기 정기·연간 계약 검토)를 선택해 요청하실 수 있으며, 10개 미만 주문은 배송비가 별도입니다.",
    ),
]

# 적용 사례 — 매거진 그리드(A안 · 4×6, 24건) 갤러리 (2026-12-19 D안→A안 변경, 2026-12-20 8건→16건 확장, 2026-12-20 핫멜트 3건 추가, 2026-12-20 핫멜트 3건 추가 발굴, 2026-12-20 4×6 완성 2건 추가).
# 17~22는 핫멜트(TECHNOMELT) 사례 — 17은 상담 기록 기반, 18~22는 헨켈 공식 TDS의 대표 적용 예시(카드에 '대표 적용 예시' 표기).
# 23~24는 나사고정·배관 실링(LOCTITE 243·577) 사례 — 헨켈 공식 TDS의 대표 적용 예시(카드에 '대표 적용 예시' 표기).
# 문구는 case_studies.json의 공개 사례를 업체·개인 정보 없이 정리한 것.
# 이미지는 images/cases/*.jpg — AI 생성 연출 예시 이미지(실제 고객사 납품 사진 아님).
CASES_MAG_HTML = r'''    <div class="mag-grid">

      <!-- 01 ESS -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/e60hp/" aria-label="ESS(에너지저장장치) 하우징·가스켓 — LOCTITE EA E-60HP 상세 보기">
          <img src="images/cases/ess.jpg" alt="ESS 알루미늄 하우징과 냉각 플레이트 연출 이미지" width="1000" height="625" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>에너지·모터</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">01</span><span class="mag-status">일부 진행중</span></div>
          <h4>ESS(에너지저장장치) 하우징·가스켓</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>AL</span>
            <span class="mag-chip prod">EA E-60HP</span>
            <span class="mag-chip prod">HIC 518·515·574</span>
          </div>
          <p class="mag-key">구조용은 E-60HP 확정 진행(-20~100℃ 내온성), 가스켓은 냉매 장기신뢰성 테스트 중</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/e60hp/" aria-label="ESS 하우징·가스켓 관련 제품 — LOCTITE EA E-60HP 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 02 Housing + Motor -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/e60hp/" aria-label="Housing(AL) + Motor(Steel) 체결 — LOCTITE EA E-60HP 상세 보기">
          <img src="images/cases/motor-housing.jpg" alt="알루미늄 모터 하우징과 스틸 샤프트 결합 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>에너지·모터</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">02</span></div>
          <h4>Housing(AL) + Motor(Steel) 체결</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>AL · Steel</span>
            <span class="mag-chip prod">384+7387</span>
            <span class="mag-chip prod">EA E-60HP</span>
          </div>
          <p class="mag-key">2Step 활성제 방식과 2액형 에폭시 2가지 옵션 제공</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/e60hp/" aria-label="LOCTITE EA E-60HP 상세 보기">EA E-60HP <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/sf7387/" aria-label="LOCTITE SF 7387 상세 보기">SF 7387 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 03 규소강판 코어 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/e30cl/" aria-label="규소강판 코어 적층 — LOCTITE EA E-30CL 상세 보기">
          <img src="images/cases/stator-core.jpg" alt="적층된 원형 규소강판 스태이터 코어 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>에너지·모터</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">03</span></div>
          <h4>규소강판 코어 적층 (원형 스태이터용)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>규소강판</span>
            <span class="mag-chip prod">EA E-30CL</span>
            <span class="mag-chip prod">EA E-60HP</span>
          </div>
          <p class="mag-key">저점도로 적층 작업 용이, 기존 E-60HP와 동일 건·노즐 규격 호환</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/e30cl/" aria-label="LOCTITE EA E-30CL 상세 보기">EA E-30CL <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/e60hp/" aria-label="LOCTITE EA E-60HP 상세 보기">EA E-60HP <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 04 리니어 모터 체결부 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/480/" aria-label="리니어 모터 체결부 — LOCTITE 480 상세 보기">
          <img src="images/cases/linear-motor.jpg" alt="리니어 모터 스테이지의 POM 블록과 SUS 레일 체결부 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>에너지·모터</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">04</span></div>
          <h4>리니어 모터 체결부</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>POM · SUS</span>
            <span class="mag-chip prod">LOCTITE 480</span>
          </div>
          <p class="mag-key">흑색 강인화 순간접착제로 진동 대응 + 도포 여부 육안 확인</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/480/" aria-label="리니어 모터 체결부 관련 제품 — LOCTITE 480 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 05 리모컨 투명 버튼 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/e30cl/" aria-label="리모컨 투명 버튼 본딩 — LOCTITE EA E-30CL 상세 보기">
          <img src="images/cases/remote-button.jpg" alt="투명 PC 버튼과 매트한 컨트롤러 하우징 부품 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>전자·광학</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">05</span></div>
          <h4>리모컨 투명 버튼 본딩 (외관부)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>PC · TPU</span>
            <span class="mag-chip prod">EA E-30CL</span>
          </div>
          <p class="mag-key">순간접착제 백화 우려로 2액형 투명 에폭시 대체 추천(초기 3h/완전 24h)</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/e30cl/" aria-label="리모컨 투명 버튼 본딩 관련 제품 — LOCTITE EA E-30CL 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 06 3D 비전센서 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/3311/" aria-label="3D 비전센서 Lens Bonding — LOCTITE AA 3311 상세 보기">
          <img src="images/cases/vision-lens.jpg" alt="UV 광원 아래 놓인 3D 비전센서 렌즈 모듈 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>전자·광학</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">06</span></div>
          <h4>3D 비전센서 Lens Bonding</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>Glass · PC</span>
            <span class="mag-chip prod">AA 3311</span>
            <span class="mag-chip prod">AA 3321</span>
          </div>
          <p class="mag-key">UV 365nm 경화형 렌즈 전용(UV 조사 설비 필요)</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/3311/" aria-label="LOCTITE AA 3311 상세 보기">AA 3311 <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/3321/" aria-label="LOCTITE AA 3321 상세 보기">AA 3321 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 07 스포츠 고글 렌즈 접착 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/3311/" aria-label="스포츠 고글 렌즈 접착 (PC + PC) — LOCTITE AA 3311 상세 보기">
          <img src="images/cases/sports-goggles.jpg" alt="UV 램프 아래 투명 PC 스포츠 고글 렌즈와 프레임 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>전자·광학</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">07</span></div>
          <h4>스포츠 고글 렌즈 접착 (PC + PC)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>PC · PC</span>
            <span class="mag-chip prod">AA 3311</span>
            <span class="mag-chip prod">AA 3321</span>
          </div>
          <p class="mag-key">PC 렌즈끼리 투명 UV 접착 — 샘플 평가에서 AA 3311 적합 판정</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/3311/" aria-label="LOCTITE AA 3311 상세 보기">AA 3311 <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/3321/" aria-label="LOCTITE AA 3321 상세 보기">AA 3321 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 08 RF 데이터케이블 커넥터 실링 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/e30cl/" aria-label="RF 데이터케이블 커넥터 실링 — LOCTITE EA E-30CL 상세 보기">
          <img src="images/cases/rf-connector.jpg" alt="금도금 RF 동축 커넥터와 2액형 에폭시 노즐 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>전자·광학</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">08</span></div>
          <h4>RF 데이터케이블 커넥터 실링</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>RF 케이블 커넥터</span>
            <span class="mag-chip prod">EA E-30CL</span>
            <span class="mag-chip prod">EA E-60HP</span>
          </div>
          <p class="mag-key">투명 2액형 에폭시로 커넥터부 실링 — 색상·강도 옵션은 EA E-60HP</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/e30cl/" aria-label="LOCTITE EA E-30CL 상세 보기">EA E-30CL <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/e60hp/" aria-label="LOCTITE EA E-60HP 상세 보기">EA E-60HP <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 09 관절경 튜빙세트 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/402/" aria-label="관절경 수술용 튜빙세트 고정 — LOCTITE 402 상세 보기">
          <img src="images/cases/medical-tubing.jpg" alt="투명 의료용 PVC 튜빙과 커넥터 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>의료</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">09</span></div>
          <h4>관절경 수술용 튜빙세트 고정</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>PVC+PC · PVC+ABS</span>
            <span class="mag-chip prod">LOCTITE 402</span>
          </div>
          <p class="mag-key">의료기기 ISO 10993 적합, 국내 조달 가능(수입 불필요)</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/402/" aria-label="관절경 수술용 튜빙세트 고정 관련 제품 — LOCTITE 402 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 10 의료로봇 조인트 나사 고정 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/402/" aria-label="의료로봇 조인트 나사 고정 — LOCTITE 402 상세 보기">
          <img src="images/cases/medical-robot.jpg" alt="의료용 로봇 암 조인트의 금속 나사 체결부 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>의료</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">10</span></div>
          <h4>의료로봇 조인트 나사 고정</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>금속 나사 체결부</span>
            <span class="mag-chip prod">LOCTITE 402</span>
          </div>
          <p class="mag-key">ISO 10993 의료용 — 빠른 경화와 고열 멸균 내열</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/402/" aria-label="의료로봇 조인트 나사 고정 관련 제품 — LOCTITE 402 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 11 로봇 구동모듈 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/480/" aria-label="로봇 구동모듈 조립 — LOCTITE 480 상세 보기">
          <img src="images/cases/robot-module.jpg" alt="플랜지 링과 원형 자석 배열이 보이는 로봇 구동모듈 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>로봇·기계</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">11</span></div>
          <h4>로봇 구동모듈 조립 (마그넷·플랜지·세정)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>Magnet · 플랜지</span>
            <span class="mag-chip prod">480+CPG</span>
            <span class="mag-chip prod">SI 5920/518</span>
            <span class="mag-chip prod">SF 7265</span>
          </div>
          <p class="mag-key">고내충격 마그넷 접착 + 가스켓 + BTX Free 세정제 패키지</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/480/" aria-label="LOCTITE 480 상세 보기">480 <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/si5920/" aria-label="LOCTITE SI 5920 상세 보기">SI 5920 <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/518/" aria-label="LOCTITE 518 상세 보기">518 <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/sf7649/" aria-label="LOCTITE SF 7649 상세 보기">SF 7649 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 12 로봇 모터·하우징 원통 본딩 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/638/" aria-label="로봇 모터·하우징 원통 본딩 (크로메이트 표면) — LOCTITE 638 상세 보기">
          <img src="images/cases/robot-housing.jpg" alt="로봇 모터 로터와 크로메이트 처리 금속 하우징을 조립 직전 정렬한 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>로봇·기계</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">12</span><span class="mag-status">일부 진행중</span></div>
          <h4>로봇 모터·하우징 원통 본딩 (크로메이트 표면)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>금속 모터 · 크로메이트</span>
            <span class="mag-chip prod">LOCTITE 638</span>
            <span class="mag-chip prod">SF 7649</span>
          </div>
          <p class="mag-key">크로메이트(아연계) 표면은 혐기성 경화가 약해질 수 있어 SF 7649 활성제로 보완</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/638/" aria-label="LOCTITE 638 상세 보기">LOCTITE 638 <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/sf7649/" aria-label="LOCTITE SF 7649 상세 보기">SF 7649 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 13 필름히터 커넥터 저압 몰딩 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/pa678/" aria-label="필름히터 커넥터 저압 몰딩 — TECHNOMELT PA 678 상세 보기">
          <img src="images/cases/film-heater.jpg" alt="필름히터 커넥터와 검은 저압 몰딩 커넥터 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>자동차·전장</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">13</span><span class="mag-status">일부 진행중</span></div>
          <h4>필름히터 커넥터 저압 몰딩</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>필름히터 커넥터</span>
            <span class="mag-chip prod">TECHNOMELT PA 678</span>
          </div>
          <p class="mag-key">기존 핫멜트 신뢰성 미달 → 자동차 전장용 PA 678로 저압 몰딩(-40~120℃)</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/pa678/" aria-label="필름히터 커넥터 저압 몰딩 관련 제품 — TECHNOMELT PA 678 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 14 가스센서 케이스 접착 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/406/" aria-label="가스센서 케이스 접착 (PP + PTFE) — LOCTITE 406 상세 보기">
          <img src="images/cases/gas-sensor.jpg" alt="전기화학식 가스센서 모듈과 PP·PTFE 케이스 부품 분해 배치 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>전자·광학</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">14</span><span class="mag-status">일부 진행중</span></div>
          <h4>가스센서 케이스 접착 (PP + PTFE)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>PP · PTFE</span>
            <span class="mag-chip prod">LOCTITE 406</span>
            <span class="mag-chip prod">SF 770</span>
          </div>
          <p class="mag-key">PP·PTFE는 SF 770 프라이머 전처리 후 406 순간접착제로 접합</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/406/" aria-label="LOCTITE 406 상세 보기">LOCTITE 406 <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/sf770/" aria-label="LOCTITE SF 770 상세 보기">SF 770 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 15 화장품 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/e30cl/" aria-label="화장품 Case 접착 — LOCTITE EA E-30CL 상세 보기">
          <img src="images/cases/cosmetic.jpg" alt="투명 아크릴·진주빛 화장품 케이스가 검사 트레이에 정렬된 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>화장품·소비재</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">15</span></div>
          <h4>화장품 Case 접착</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>PVA · Nylon</span>
            <span class="mag-chip prod">EA E-30CL</span>
          </div>
          <p class="mag-key">투명·저점도 스펙 부합, 경화제 비스페놀 극미량(1kg당 1g 미만) 안전 확인</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/e30cl/" aria-label="화장품 Case 접착 관련 제품 — LOCTITE EA E-30CL 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 16 로봇 구동모터 마그넷 접착 -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/e30cl/" aria-label="로봇 구동모터 마그넷 접착 (AL + Magnet) — LOCTITE EA E-30CL 상세 보기">
          <img src="images/cases/magnet-rotor.jpg" alt="로봇 구동모터 로터에 원형 마그넷을 배열한 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>로봇·기계</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">16</span></div>
          <h4>로봇 구동모터 마그넷 접착 (AL + Magnet)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>AL · Magnet</span>
            <span class="mag-chip prod">EA E-30CL</span>
            <span class="mag-chip prod">AA 326</span>
          </div>
          <p class="mag-key">2-Step 테스트에서 마그넷 탈락 — 경화 속도 낮춘 EA E-30CL·AA 326으로 재추천</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/e30cl/" aria-label="LOCTITE EA E-30CL 상세 보기">EA E-30CL <span aria-hidden="true">→</span></a>
            <a class="mag-more" href="/products/326/" aria-label="LOCTITE AA 326 상세 보기">AA 326 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 17 가동형 케이블 커넥터 저압 몰딩 (PA 657) -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/pa657/" aria-label="가동형 케이블 커넥터 저압 몰딩 — TECHNOMELT PA 657 상세 보기">
          <img src="images/cases/cable-connector-molding.jpg" alt="가동형 케이블에 저압 몰딩으로 검게 감싼 원형 커넥터와 금속 하우징 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>핫멜트·몰딩</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">17</span><span class="mag-status">일부 진행중</span></div>
          <h4>가동형 케이블 커넥터 저압 몰딩 (M8·M12·RJ45)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>아연 다이캐스팅 · 플라스틱 인서트</span>
            <span class="mag-chip prod">TECHNOMELT PA 657</span>
          </div>
          <p class="mag-key">에폭시 대체 검토 — 저온 저압 몰딩으로 커넥터 후면·RJ45·M8/M12 성형(-40~100℃)</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/pa657/" aria-label="가동형 케이블 커넥터 저압 몰딩 관련 제품 — TECHNOMELT PA 657 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 18 커넥터·센서 모듈 저압 몰딩 (PA 646) -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/pa646/" aria-label="커넥터·센서 모듈 저압 몰딩 — TECHNOMELT PA 646 상세 보기">
          <img src="images/cases/sensor-module-molding.jpg" alt="검은 폴리아미드로 저압 몰딩된 소형 전자 모듈과 PCB 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>핫멜트·몰딩</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">18</span><span class="mag-status">대표 적용 예시</span></div>
          <h4>커넥터·센서 모듈 저압 몰딩</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>FR4 · 금속 · ABS/PC</span>
            <span class="mag-chip prod">TECHNOMELT PA 646</span>
          </div>
          <p class="mag-key">헨켈 TDS 대표 적용 — 깨지기 쉬운 부품 손상 없이 인캡슐레이션(-40~130℃)</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/pa646/" aria-label="커넥터·센서 모듈 저압 몰딩 관련 제품 — TECHNOMELT PA 646 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 19 고속 카톤 실링·냉동 포장 (SUPRA 100) -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/supra100/" aria-label="고속 카톤 실링·냉동 포장 — TECHNOMELT SUPRA 100 상세 보기">
          <img src="images/cases/carton-sealing.jpg" alt="골판지 상자 봉합면에 핫멜트가 도포되는 포장 라인 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>포장·산업</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">19</span><span class="mag-status">대표 적용 예시</span></div>
          <h4>고속 카톤 실링·냉동 포장</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>골판지 · 인쇄 지함</span>
            <span class="mag-chip prod">TECHNOMELT SUPRA 100</span>
          </div>
          <p class="mag-key">헨켈 TDS 대표 적용 — 빠른 굳음·짧은 오픈 타임으로 고속 라인·냉동 포장 대응</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/supra100/" aria-label="고속 카톤 실링·냉동 포장 관련 제품 — TECHNOMELT SUPRA 100 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 20 케이블 인출부 스트레인 릴리프 몰딩 (PA 657) -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/pa657/" aria-label="케이블 인출부 스트레인 릴리프 몰딩 — TECHNOMELT PA 657 상세 보기">
          <img src="images/cases/cable-strain-relief.jpg" alt="멀티코어 케이블 인출부를 검은 폴리아미드로 몰딩한 스트레인 릴리프 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>핫멜트·몰딩</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">20</span><span class="mag-status">대표 적용 예시</span></div>
          <h4>케이블 인출부 스트레인 릴리프 몰딩</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>케이블 · 와이어 하네스</span>
            <span class="mag-chip prod">TECHNOMELT PA 657</span>
          </div>
          <p class="mag-key">헨켈 TDS 대표 적용 — 케이블 인출부에 직접 몰딩해 굽힘·당김을 분산(-40~100℃, 저온 유연 -50℃)</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/pa657/" aria-label="케이블 인출부 스트레인 릴리프 몰딩 관련 제품 — TECHNOMELT PA 657 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 21 PCB 전자 모듈 포팅 (PA 646) -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/pa646/" aria-label="PCB 전자 모듈 포팅 (방습·절연) — TECHNOMELT PA 646 상세 보기">
          <img src="images/cases/pcb-module-potting.jpg" alt="PCB 실장 부품을 검은 폴리아미드로 포팅해 감싼 전자 모듈 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>핫멜트·몰딩</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">21</span><span class="mag-status">대표 적용 예시</span></div>
          <h4>PCB 전자 모듈 포팅 (방습·절연)</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>FR4 · 금속 · ABS/PC</span>
            <span class="mag-chip prod">TECHNOMELT PA 646</span>
          </div>
          <p class="mag-key">헨켈 TDS 대표 적용 — 저점도로 PCB·전자 모듈을 감싸 방습·절연(절연강도 22 kV/mm, -40~130℃)</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/pa646/" aria-label="PCB 전자 모듈 포팅 관련 제품 — TECHNOMELT PA 646 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 22 포장 트레이 성형·접이식 지함 접착 (SUPRA 100) -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/supra100/" aria-label="포장 트레이 성형·접이식 지함 접착 — TECHNOMELT SUPRA 100 상세 보기">
          <img src="images/cases/tray-forming.jpg" alt="접이식 종이 트레이 모서리 접착면에 핫멜트를 도포하는 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>포장·산업</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">22</span><span class="mag-status">대표 적용 예시</span></div>
          <h4>포장 트레이 성형·접이식 지함 접착</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>인쇄·라커 지함 · 골판지</span>
            <span class="mag-chip prod">TECHNOMELT SUPRA 100</span>
          </div>
          <p class="mag-key">헨켈 TDS 대표 적용 — 트레이 성형·접이식 지함, 인쇄·라커 표면 접착, FDA 간접 식품 접촉 규정 적합</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/supra100/" aria-label="포장 트레이 성형·접이식 지함 접착 관련 제품 — TECHNOMELT SUPRA 100 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 23 펌프·감속기 체결부 나사고정 (LOCTITE 243) -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/243/" aria-label="펌프·감속기 체결부 나사고정 — LOCTITE 243 상세 보기">
          <img src="images/cases/threadlocker-flange.jpg" alt="플랜지 볼트 나사부에 파란 나사고정제를 도포하는 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>산업·설비</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">23</span><span class="mag-status">대표 적용 예시</span></div>
          <h4>펌프·감속기 체결부 나사고정</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>철 · 스테인리스 · 도금면</span>
            <span class="mag-chip prod">LOCTITE 243</span>
          </div>
          <p class="mag-key">헨켈 TDS 대표 적용 — 진동·충격에 의한 볼트 풀림 방지, 스테인리스·도금면도 프라이머 없이 경화</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/243/" aria-label="펌프·감속기 체결부 나사고정 관련 제품 — LOCTITE 243 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

      <!-- 24 금속 배관 나사 이음부 실링·고정 (LOCTITE 577) -->
      <article class="mag-card">
        <a class="mag-thumb" href="/products/577/" aria-label="금속 배관 나사 이음부 실링·고정 — LOCTITE 577 상세 보기">
          <img src="images/cases/pipe-sealant-threads.jpg" alt="스테인리스 배관 나사부에 노란 배관 실런트를 도포하는 연출 이미지" width="800" height="500" loading="lazy" decoding="async">
          <span class="mag-badge"><i></i>배관·플랜트</span>
        </a>
        <div class="mag-body">
          <div class="mag-meta"><span class="mag-num">24</span><span class="mag-status">대표 적용 예시</span></div>
          <h4>금속 배관 나사 이음부 실링·고정</h4>
          <div class="mag-chips">
            <span class="mag-chip mat"><i>피착재</i>스테인리스 · 황동 · 도금면</span>
            <span class="mag-chip prod">LOCTITE 577</span>
          </div>
          <p class="mag-key">헨켈 TDS 대표 적용 — 금속 배관 나사부 누설·풀림 방지, 스테인리스도 활성제 없이 경화·즉시 실링</p>
          <div class="mag-links">
            <a class="mag-more" href="/products/577/" aria-label="금속 배관 나사 이음부 실링·고정 관련 제품 — LOCTITE 577 상세 보기">관련 제품 보기 <span aria-hidden="true">→</span></a>
          </div>
        </div>
      </article>

    </div>'''


def cases_section():
    trust_html = "\n      ".join(
        f'''<li class="trust-card">
        <span class="trust-kicker">{e(k)}</span>
        <h3>{e(t)}</h3>
        <p>{e(p)}</p>
      </li>'''
        for k, t, p in TRUST
    )
    # 카탈로그에 없는 제품 링크가 생기지 않도록 검증
    for pid in re.findall(r'href="/products/([^/\"]+)/"', CASES_MAG_HTML):
        assert pid in BY_ID, pid
    return f'''<!--CASES-START-->
<section class="wrap cases-room" id="cases" aria-labelledby="casesTitle">
    <div class="cases-head">
      <div>
        <p class="eyebrow dark">CASES &amp; TRUST</p>
        <h2 id="casesTitle">적용 <em>사례</em>와 거래 안내</h2>
        <p class="cases-lead">상담에서 다룬 실제 접착 조건과 헨켈 공식 기술자료(TDS)의 대표 적용 예시를 업체·개인 정보 없이 정리했습니다. 같은 재질과 조건이라도 도포 방식·표면 상태에 따라 결과가 달라질 수 있으니, 적용 전 TDS 확인과 시험 접착을 권장합니다.</p>
      </div>
      <div class="cases-actions">
        <a class="cases-cta" href="/recommend/">내 조건으로 맞춤 제품 추천 →</a>
      </div>
    </div>
    <ul class="trust-grid">
      {trust_html}
    </ul>
    <h3 class="cases-sub">적용 사례</h3>
{CASES_MAG_HTML}
    <p class="mag-caption">* 현장 이해를 돕기 위한 연출 예시 이미지이며, 실제 고객사 납품 사진이 아닙니다.</p>
    <p class="cases-more">비슷한 조건의 접착제가 궁금하시면 <a href="/recommend/">맞춤 제품 추천</a>에서 피착재와 사용 환경을 골라 보세요. 품번·제품명으로 <a href="/#docs">기술자료(TDS·SDS)</a>를 찾을 수도 있습니다.</p>
  </section>
  <!--CASES-END-->'''


# ---------------------------------------------------------------------------
# 홈 #guide 기술 가이드 섹션 (2026-12-22)
#   - 플라스틱별 일반 순간접착제 접착 가능 가이드 (guide-plastic-adhesion.png)
#   - 순간접착제 현장 사용 팁 & 안전 수칙 (guide-ca-safety-tips.png)
#   이미지와 같은 내용을 실제 HTML 표·목록으로도 제공해 검색·화면읽기에 대응한다.
# ---------------------------------------------------------------------------
GUIDE_GOOD = [
    ("ABS", "가전 외장재, 키보드 자판, 하우징"),
    ("PS", "프라모델, 투명 용기, 케이스"),
    ("PVC", "창호 프레임, 파이프, 성형품"),
    ("PC", "조명 커버, 방수 케이스, 실드"),
    ("SAN / AS", "투명 주방용품, 서랍재"),
    ("PMMA (아크릴)", "아크릴 판, 가림막, 전시 케이스"),
    ("PA (나일론)", "전기 커넥터, 케이블타이, 공구 외장"),
]
GUIDE_BAD = [
    ("PP", "밀폐용기, 자동차 범퍼·내장재, 수납함"),
    ("PE", "필름, 용기 뚜껑, 배관 파이프"),
    ("PTFE (테프론)", "코팅재, 테이프, 고성능 가스켓"),
    ("POM (아세탈)", "플라스틱 기어, 슬라이딩 부품"),
    ("PET", "페트병, 필름 (접착력 매우 약함)"),
]
GUIDE_TIPS = [
    ("01", "PP·PE 등 난접착물 접착",
     "일반 순간접착제는 접착력이 크게 떨어집니다. <strong>전용 프라이머</strong>로 표면 처리 후 <strong>전용 접착제</strong>를 적용하세요."),
    ("02", '면장갑·목장갑 착용 금지 <span class="tip-warn">(화상 위험)</span>',
     "순간접착제가 섬유에 스며들면 급격히 경화하며 <strong>고열이 발생</strong>합니다. 작업 시 <strong>니트릴 장갑</strong> 또는 <strong>일회용 위생장갑</strong>을 사용하세요."),
    ("03", '물티슈로 닦아내기 금지 <span class="tip-warn">(고열 발생)</span>',
     "물티슈와 닿아도 발열 반응이 일어납니다. 피부나 공구에 묻은 경우 <strong>따뜻한 물에 불리거나 아세톤을 묻힌 천</strong>으로 조심스럽게 제거하세요."),
    ("04", "경화촉진제 사용 주의",
     "경화 시간을 줄이지만 과다 분사 시 <strong>백화 현상</strong>이나 <strong>접착 강도 저하</strong>가 생길 수 있어 소량·적정 거리 분사를 권장합니다."),
]


def _guide_table(rows):
    return "".join(
        f'<tr><th scope="row">{e(k)}</th><td>{e(v)}</td></tr>' for k, v in rows
    )


def guide_section():
    good_rows = _guide_table(GUIDE_GOOD)
    bad_rows = _guide_table(GUIDE_BAD)
    tips_html = "\n".join(
        f'''          <li>
            <span class="tip-no">{e(no)}</span>
            <div>
              <h4>{title}</h4>
              <p>{body}</p>
            </div>
          </li>'''
        for no, title, body in GUIDE_TIPS
    )
    return f'''<!--GUIDE-START-->
<section class="wrap guide-room" id="guide" aria-labelledby="guideTitle">
    <div class="guide-head">
      <div>
        <p class="eyebrow dark">TECHNICAL GUIDE</p>
        <h2 id="guideTitle">접착제 <em>기술 가이드</em></h2>
        <p class="guide-lead">현장에서 자주 묻는 플라스틱 재질별 순간접착제 적용 가능 여부와 순간접착제 사용 팁·안전 수칙을 정리했습니다. 카드를 누르면 크게 볼 수 있고, 아래 표와 항목으로도 확인하실 수 있습니다.</p>
      </div>
      <div class="guide-actions">
        <button type="button" class="guide-cta" data-guide-cta="primer">난접착물·프라이머 견적/기술자료 문의 →</button>
      </div>
    </div>

    <article class="guide-block" id="guide-plastic" aria-labelledby="guidePlasticTitle">
      <div class="guide-block-head">
        <span class="guide-tag good">적용 가능 · 난접착 구분</span>
        <h3 id="guidePlasticTitle">플라스틱별 일반 순간접착제 접착 가능 가이드</h3>
        <p>일반 순간접착제(시아노아크릴레이트)가 잘 붙는 플라스틱과 전용 프라이머·접착제가 필요한 난접착 플라스틱을 구분했습니다.</p>
      </div>
      <div class="guide-cols">
        <div class="guide-figure">
          <button type="button" class="guide-thumb" data-guide-img="images/guide-plastic-adhesion.png" data-guide-cap="플라스틱별 일반 순간접착제 접착 가능 가이드" aria-label="플라스틱별 일반 순간접착제 접착 가능 가이드 이미지 크게 보기">
            <img src="images/guide-plastic-adhesion.png" alt="플라스틱별 일반 순간접착제 접착 가능 가이드 — 잘 붙는 플라스틱 ABS, PS, PVC, PC, SAN/AS, PMMA(아크릴), PA(나일론)와 잘 안 붙는 난접착 플라스틱 PP, PE, PTFE(테프론), POM(아세탈), PET" width="1200" height="1000" loading="lazy" decoding="async">
          </button>
          <p class="guide-figcap"><span>이미지를 누르면 크게 볼 수 있습니다</span><span class="guide-zoom" aria-hidden="true">크게 보기 ⤢</span></p>
        </div>
        <div class="guide-text">
          <h4 class="guide-sub good">잘 붙는 플라스틱 <small>일반 순간접착제 적용 가능</small></h4>
          <div class="guide-table-wrap">
            <table class="guide-table">
              <thead><tr><th scope="col">재질</th><th scope="col">대표 용도</th></tr></thead>
              <tbody>{good_rows}</tbody>
            </table>
          </div>
          <h4 class="guide-sub bad">잘 안 붙는 난접착 플라스틱 <small>전용 프라이머·접착제 필요</small></h4>
          <div class="guide-table-wrap">
            <table class="guide-table guide-table-bad">
              <thead><tr><th scope="col">재질</th><th scope="col">대표 용도</th></tr></thead>
              <tbody>{bad_rows}</tbody>
            </table>
          </div>
          <p class="guide-note">※ 난접착 재질(PP·PE·PTFE·POM)은 전용 프라이머 병용이 필요합니다. 난접착 플라스틱용 프라이머는 <a href="/products/sf770/">LOCTITE SF 770</a> 제품 페이지에서 확인하실 수 있습니다. 일반적 재질 기준 참고용이며, 실제 양산 전 시편 테스트를 권장합니다.</p>
        </div>
      </div>
    </article>

    <article class="guide-block" id="guide-safety" aria-labelledby="guideSafetyTitle">
      <div class="guide-block-head">
        <span class="guide-tag warn">현장 안전 수칙</span>
        <h3 id="guideSafetyTitle">순간접착제 현장 사용 팁 &amp; 안전 수칙</h3>
        <p>B2B 현장 작업 기준으로 꼭 지켜야 할 네 가지입니다. 제품별 상세 취급·안전 정보는 해당 제품의 최신 SDS를 확인하세요.</p>
      </div>
      <div class="guide-cols guide-cols-rev">
        <div class="guide-text">
          <ol class="guide-tips">
{tips_html}
          </ol>
        </div>
        <div class="guide-figure">
          <button type="button" class="guide-thumb" data-guide-img="images/guide-ca-safety-tips.png" data-guide-cap="순간접착제 현장 사용 팁 &amp; 안전 수칙" aria-label="순간접착제 현장 사용 팁 및 안전 수칙 이미지 크게 보기">
            <img src="images/guide-ca-safety-tips.png" alt="순간접착제 현장 사용 팁 및 안전 수칙 — 01 PP·PE 등 난접착물 접착, 02 면장갑·목장갑 착용 금지(화상 위험), 03 물티슈로 닦아내기 금지(고열 발생), 04 경화촉진제 사용 주의" width="1200" height="1000" loading="lazy" decoding="async">
          </button>
          <p class="guide-figcap"><span>이미지를 누르면 크게 볼 수 있습니다</span><span class="guide-zoom" aria-hidden="true">크게 보기 ⤢</span></p>
        </div>
      </div>
    </article>

    <div class="guide-foot">
      <p>붙이는 재질과 사용 환경을 알려 주시면 적용 가능한 제품과 프라이머를 확인해 안내드립니다. <a href="/recommend/">맞춤 제품 추천 →</a></p>
      <button type="button" class="guide-cta" data-guide-cta="primer">난접착물·프라이머 견적/기술자료 문의</button>
    </div>
</section>
<!--GUIDE-END-->'''


def guide_callout_html(p):
    # 제품 상세 페이지(순간접착제·난접착 프라이머)의 기술 사양 아래에 붙이는 기술 가이드 안내 상자
    if p["cat"] == "instant":
        title = "플라스틱 재질별 접착 가능 여부가 궁금하신가요?"
        desc = "일반 순간접착제가 잘 붙는 플라스틱과 전용 프라이머·접착제가 필요한 난접착 플라스틱(PP·PE·PTFE·POM), 현장 안전 수칙을 기술 가이드에서 확인하세요."
    elif p["id"] == "sf770":
        title = "난접착 플라스틱에는 프라이머 병용이 필요합니다"
        desc = "PP·PE 등 잘 붙지 않는 플라스틱은 전용 프라이머로 표면 처리한 뒤 순간접착제를 적용하세요. 재질별 접착 가능 여부와 현장 안전 수칙을 기술 가이드에서 확인하세요."
    else:
        return ""
    return f'''
        <div class="p-guide-box" aria-label="접착제 기술 가이드 안내">
          <p class="p-guide-kicker">TECHNICAL GUIDE</p>
          <strong>{e(title)}</strong>
          <p>{e(desc)}</p>
          <div class="p-guide-links">
            <a href="/#guide-plastic">플라스틱별 접착 가이드 →</a>
            <a href="/#guide-safety">순간접착제 안전 수칙 →</a>
          </div>
        </div>'''



# ---------------------------------------------------------------------------
# 홈 index.html 갱신
# ---------------------------------------------------------------------------
def product_list_block():
    out = ["<!--PRODUCT-LIST-START-->",
           '<section class="wrap seo-list"><details><summary>전체 제품 목록 한눈에 보기</summary>',
           '<p class="fine">단가·재고·납기는 견적 시 안내드립니다.</p>']
    for cat in SHOP["categories"]:
        items = [p for p in PRODUCTS if p["cat"] == cat["id"]]
        if not items:
            continue
        out.append(f'<h3>{e(cat["name"])}</h3><ul>')
        for p in items:
            out.append(
                f'<li><a href="/products/{e(p["id"])}/"><strong>{e(p["brand"])} {e(p["model"])}</strong> {e(p["title"])}</a> - {e(sizes_text(p))}</li>'
            )
        out.append("</ul>")
    out.append("</details></section>")
    out.append("<!--PRODUCT-LIST-END-->")
    return "\n".join(out)


def update_index():
    path = os.path.join(ROOT, "index.html")
    with open(path, encoding="utf-8") as f:
        s = f.read()
    original = s

    # 1) 전체 제품 목록 (<details>) — 각 항목에 /products/{id}/ 링크
    s2, n = re.subn(
        r"<!--PRODUCT-LIST-START-->.*?<!--PRODUCT-LIST-END-->",
        lambda m: product_list_block(),
        s,
        flags=re.S,
    )
    assert n == 1, "PRODUCT-LIST markers not found"
    s = s2

    # 2) #cases 섹션 — #docs 섹션 앞(기술자료실 위), #faq 앞
    cases_block = cases_section()
    if "<!--CASES-START-->" in s:
        s, n = re.subn(r"<!--CASES-START-->.*?<!--CASES-END-->", lambda m: cases_block, s, flags=re.S)
        assert n == 1
    else:
        marker = '  <section class="wrap docs-room" id="docs"'
        assert marker in s, "docs section marker not found"
        s = s.replace(marker, cases_block + "\n\n" + marker, 1)

    # 2-1) #guide 기술 가이드 섹션 — #cases 뒤, #docs 앞
    guide_block = guide_section()
    for pid in re.findall(r'href="/products/([^/]+)/"', guide_block):
        assert pid in BY_ID, pid
    if "<!--GUIDE-START-->" in s:
        s, n = re.subn(r"<!--GUIDE-START-->.*?<!--GUIDE-END-->", lambda m: guide_block, s, flags=re.S)
        assert n == 1
    else:
        docs_marker = '  <section class="wrap docs-room" id="docs"'
        assert docs_marker in s, "docs section marker not found"
        s = s.replace(docs_marker, guide_block + "\n\n" + docs_marker, 1)

    # 3) RSS alternate link (canonical 바로 뒤)
    if 'rel="alternate" type="application/rss+xml"' not in s:
        canonical = '<link rel="canonical" href="https://taesansolution.co.kr/">'
        assert canonical in s
        s = s.replace(
            canonical,
            canonical
            + '\n  <link rel="alternate" type="application/rss+xml" title="태산솔루션 RSS" href="https://taesansolution.co.kr/rss.xml">',
            1,
        )

    # 4) ItemList JSON-LD 의 각 제품 url 을 상세 페이지로 갱신
    def fix_itemlist(m):
        raw = m.group(1)
        if '"ItemList"' not in raw:
            return m.group(0)
        obj = json.loads(raw)
        items = obj.get("itemListElement", [])
        assert len(items) == 76, len(items)
        by_sku = {}
        for p in PRODUCTS:
            by_sku.setdefault((p["brand"], p["model"]), p)
            by_sku.setdefault((None, p["model"]), p)
        for it in items:
            prod = it["item"]
            p = by_sku.get((prod.get("brand", {}).get("name"), prod.get("sku"))) or by_sku.get((None, prod.get("sku")))
            if p is None:
                # sku 가 모델명과 다른 경우(예: '에폭시 건') — 이름으로 찾는다
                for cand in PRODUCTS:
                    if prod.get("name", "").startswith(display_name(cand)) or cand["title"] in prod.get("name", ""):
                        p = cand
                        break
            assert p is not None, prod
            prod["url"] = page_url(p)
        return '<script type="application/ld+json">' + jld(obj) + "</script>"

    s, n = re.subn(
        r'<script type="application/ld\+json">(\{.*?\})</script>',
        fix_itemlist,
        s,
        flags=re.S,
    )
    assert n >= 1

    if s != original:
        with open(path, "w", encoding="utf-8") as f:
            f.write(s)
    return s != original


# ---------------------------------------------------------------------------
# sitemap.xml · rss.xml · robots.txt
# ---------------------------------------------------------------------------
def write_sitemap():
    rows = []
    rows.append(
        f'  <url><loc>{BASE}/</loc><lastmod>{HOME_UPDATED}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>'
    )
    rows.append(
        f'  <url><loc>{BASE}/recommend/</loc><lastmod>{TODAY}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>'
    )
    if BLOG_POSTS:
        blog_updated = BLOG_POSTS[0]["date"]
        rows.append(
            f'  <url><loc>{BASE}/blog/</loc><lastmod>{blog_updated}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>'
        )
        for post in BLOG_POSTS:
            rows.append(
                f'  <url><loc>{BASE}/blog/{post["dir"]}/</loc><lastmod>{post["date"]}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>'
            )
    for p in PRODUCTS:
        rows.append(
            f'  <url><loc>{page_url(p)}</loc><lastmod>{TODAY}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>'
        )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(rows)
        + "\n</urlset>\n"
    )
    ET.fromstring(xml)
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write(xml)
    return xml.count("<url>")


def rfc822_kst(y, m, d, hh=9, mm=0):
    dt = datetime.datetime(y, m, d, hh, mm, tzinfo=datetime.timezone(datetime.timedelta(hours=9)))
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    return f"{days[dt.weekday()]}, {dt.day:02d} {months[dt.month-1]} {dt.year} {dt.hour:02d}:{dt.minute:02d}:00 +0900"


def write_rss():
    pub = rfc822_kst(2026, 12, 19)
    items = []
    items.append({
        "title": "헨켈 공식대리점 태산솔루션 | 대전·전국 록타이트 산업용 접착제",
        "link": f"{BASE}/",
        "description": "헨켈 공식대리점 태산솔루션. 록타이트(LOCTITE)·테크노멀트(TECHNOMELT) 정품 산업용 접착제 견적·전국 납품. 대전 서구 도안동, 010-9485-9738.",
    })
    items.append({
        "title": "헨켈·록타이트 산업용 접착제 맞춤 제품 추천 | 태산솔루션",
        "link": f"{BASE}/recommend/",
        "description": "피착재와 사용 환경을 고르면 맞는 헨켈·록타이트 산업용 접착제를 추천해 드립니다. 추천 결과에서 바로 견적·자료 요청까지 이어집니다.",
    })
    for post in BLOG_POSTS:
        y, mo, d = (int(x) for x in post["date"].split("-"))
        items.append({
            "title": post["title"],
            "link": f"{BASE}/blog/{post['dir']}/",
            "description": post.get("desc") or post.get("excerpt", ""),
            "pubDate": rfc822_kst(y, mo, d),
        })
    for p in PRODUCTS:
        items.append({
            "title": page_title(p),
            "link": page_url(p),
            "description": meta_description(p),
        })
    out = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
        "<channel>",
        "  <title>태산솔루션 | 록타이트·테크노멀트 산업용 접착제</title>",
        f"  <link>{BASE}/</link>",
        "  <description>헨켈 공식대리점 태산솔루션의 LOCTITE·TECHNOMELT 정품 산업용 접착제 제품 안내, TDS·SDS 자료 요청, 맞춤 제품 추천, 기술 블로그.</description>",
        "  <language>ko</language>",
        f'  <atom:link href="{BASE}/rss.xml" rel="self" type="application/rss+xml"/>',
        f"  <lastBuildDate>{rfc822_kst(*[int(x) for x in BLOG_POSTS[0]['date'].split('-')]) if BLOG_POSTS else pub}</lastBuildDate>",
    ]
    for it in items:
        out.append("  <item>")
        out.append(f"    <title>{xml_escape(it['title'])}</title>")
        out.append(f"    <link>{xml_escape(it['link'])}</link>")
        out.append(f'    <guid isPermaLink="true">{xml_escape(it["link"])}</guid>')
        out.append(f"    <description>{xml_escape(it['description'])}</description>")
        out.append(f"    <pubDate>{it.get('pubDate', pub)}</pubDate>")
        out.append("  </item>")
    out += ["</channel>", "</rss>", ""]
    xml = "\n".join(out)
    root = ET.fromstring(xml)
    assert root.tag == "rss" and root.attrib.get("version") == "2.0"
    assert len(root.findall("./channel/item")) == 78 + len(BLOG_POSTS)
    with open(os.path.join(ROOT, "rss.xml"), "w", encoding="utf-8") as f:
        f.write(xml)
    return len(items)


def write_robots():
    txt = (
        "User-agent: *\n"
        "Allow: /\n"
        "\n"
        "# Naver Search crawler (Yeti)\n"
        "User-agent: Yeti\n"
        "Allow: /\n"
        "\n"
        "Sitemap: https://taesansolution.co.kr/sitemap.xml\n"
        "\n"
        "# RSS feed: https://taesansolution.co.kr/rss.xml\n"
    )
    with open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(txt)
    return txt


# ---------------------------------------------------------------------------
# 실행
# ---------------------------------------------------------------------------
def main():
    prod_root = os.path.join(ROOT, "products")
    os.makedirs(prod_root, exist_ok=True)
    for p in PRODUCTS:
        d = os.path.join(prod_root, p["id"])
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(product_page(p))

    changed = update_index()
    n_sitemap = write_sitemap()
    n_rss = write_rss()
    write_robots()

    print(f"product pages: {len(PRODUCTS)}")
    print(f"index.html updated: {changed}")
    print(f"sitemap urls: {n_sitemap}")
    print(f"rss items: {n_rss}")


if __name__ == "__main__":
    main()
