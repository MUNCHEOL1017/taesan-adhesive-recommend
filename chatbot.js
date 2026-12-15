/* 자동응답 상담 챗봇. 사이트에 있는 정보만으로 답합니다(서버·AI 호출 없음, 입력 내용 저장 안 함).
   카카오톡 채널을 만들면 products.js 의 company.kakao 에 채널 주소(https://pf.kakao.com/...)를 넣으세요. */
(() => {
  const S = window.SHOP, C = S.company;
  const F = window.FEATURES || {}, D = window.DETAILS || {}, B = window.BOX || {};
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const byId = Object.fromEntries(S.products.map((p) => [p.id, p]));
  const tel = "tel:" + C.phone.replace(/\D/g, "");

  // ---------- 품번 찾기 ----------
  const patterns = S.products.filter((p) => p.cat !== "tool").map((p) => {
    let body;
    if (p.id === "supra100") body = "(?:supra|수프라)\\s*100";
    else if (p.brand === "TECHNOMELT") body = "(?:pa\\s*)?" + p.model.replace(/\D/g, "");
    else body = p.model.toLowerCase().replace(/^e-/, "e\\s*-?\\s*").replace(/^m-/, "m\\s*-?\\s*").replace("hp", "\\s*hp").replace("cl", "\\s*cl");
    return [p.id, new RegExp("(^|[^0-9a-z.])(?:aa|ea|sf|si)?\\s*" + body + "(?![0-9a-z])(?!\\s*(?:ml|g|kg|l|℃|도|개|원)(?![a-z]))", "i")];
  });
  const findProducts = (q) => patterns.filter(([, re]) => re.test(q)).map(([id]) => byId[id]);

  // ---------- 기술자료(TDS·SDS) 바로가기 ----------
  const A = (href, label, ext) => `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${label}</a>`;
  const sdsUrl = "https://mysds.henkel.com/index.html#/appSelection";
  const tdsUrl = (p) => "https://tdx.henkel.com/com/en.html?searchTerm=" + encodeURIComponent(`${p.brand.split(" ")[0]} ${p.model}`);
  const reqMail = (p) => `mailto:${C.email}?subject=${encodeURIComponent("[태산솔루션] 기술자료 요청 - " + (p ? p.model : ""))}&body=${encodeURIComponent(["요청 자료(TDS / SDS / RoHS / 성적서):", "제품: " + (p ? `${p.brand} ${p.model}` : ""), "회사명:", "담당자:", "받으실 이메일:", ""].join("\n"))}`;
  const docRow = (p) => p.cat === "tool" ? "" : `<div class="tsb-docs">${A(tdsUrl(p), "TDS 바로 열기", 1)}${A(sdsUrl, "SDS(MSDS) 찾기", 1)}${A(reqMail(p), "RoHS·성적서 요청")}</div>`;

  // ---------- 답변 조각 ----------
  const openBtn = (p) => `<button type="button" class="tsb-link" data-open="${p.id}">${esc(p.model)} 상세 보기</button>`;
  function productCard(p) {
    const f = F[p.id] || { cert: [], key: p.tags };
    const sizes = p.sizes.map((s) => {
      const box = (B[p.id] || {})[s.label];
      return `<li>${esc(s.label)} : ${s.price ? s.price.toLocaleString("ko-KR") + "원" : "견적 시 안내"}${box ? ` (1박스 ${box}개)` : ""}</li>`;
    }).join("");
    return `<div class="tsb-card"><b>${esc(p.brand)} ${esc(p.model)}</b><span>${esc(p.title)}</span>${p.overseas ? "<span><b>해외배송 상품</b></span>" : ""}
      <span>${[...f.cert, ...f.key].map(esc).join(" · ")}</span><ul>${sizes}</ul>
      <span class="tsb-small">단가·재고·납기는 견적 시 안내드립니다.</span>${openBtn(p)}${docRow(p)}</div>`;
  }
  const list = (ids, certs) => `<div class="tsb-list">${ids.filter((id) => byId[id]).map((id) => {
    const p = byId[id];
    return `<button type="button" class="tsb-link" data-open="${id}">${esc(p.model)} · ${esc(certs ? ((F[id] || {}).cert || []).join(", ") : p.title)}</button>`;
  }).join("")}</div>`;

  function contact(question) {
    const body = `문의 내용: ${question || ""}\n회사명:\n담당자:\n연락처:\n`;
    const mail = `mailto:${C.email}?subject=${encodeURIComponent("[태산솔루션] 제품 문의")}&body=${encodeURIComponent(body)}`;
    return `<div class="tsb-contact">${C.kakao ? `<a class="kakao" href="${esc(C.kakao)}" target="_blank" rel="noopener">카카오톡 상담</a>` : ""}<a href="${tel}">전화 ${esc(C.phone)}</a><a href="${esc(mail)}">메일 문의</a></div>`;
  }

  // 소재·용도별 추천 (위에서부터 먼저 맞는 것)
  const GUIDES = [
    [/pp\b|pe\b|ptfe|폴리프로필렌|폴리에틸렌|테프론|난접착/i, "PP·PE·PTFE 같은 난접착 소재는 SF 770 프라이머와 순간접착제를 함께 씁니다.", ["sf770", "401", "406"]],
    [/나사|볼트|너트|풀림/, "나사 풀림 방지는 분해 여부로 고릅니다. 242는 분해 가능(중강도), 263·272·277은 고강도입니다.", ["242", "263", "272", "277"]],
    [/배관|누설|누수|밀봉|실링|씰|파이프/, "금속 배관 나사부 밀봉용입니다. 565는 분해가 쉽고, 577은 중강도입니다.", ["565", "577"]],
    [/베어링|샤프트|축|부싱|압입|리테이/, "베어링·축 같은 원통 부품 고정제입니다.", ["609", "620", "648"]],
    [/uv|자외선|광경화/i, "빛으로 굳히는 접착제입니다. 한쪽 소재는 빛이 통과해야 합니다.", ["3311", "3321", "3491", "3494"]],
    [/유리|투명/, "유리·투명 접착에 많이 쓰는 제품입니다.", ["3494", "3491", "e30cl"]],
    [/고무|epdm/i, "고무 접착에 쓰는 순간접착제입니다.", ["406", "480", "401"]],
    [/에폭시|구조|강력|2액/, "2액형 에폭시 구조용 접착제입니다.", ["e60hp", "e30cl", "m121hp"]],
    [/고온|내열|뜨거|열에|\d{2,3}\s*(?:도|℃)/, "내열이 필요할 때 보는 제품입니다. 용도(순간접착·나사·베어링)를 알려주시면 더 좁혀 드립니다.", ["402", "272", "620", "648"]],
    [/냄새|백화|하얗|외관/, "냄새와 백화가 적은 순간접착제입니다.", ["403", "460"]],
    [/커넥터|몰딩|핫멜트|전장|하네스/, "저압 몰딩용 핫멜트입니다.", ["pa657", "pa678", "pa646"]],
    [/박스|포장|카톤/, "박스 포장용 핫멜트입니다.", ["supra100"]],
    [/플라스틱|abs|아크릴|pvc/i, "플라스틱 접착에 먼저 보는 제품입니다. 소재 이름을 정확히 알려주시면 좋습니다.", ["401", "406", "435"]],
    [/금속|철|알루미늄|스테인/, "금속 접착에 먼저 보는 제품입니다.", ["480", "401", "e60hp"]],
    [/순간/, "대표적인 순간접착제입니다.", ["401", "495", "406", "460"]],
  ];
  const withCert = (re) => S.products.filter((p) => ((F[p.id] || {}).cert || []).some((c) => re.test(c))).map((p) => p.id);
  const trial = '<span class="tsb-small">소재·조건에 따라 결과가 달라지니 시험 접착 후 적용해 주세요.</span>';
  const docs = '<a href="https://tdx.henkel.com/com/en.html" target="_blank" rel="noopener">TDS 찾기(헨켈)</a> · <a href="https://mysds.henkel.com/index.html#/appSelection" target="_blank" rel="noopener">SDS(MSDS) 찾기</a>';

  const DOC_RE = /tds|msds|sds|rohs|reach|자료|성적서|데이터\s*시트|datasheet|물질안전|인증서|스펙|규격서/i;
  function answer(q) {
    const out = [];
    const found = findProducts(q).slice(0, 3);
    if (found.length) {
      if (DOC_RE.test(q)) { out.push(`${found.map((p) => `<b>${esc(p.brand)} ${esc(p.model)}</b>`).join(", ")} 기술자료입니다. 버튼을 누르면 헨켈 공식 자료가 열립니다.` + found.map(docRow).join("") + `<span class="tsb-small">RoHS·시험성적서처럼 공개되지 않은 자료는 '요청' 버튼으로 메일을 보내 주시면 보내드립니다.</span>`); return out; }
      out.push(found.map(productCard).join(""));
      if (/납기|재고|배송|언제|할인|수량|대량|견적|적합|가능|써도|사용해도/.test(q)) out.push("이 부분은 담당자가 확인해 드려야 정확합니다." + contact(q));
      return out;
    }
    if (/건\b|디스펜서|노즐|토출/.test(q)) return ["도포용 부자재입니다." + list(["gun", "nozzle"])];
    if (/반품|환불|교환|결제|입금|계산서|외상|샘플/.test(q)) return ["거래 조건은 담당자가 안내해 드립니다." + contact(q)];
    if (DOC_RE.test(q)) return [`기술자료(TDS·SDS)는 <b>품번</b>을 알려주시면 바로 열리는 버튼을 드립니다. 아래에서 고르시거나 품번(예: <b>401 TDS</b>)을 입력해 주세요.` + list(["401", "403", "406", "480", "495", "242", "243", "263", "272", "3311", "3321", "e60hp"].filter((id) => byId[id]), false).replace(/data-open="([^"]+)"/g, 'data-ask="$1"') + `<span class="tsb-small">전체 검색: ${docs}</span>` + contact(q)];
    const certs = [[/의료|iso|10993|생체/i, /ISO-10993/, "ISO-10993 생체적합성 시험 제품입니다. 의료기기 적용 가능 여부는 반드시 TDS 확인과 상담이 필요합니다."],
      [/음용수|식수|wras/i, /NSF\/ANSI 61|WRAS/, "음용수 관련 인증 표시가 있는 제품입니다. 적용 범위는 인증서로 확인해야 합니다."],
      [/식품|nsf/i, /NSF/, "NSF 표시가 있는 제품입니다. 표시 종류마다 쓸 수 있는 범위가 달라 인증서 확인이 필요합니다."],
      [/가스|dvgw/i, /DVGW/, "DVGW 가스 인증 표시 제품입니다."],
      [/군납|mil|국방/i, /MIL/, "MIL 규격 표시 제품입니다."]];
    const cert = certs.find(([re]) => re.test(q));
    if (cert) return [cert[2] + list(withCert(cert[1]), true) + contact(q)];
    const guide = GUIDES.find(([re]) => re.test(q));
    if (guide) return [guide[1] + list(guide[2]) + trial];
    if (/납기|재고|배송|택배/.test(q)) return ["재고와 납기는 품번·수량을 확인한 뒤 안내드립니다." + contact(q)];
    if (/견적|주문|구매|어떻게 사/.test(q)) return ["원하는 제품에서 '선택하기' → '견적함에 담기'를 누른 뒤, 견적함에서 메일로 보내거나 내용을 복사해 보내주세요." + contact(q)];
    if (/가격|단가|얼마/.test(q)) return ["단가는 견적서로 안내드립니다. 품번을 알려주시면 제품 정보를 보여드립니다. 예: <b>401</b>, <b>577</b>"];
    if (/전화|연락|상담|메일|카톡|카카오|담당|사람/.test(q)) return ["아래로 연락 주세요." + contact(q)];
    if (/주소|위치|회사|사업자/.test(q)) return [`${esc(C.name)} · 대표 ${esc(C.ceo)}<br>${esc(C.address)}` + contact(q)];
    if (/^(안녕|반갑|hi|hello|ㅎㅇ)/i.test(q)) return ["안녕하세요. 품번이나 붙이려는 소재·용도를 말씀해 주세요."];
    return ["자동응답으로는 정확히 답하기 어려운 내용입니다. 품번이나 소재·용도를 알려주시거나, 담당자에게 바로 문의해 주세요." + contact(q)];
  }

  // ---------- 화면 ----------
  const robot = `<svg viewBox="0 0 48 48" aria-hidden="true"><line x1="24" y1="5" x2="24" y2="12" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="5" r="3.5" fill="#fff"/><rect x="3" y="22" width="5" height="11" rx="2.5" fill="#fff"/><rect x="40" y="22" width="5" height="11" rx="2.5" fill="#fff"/><rect x="8" y="12" width="32" height="30" rx="10" fill="#fff"/><circle cx="18" cy="25" r="4" fill="#14213d"/><circle cx="30" cy="25" r="4" fill="#14213d"/><path d="M17 33q7 6 14 0" fill="none" stroke="#14213d" stroke-width="3" stroke-linecap="round"/></svg>`;

  const css = document.createElement("style");
  css.textContent = `
.tsb-open{position:fixed;right:16px;bottom:16px;z-index:25;display:flex;flex-direction:column;align-items:flex-end;gap:8px;border:0;background:none;padding:0;cursor:pointer;font-family:inherit}
.tsb-open[hidden]{display:none}
.tsb-bubble{background:#fff;color:#14213d;border:2px solid #ff7a1a;border-radius:16px 16px 4px 16px;padding:9px 14px;font-size:13px;font-weight:800;box-shadow:0 8px 22px rgba(10,15,28,.2);white-space:nowrap;transition:opacity .4s}
.tsb-bubble.off{opacity:0;pointer-events:none}
.tsb-face{position:relative;width:76px;height:76px;border-radius:50%;background:linear-gradient(135deg,#ff9a2e,#ff5a1f);border:3px solid #fff;box-shadow:0 12px 30px rgba(255,90,31,.5);display:grid;place-items:center;align-self:flex-end;animation:tsb-bob 2.4s ease-in-out infinite}
.tsb-face::before{content:'';position:absolute;inset:-3px;border-radius:50%;border:3px solid #ff7a1a;animation:tsb-ring 2s ease-out infinite}
.tsb-face svg{width:48px;height:48px}
.tsb-tag{position:absolute;bottom:-7px;left:50%;transform:translateX(-50%);background:#14213d;color:#fff;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:800;white-space:nowrap}
.tsb-open:hover .tsb-face{filter:brightness(1.08)}
.tsb header .tsb-who{display:flex;align-items:center;gap:10px}
.tsb header .tsb-who svg{width:36px;height:36px;background:linear-gradient(135deg,#ff9a2e,#ff5a1f);border-radius:50%;padding:4px}
@keyframes tsb-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes tsb-ring{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.45);opacity:0}}
@media (max-width:600px){.tsb-face{width:64px;height:64px}.tsb-face svg{width:40px;height:40px}}
@media (prefers-reduced-motion:reduce){.tsb-face,.tsb-face::before{animation:none}.tsb-face::before{display:none}}
.tsb{position:fixed;right:16px;bottom:16px;z-index:26;width:min(370px,calc(100vw - 24px));height:min(560px,calc(100vh - 90px));display:flex;flex-direction:column;background:#fff;color:#131a2a;border:1px solid #d7dbe4;border-radius:18px;box-shadow:0 18px 48px rgba(10,15,28,.3);overflow:hidden}
.tsb[hidden]{display:none}
.tsb header{display:flex;justify-content:space-between;align-items:center;background:#14213d;color:#fff;padding:12px 16px}
.tsb header small{display:block;font-size:11px;opacity:.75}
.tsb header button{background:none;border:0;color:#fff;font-size:22px;cursor:pointer}
.tsb-log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#f5f7fb;font-size:13px;line-height:1.55}
.tsb-msg{max-width:92%;border-radius:14px;padding:9px 12px;background:#fff;align-self:flex-start;box-shadow:0 1px 3px rgba(10,15,28,.08)}
.tsb-msg.me{align-self:flex-end;background:#1f5eff;color:#fff}
.tsb-card{display:flex;flex-direction:column;gap:3px}
.tsb-card+.tsb-card{border-top:1px solid #e5e8ef;margin-top:8px;padding-top:8px}
.tsb-card ul{margin:4px 0;padding-left:18px}
.tsb-small{display:block;font-size:11px;color:#6a7285;margin-top:4px}
.tsb-link{display:block;text-align:left;background:#eef2ff;border:0;border-radius:8px;color:#1d3fa8;font:600 12px inherit;font-family:inherit;padding:7px 10px;margin-top:5px;cursor:pointer}
.tsb-list{margin-top:4px}
.tsb-docs{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
.tsb-docs a{border:1px solid #1f5eff;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:700;color:#1f5eff;text-decoration:none;background:#fff}
.tsb-docs a:first-child{background:#1f5eff;color:#fff}
.tsb-contact{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
.tsb-contact a{border:1px solid #cfd5e2;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:700;color:#131a2a;text-decoration:none;background:#fff}
.tsb-contact a.kakao{background:#fee500;border-color:#fee500}
.tsb-quick{display:flex;flex-wrap:wrap;gap:5px;padding:8px 10px;border-top:1px solid #e5e8ef}
.tsb-quick button{flex:0 0 auto;border:1px solid #cfd5e2;background:#fff;color:#131a2a;border-radius:999px;padding:5px 11px;font-size:12px;cursor:pointer}
.tsb form{display:flex;gap:6px;padding:0 10px 10px}
.tsb input{flex:1;min-width:0;border:1px solid #cfd5e2;border-radius:999px;padding:9px 13px;font-size:14px}
.tsb form button{border:0;border-radius:999px;background:#1f5eff;color:#fff;font-weight:700;padding:0 15px;cursor:pointer}`;
  document.head.appendChild(css);

  const quick = [["제품 추천", "추천"], ["나사 풀림", "나사 풀림 방지"], ["배관 밀봉", "배관 밀봉"], ["의료 인증", "의료 인증"], ["기술자료 TDS·SDS", "기술자료"], ["견적 방법", "견적 방법"], ["상담 연결", "상담 연결"]];
  document.body.insertAdjacentHTML("beforeend", `
    <button type="button" class="tsb-open" aria-label="상담 챗봇 열기"><span class="tsb-bubble">궁금한 점, 바로 답해 드려요!</span><span class="tsb-face">${robot}<span class="tsb-tag">챗봇 상담</span></span></button>
    <section class="tsb" hidden aria-label="상담 챗봇">
      <header><div class="tsb-who">${robot}<div><b>태산솔루션 챗봇</b><small>자동응답 · 개인정보는 입력하지 마세요</small></div></div><button type="button" aria-label="닫기">×</button></header>
      <div class="tsb-log" aria-live="polite"></div>
      <div class="tsb-quick">${quick.map(([label, q]) => `<button type="button" data-q="${q}">${label}</button>`).join("")}</div>
      <form><input type="text" maxlength="200" placeholder="예: 401 가격, 고무 접착" aria-label="질문 입력"><button type="submit">보내기</button></form>
    </section>`);

  const launcher = document.querySelector(".tsb-open"), panel = document.querySelector(".tsb");
  const log = panel.querySelector(".tsb-log"), input = panel.querySelector("input");
  function say(html, me) {
    const div = document.createElement("div");
    div.className = "tsb-msg" + (me ? " me" : "");
    div.innerHTML = html;
    log.appendChild(div);
    log.scrollTop = me ? log.scrollHeight : div.offsetTop - log.offsetTop - 8;
  }
  function ask(q) {
    q = q.trim();
    if (!q) return;
    say(esc(q), true);
    if (q === "추천") say("붙이려는 <b>소재</b>나 <b>용도</b>를 말씀해 주세요. 예: 고무와 금속 접착, 베어링 고정, 배관 누설");
    else answer(q).forEach((html) => say(html));
  }
  const toggle = (open) => {
    panel.hidden = !open;
    launcher.hidden = open;
    if (!open) return;
    if (!log.children.length) say("안녕하세요, 태산솔루션입니다. <b>품번</b>(예: 401, 577)이나 <b>붙이려는 소재·용도</b>를 말씀해 주세요.");
    input.focus();
  };
  launcher.addEventListener("click", () => toggle(true));
  panel.querySelector("header button").addEventListener("click", () => toggle(false));
  log.addEventListener("click", (e) => { const b = e.target.closest("[data-ask]"); if (b && byId[b.dataset.ask]) ask(byId[b.dataset.ask].model + " TDS"); });
  panel.querySelector(".tsb-quick").addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) ask(b.dataset.q); });
  panel.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); input.value = ""; });
  if (window.matchMedia && matchMedia("(max-width:600px)").matches) setTimeout(() => launcher.querySelector(".tsb-bubble").classList.add("off"), 6000);
  window.TSBot = { answer, findProducts };
})();
