/* 견적서 바로 출력: 견적함(또는 제품 하나)의 내용을 견적서 양식으로 보여 주고, 인쇄·PDF 저장·요청 보내기를 지원합니다.
   '요청 보내기'를 누르면 입력 내용이 EmailJS를 거쳐 회사 메일로 전달됩니다(그 외 저장·전송 없음). window.TSQuote.open(lines, buyer) 로 엽니다.
   lines: [{ id, size, qty }], buyer: { company, person, phone, bizno, email, address } (모두 선택) */
(() => {
  "use strict";
  const S = window.SHOP, C = S.company, B = window.BOX || {};
  // 견적 요청 자동 발송(EmailJS). 추천 도구(/recommend/)와 같은 계정·템플릿을 쓴다(공개키는 원래 공개용 값).
  const EMAILJS_PUBLIC_KEY = "FKLgdNe2AH-a3OEIn", EMAILJS_SERVICE_ID = "service_vnb6yee", EMAILJS_TEMPLATE_ID = "template_x0yle5n";
  let sending = false;
  const byId = Object.fromEntries(S.products.map((p) => [p.id, p]));

  // ---------- 견적함·견적서 화면이 함께 쓰는 공용 기능 (window.TSShare) ----------
  const sentLog = { text: "", at: 0 };
  const escH = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // 복사는 반드시 카카오톡 창을 열기 '전에' 한다. 새 창을 열면 포커스가 그쪽으로 옮겨져 브라우저가 복사를 거부한다(예전에 채팅창이 비어 열린 원인).
  function copyNow(text) {
    let ok = false;
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      ok = document.execCommand("copy"); ta.remove();
    } catch (e) { ok = false; }
    let api = Promise.resolve(false);
    try { if (navigator.clipboard && navigator.clipboard.writeText) api = navigator.clipboard.writeText(text).then(() => true, () => false); } catch (e) { /* 무시 */ }
    return api.then((v) => v || ok);
  }
  function openKakao() { const w = window.open(C.kakao, "_blank"); if (w) w.opener = null; return !!w; }
  // 요청을 회사 메일로 자동 발송한다. 같은 내용을 10분 안에 다시 보내면 중복 발송하지 않는다("dup"). 실패하면 예외.
  // 사진 첨부 전송 주소(구글 Apps Script 웹앱, apps_script/견적요청_사진전송.gs). 비어 있으면 사진 칸을 숨기고 EmailJS(사진 없음)로만 보낸다.
  const PHOTO_ENDPOINT = "https://script.google.com/macros/s/AKfycbwx0dsAjL3sXZiVP31m6w2UiV-Gk3FepSxyQPeUQPTd2NkPopj2eE6CrjUBpbOa6CN8kg/exec";
  const photoEnabled = () => !!PHOTO_ENDPOINT;
  const inflight = {};
  function sendRequest(b, text, summary, app, photos) {
    // 같은 내용이 전송 중이면 같은 요청을 기다린다(빠르게 두 번 눌러도 1번만 나간다)
    const k = text + "|" + (photos ? photos.length : 0);
    if (inflight[k]) return inflight[k];
    return (inflight[k] = doSend(b, text, summary, app, photos).finally(() => { delete inflight[k]; }));
  }
  async function doSend(b, text, summary, app, photos) {
    const now = Date.now();
    photos = photos || [];
    const key = text + "|" + photos.length;
    if (sentLog.text === key && now - sentLog.at < 600000) return "dup";
    let lostPhotos = false;
    if (photos.length && PHOTO_ENDPOINT) {
      // 사진은 대표 메일에 '첨부파일'로 도착한다(Apps Script 가 메일을 보낸다). 서버가 거절·실패하면 사진 없이 EmailJS 로 접수한다.
      // 서버가 받았는지 응답을 읽지 못한 경우에는 다시 보내지 않는다(메일 2통 방지).
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
      let res = null;
      try {
        res = await fetch(PHOTO_ENDPOINT, {
          method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, signal: ctl.signal,
          body: JSON.stringify({ company: b.company, person: b.person, phone: b.phone, email: b.email, text, app, photos: photos.map((p) => ({ name: p.name, type: p.type, data: p.data })) }),
        });
      } catch (err) { console.error("사진 전송 응답 없음:", err); lostPhotos = true; }
      clearTimeout(timer);
      if (res) {
        let j = null;
        try { j = await res.json(); } catch (err) { /* 응답을 읽지 못함 */ }
        if (j && j.ok) { sentLog.text = key; sentLog.at = now; return "ok"; }
        if (!j) { sentLog.text = key; sentLog.at = now; return "unsure"; }   // 접수 여부 확인 불가: 중복 방지를 위해 다시 보내지 않는다
        console.error("사진 전송 거부:", j.error); lostPhotos = true;
      }
    }
    if (lostPhotos) text += `\n\n※ 고객이 사진 ${photos.length}장을 첨부했으나 전송에 실패했습니다. 카톡·회신 메일로 사진을 요청해 주세요.`;
    if (!window.emailjs) throw new Error("emailjs 없음");
    emailjs.init(EMAILJS_PUBLIC_KEY);
    await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      company: b.company, manager: b.person, phone: b.phone, email: b.email,
      materialText: String(summary).slice(0, 200),
      envText: [b.bizno ? "사업자번호 " + b.bizno : "", b.address ? "납품지 " + b.address : ""].filter(Boolean).join(" / ") || "-",
      app, detail: text, recoLabel: "-",
    });
    sentLog.text = key; sentLog.at = now;
    return lostPhotos ? "nophoto" : "ok";
  }
  // 카카오톡 채팅은 채널 주소로 내용을 미리 채울 수 없다(카카오 제한). 그래서 복사 + 붙여넣기 순서를 눈에 띄게 안내한다.
  function guide(box, text, copied, opened) {
    box.hidden = false;
    box.innerHTML = `<b class="kg-t">카카오톡으로 보내는 방법</b>
      <ol>
        <li>${copied ? "견적 내용이 <b>복사되었습니다.</b>" : "<b>자동 복사가 되지 않았습니다.</b> 아래 내용을 눌러 전체 선택 후 복사해 주세요."}</li>
        <li>${opened ? "새로 열린 <b>카카오톡 채팅창</b>" : `<a href="${escH(C.kakao)}" target="_blank" rel="noopener"><b>여기를 눌러 카카오톡 채팅창을 연 뒤</b></a> 그 창`}의 입력칸에 <b>붙여넣기</b> (휴대폰: 입력칸을 길게 누르기 → 붙여넣기 / PC: Ctrl+V)</li>
        <li><b>전송 버튼</b>을 눌러야 보내집니다.</li>
      </ol>
      <textarea readonly rows="6" aria-label="복사할 견적 내용">${escH(text)}</textarea>
      <button type="button" class="kg-copy">내용 다시 복사</button>
      <p class="kg-status" role="status"></p>`;
    const ta = box.querySelector("textarea");
    ta.addEventListener("focus", () => ta.select());
    box.querySelector(".kg-copy").addEventListener("click", async (e) => { const ok = await copyNow(text); if (!ok) ta.select(); e.target.textContent = ok ? "복사했습니다" : "직접 선택해 복사해 주세요"; });
    try { box.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) { /* 무시 */ }
    return box.querySelector(".kg-status");
  }
  // 개인정보 동의 칸을 눈에 띄게 알린다(빨간 테두리 + 흔들림 + 화면 가운데로 이동)
  function needConsent(box) {
    if (!box) return;
    box.classList.remove("miss"); void box.offsetWidth; box.classList.add("miss");
    try { box.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { /* 무시 */ }
    const i = box.querySelector("input"); if (i) i.focus({ preventScroll: true });
  }
  const consentHtml = (id) => `<label class="consent-card" id="${id}-box"><input type="checkbox" id="${id}"><span><b class="t">개인정보 수집·이용 및 국외 이전 동의 (필수) — 체크해 주세요</b>견적·상담을 위한 개인정보(회사명, 담당자명, 연락처, 이메일, 사업자등록번호, 납품지, 붙이는 소재·부위${photoEnabled() ? ", 첨부 사진" : ""})를 수집·이용하며, 입력하신 내용이 이메일 전송 서비스(EmailJS·Google, 미국)로 전송되어 회사로 전달되는 것에 동의합니다(국외 이전). 목적: 견적·납품·세금계산서 발행 및 문의·자료 요청 회신. 보유: 상담 종료 후 1년(계약·세금 자료는 법령 보존기간). 동의하지 않으면 견적 요청이 어렵습니다. 개인 고객은 전화·카카오톡으로 문의해 주세요. <a href="privacy.html" target="_blank" rel="noopener">자세히 보기</a></span></label>`;
  window.TSShare = { copyNow, openKakao, sendRequest, guide, needConsent, consentHtml, photoEnabled };
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  const pad = (n) => String(n).padStart(2, "0");
  const dateText = () => { const d = new Date(); return `${d.getFullYear()}. ${pad(d.getMonth() + 1)}. ${pad(d.getDate())}`; };

  const css = document.createElement("style");
  css.textContent = `
.qs{position:fixed;inset:0;z-index:80;background:rgba(10,15,28,.62);overflow:auto;padding:16px}
.qs[hidden]{display:none}
.consent-card{display:flex;gap:12px;align-items:flex-start;border:3px solid #f5b400;background:#fff8e1;border-radius:12px;padding:14px 16px;margin:12px 0;color:#222;font-size:14px;line-height:1.6;cursor:pointer;box-shadow:0 2px 10px rgba(245,180,0,.35)}
.consent-card input{flex:none;width:26px;min-width:26px;height:26px;margin:2px 0 0;padding:0;accent-color:#1f4fd8;cursor:pointer}
.consent-card span{flex:1;min-width:0}
.consent-card .t{display:block;font-size:15.5px;color:#7a4b00;margin-bottom:4px}
.consent-card a{color:#1f4fd8;text-decoration:underline}
.consent-card.miss{border-color:#d92d20;background:#fff0ee;box-shadow:0 0 0 4px rgba(217,45,32,.25);animation:cshake .45s}
.consent-card.miss .t{color:#b42318}
@keyframes cshake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
.kguide{border:2px solid #c9a500;background:#fffbe0;border-radius:12px;padding:12px 14px;margin:10px 0;color:#222;font-size:13.5px;line-height:1.6}
.kguide[hidden]{display:none}
.kguide .kg-t{display:block;font-size:15px;margin-bottom:4px}
.kguide ol{margin:4px 0 8px;padding-left:20px}
.kguide textarea{width:100%;border:1px solid #cdd3df;border-radius:8px;padding:8px;font-size:12.5px;line-height:1.5;background:#fff;color:#222;resize:vertical}
.kguide .kg-copy{margin-top:6px;border:1px solid #191919;background:#fee500;color:#191919;border-radius:8px;padding:8px 14px;font-weight:700;cursor:pointer}
.kguide .kg-status{margin:6px 0 0;font-size:12.5px;color:#0b6b3a;font-weight:700}
.qs .kguide{max-width:860px;margin:8px auto}
.qs:focus{outline:none}
.qs-bar{max-width:860px;margin:0 auto 10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.qs-bar .btn{height:42px;padding:0 16px;font-size:14px}
.qs-bar .grow{flex:1}
.qs-bar .btn.light{background:#fff;color:#131a2a;border-color:#fff}
.qs-paper{max-width:860px;margin:0 auto;background:#fff;color:#131a2a;border-radius:10px;padding:34px 38px 30px;box-shadow:0 18px 48px rgba(10,15,28,.35);font-size:14px;line-height:1.5}
.qs-paper h2{text-align:center;font-size:30px;letter-spacing:.5em;margin:0}
.qs-paper h2+p{text-align:center;color:#5d667a;margin:2px 0 14px}
.qs-date{font-size:13px;margin-bottom:10px}
.qs-parties{display:grid;grid-template-columns:1fr 1fr;gap:0;border:1px solid #cfd5e2}
.qs-parties>div+div{border-left:1px solid #cfd5e2}
.qs-parties h3{margin:0;padding:8px;text-align:center;font-size:14px;background:#fdeceb;border-bottom:1px solid #cfd5e2}
.qs-row{display:grid;grid-template-columns:92px 1fr;border-bottom:1px solid #cfd5e2}
.qs-row:last-child{border-bottom:0}
.qs-row b{background:#f6f7f9;padding:8px;font-size:13px;text-align:center;border-right:1px solid #cfd5e2;display:flex;align-items:center;justify-content:center}
.qs-row span,.qs-row input{padding:8px 10px;font-size:13px;min-width:0}
.qs-row input{border:0;width:100%;font-family:inherit;background:#fff3a0;outline:0;box-shadow:inset 0 0 0 1px #f0d24a}
.qs-row input::placeholder{color:#8a6d00;opacity:.85}
.qs-row input:focus{background:#fffbd0;box-shadow:inset 0 0 0 2px #e4a800}
.qs-row input.qs-miss{background:#ffd9d4;box-shadow:inset 0 0 0 2px #e4572e}
.qs-row b i{font-style:normal;color:#e4572e;margin-left:2px}
.qs-guide{display:flex;gap:8px;align-items:center;background:#fff3a0;border:1px solid #f0d24a;border-radius:8px;padding:9px 12px;margin:0 0 10px;font-size:13px;font-weight:700;color:#5c4700}
.qs-guide.warn{background:#ffd9d4;border-color:#e4572e;color:#a3260c}
.qs-parties>div.qs-buyer{display:flex;flex-direction:column;border:3px solid #f0a800}
.qs-buyer h3{background:#ffcf24!important;color:#3d2e00}
.qs-buyer .qs-row b{background:#fff1b8}
.qs-buyer .qs-row:last-child{flex:1}
.qs-parties>div+div h3{background:#e9ecf3}
.qs-hello{text-align:center;font-weight:800;margin:18px 0}
.qs-table{width:100%;border-collapse:collapse;font-size:13px}
.qs-table th,.qs-table td{border:1px solid #cfd5e2;padding:8px;text-align:center}
.qs-table thead th{background:#f6f7f9}
.qs-table td.l{text-align:left}
.qs-table td.r{text-align:right;white-space:nowrap}
.qs-table .sub{display:block;font-size:11px;color:#8a92a5}
.qs-qty{width:72px;padding:7px 4px;font-size:16px;text-align:center;border:2px solid #f5b400;background:#fffbe6;border-radius:6px;font-weight:700}
.qs-qty:focus{outline:2px solid #1f4fd8}
.pq{display:none}
.qs-note{margin:8px 0 0;font-size:12.5px;color:#7a4b00}
.qs-total{background:#fdeceb;border:1px solid #cfd5e2;border-top:0;padding:10px 14px;text-align:right;line-height:1.8}
.qs-total b{font-size:16px}
.qs-total .big{color:#e4572e;font-size:18px}
.qs-ship{margin:12px 0 0;padding:11px 14px;border:2px solid #e4572e;border-radius:8px;background:#fff4ef;color:#a3260c;font-size:16px;font-weight:800;text-align:center}
.qs-note{margin:14px 0 0;padding:0;list-style:none;font-size:12px;color:#5d667a;line-height:1.7}
.qs-note li::before{content:"· "}
@media (max-width:640px){.qs{padding:8px}.qs-paper{padding:20px 14px}.qs-paper h2{font-size:24px}.qs-parties{grid-template-columns:1fr}.qs-parties>div+div{border-left:0;border-top:1px solid #cfd5e2}.qs-table{font-size:12px}.qs-table th,.qs-table td{padding:6px 4px}.qs-hide{display:none}}
@media print{
  @page{size:A4;margin:12mm}
  body>*:not(.qs){display:none!important}
  .qs{position:static;background:#fff;padding:0;overflow:visible}
  .qs-bar{display:none!important}
  .qs-qty,.qs-note{display:none!important}
  .pq{display:inline!important}
  .qs-paper{max-width:none;box-shadow:none;border-radius:0;padding:0}
  .qs-row input::placeholder{color:transparent}
  .qs-row input,.qs-row input.qs-miss{background:#fff!important;box-shadow:none!important}
  .qs-guide,.qs-row b i,.qs-input-tag{display:none!important}
  .qs-parties>div.qs-buyer{border:0}
  .qs-buyer h3{background:#fdeceb!important}
  .qs-buyer .qs-row b,.qs-parties>div+div h3{background:#f6f7f9}
  .qs-hide{display:table-cell!important}
  .qs-parties,.qs-table tr{break-inside:avoid}
}`;
  document.head.appendChild(css);

  let el = null, lines = [], lastFocus = null, savedOverflow = "";

  function calc() {
    let supply = 0, ask = 0;
    const rows = lines.filter((l) => byId[l.id]).map((l) => {
      const p = byId[l.id], s = p.sizes.find((x) => x.label === l.size) || p.sizes[0];
      const qty = Math.max(1, parseInt(l.qty, 10) || 1), price = s.price || 0;
      if (price) supply += price * qty; else ask += 1;
      const box = (B[p.id] || {})[s.label];
      return { p, label: s.label, qty, price, box };
    });
    const vat = Math.floor(supply * 0.1);
    return { rows, supply, vat, total: supply + vat, ask };
  }

  function sheetHtml(buyer) {
    const t = calc();
    const f = (name, label, ph, req) => `<div class="qs-row"><b>${label}${req ? "<i>*</i>" : ""}</b><input data-b="${name}" value="${esc((buyer || {})[name] || "")}" placeholder="${ph || ""}" autocomplete="off"></div>`;
    const body = t.rows.map((r, i) => `<tr><td>${i + 1}</td><td class="l"><b>${esc(r.p.brand)} ${esc(r.p.model)}</b><span class="sub">${esc(r.p.title)}${r.p.overseas ? " · 해외배송" : ""}</span></td><td>${esc(r.label)}${r.box ? `<span class="sub">1박스 ${r.box}개</span>` : ""}</td><td class="r">${r.price ? won(r.price) : "견적 시 안내"}</td><td class="qq"><input class="qs-qty" type="number" min="1" max="99999" inputmode="numeric" data-i="${i}" value="${r.qty}" aria-label="구매 예정 수량 ${i + 1}번"><span class="pq">${r.qty}</span></td><td class="r">${r.price ? won(r.price * r.qty) : "견적 시 안내"}</td></tr>`).join("");
    return `
    <div class="qs-bar"><button class="btn primary" type="button" data-qs="print">인쇄 / PDF 저장</button><button class="btn light" type="button" data-qs="mail">이 견적으로 요청 보내기</button>${C.kakao ? `<button class="btn kakao" type="button" data-qs="kakao">카카오톡으로 요청</button>` : ""}<span class="grow"></span><button class="btn light" type="button" data-qs="close">닫기</button></div>
    <div style="max-width:860px;margin:0 auto">${consentHtml("qsConsent")}</div>
    <div class="kguide" id="qsKguide" hidden></div>
    <div class="qs-paper">
      <h2>${t.supply ? "견 적 서" : "견적 요청서"}</h2><p>${t.supply ? "(Estimate Sheet)" : "(Quote Request)"}</p>
      <div class="qs-date">견적제출일 : ${dateText()}</div>
      <div class="qs-guide" id="qsGuide">✏️ <span>노란색 칸에 구매자 정보를 입력해 주세요. <u>6개 항목(*) 모두 필수</u>입니다.</span></div>
      <div class="qs-parties">
        <div class="qs-buyer"><h3>구매자정보<span class="qs-input-tag"> ✏️ 여기를 입력해 주세요</span></h3>${f("company", "상 호", "여기에 회사명 입력", 1)}${f("person", "담당자", "여기에 담당자명 입력", 1)}${f("phone", "전화번호", "여기에 연락처 입력", 1)}${f("bizno", "사업자번호", "여기에 사업자등록번호 입력", 1)}${f("email", "이메일", "여기에 이메일 입력", 1)}${f("address", "납품지", "여기에 납품 주소 입력", 1)}</div>
        <div><h3>판매자정보</h3>
          <div class="qs-row"><b>상 호</b><span>${esc(C.name)}</span></div>
          <div class="qs-row"><b>대표자</b><span>${esc(C.ceo)}</span></div>
          <div class="qs-row"><b>전화번호</b><span>${esc(C.phone)}</span></div>
          <div class="qs-row"><b>사업자번호</b><span>${esc(C.bizNo)}</span></div>
          <div class="qs-row"><b>이메일</b><span>${esc(C.email)}</span></div>
          <div class="qs-row"><b>주 소</b><span>${esc(C.address)}</span></div>
        </div>
      </div>
      <p class="qs-note">✏️ 구매 예정 수량은 표의 노란 칸을 눌러 바로 바꿀 수 있습니다.</p>
      <p class="qs-hello">${t.supply ? "귀하(귀사)께서 선택하신 내용의 견적을 아래와 같이 제출합니다. 감사합니다." : "선택하신 제품을 아래와 같이 정리했습니다. 단가·납기는 확인 후 정식 견적서로 안내드립니다."}</p>
      <table class="qs-table"><thead><tr><th>순번</th><th>상품명</th><th>규격/포장단위</th><th>단가</th><th>구매 예정 수량</th><th>합계</th></tr></thead><tbody>${body}</tbody></table>
      <div class="qs-total">${t.supply ? `공급가액 ${won(t.supply)} + 부가세(10%) ${won(t.vat)}<br>합계 (VAT 포함) <b class="big">${won(t.total)}</b>` : `단가·합계는 확인 후 정식 견적서로 안내드립니다.`}${t.supply && t.ask ? `<br><span style="font-size:12px;color:#5d667a">견적 시 안내 ${t.ask}건은 위 금액에 포함되지 않았습니다.</span>` : ""}</div>
      <div class="qs-ship">📦 ${esc(S.shippingNote || "배송비는 견적 시 안내")}</div>
      <ul class="qs-note">
        <li>단가는 부가세 별도이며 환율·제조사 사정에 따라 변동될 수 있습니다.</li>
        <li>본 문서는 요청 제품을 정리한 참고용입니다. 재고·납기·확정 단가가 담긴 정식 견적서는 요청을 보내 주시면 발송해 드립니다.</li>
        ${t.supply ? "<li>견적 유효기간: 견적제출일로부터 15일.</li>" : ""}
        <li>문의: ${esc(C.phone)} · ${esc(C.email)}</li>
      </ul>
    </div>`;
  }

  function buyerNow() {
    const g = (n) => (el.querySelector(`[data-b="${n}"]`).value || "").trim();
    return { company: g("company"), person: g("person"), phone: g("phone"), bizno: g("bizno"), email: g("email"), address: g("address") };
  }

  function requestText(b) {
    const t = calc();
    const items = t.rows.map((r, i) => `${i + 1}. ${r.p.brand} ${r.p.model} (${r.label})${r.p.overseas ? " [해외배송]" : ""} - 구매 예정 수량 ${r.qty}개${r.price ? ` @ ${won(r.price)}` : ""}`);
    const head = ["[견적 요청]", `회사명: ${b.company}`, `담당자: ${b.person}`, `연락처: ${b.phone}`, b.bizno ? `사업자등록번호: ${b.bizno}` : "", `이메일: ${b.email}`, b.address ? `납품지: ${b.address}` : ""].filter(Boolean);
    const ex = window.TSExtra ? window.TSExtra.text() : "";        // 견적함에서 입력한 용도(붙이는 소재·부위·환경)
    return [...head, "", "[요청 제품]", ...items, ...(t.supply ? [`표시가 합계: ${won(t.supply)} (VAT 별도)`] : []), ...(ex ? ["", ex] : [])].join("\n");
  }

  function need(b) {
    const empty = ["company", "person", "phone", "bizno", "email", "address"].filter((n) => !b[n]);
    const badBiz = !!b.bizno && b.bizno.replace(/\D/g, "").length !== 10;
    const badMail = !!b.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email);
    const miss = [...empty, ...(badBiz ? ["bizno"] : []), ...(badMail ? ["email"] : [])];
    const why = empty.length ? "빨간 칸을 입력해 주세요. 6개 항목 모두 필수입니다."
      : badBiz ? "사업자등록번호는 숫자 10자리입니다(예: 123-45-67890)."
      : badMail ? "이메일 주소를 확인해 주세요(예: name@company.com)." : "";
    el.querySelectorAll("[data-b]").forEach((i) => i.classList.toggle("qs-miss", miss.includes(i.dataset.b)));
    const gd = el.querySelector("#qsGuide");
    if (gd) {
      gd.classList.toggle("warn", !!miss.length);
      gd.querySelector("span").textContent = why || "입력이 확인되었습니다.";
    }
    if (miss.length) { const first = el.querySelector(`[data-b="${miss[0]}"]`); first.focus(); first.scrollIntoView({ block: "center" }); }
    return !miss.length;
  }

  async function act(kind) {
    if (kind === "close") return close();
    if (kind === "print") { window.print(); return; }
    if (!el.querySelector("#qsConsent").checked) { needConsent(el.querySelector("#qsConsent-box")); return note("개인정보 수집·이용 및 국외 이전에 동의(체크)한 뒤 요청을 보내 주세요."); }
    const b = buyerNow();
    if (!need(b)) return note("요청을 보내려면 빨간 칸을 바르게 입력해 주세요.");
    const text = requestText(b);
    const t0 = calc();
    const photos = window.TSExtra ? window.TSExtra.photos() : [];
    const summary = `견적 요청 ${t0.rows.length}종 - ${t0.rows.map((r) => `${r.p.model} ${r.label}`).join(", ")}${window.TSExtra ? window.TSExtra.brief() : ""}`;
    if (kind === "kakao") {
      // 순서가 중요: ① 복사 ② 카카오톡 창 열기 (열고 나서 복사하면 거부되어 채팅창이 빈 채로 열린다)
      const copying = copyNow(text);
      const opened = openKakao();
      const copied = await copying;
      const status = guide(el.querySelector("#qsKguide"), text, copied, opened);
      note("");
      // 고객이 붙여넣기를 못 해도 요청이 사라지지 않도록 회사 메일로도 접수한다
      try {
        const r = await sendRequest(b, text, summary, "쇼핑몰 견적함 - 카카오톡 채팅 문의 예정", photos);
        status.textContent = r === "dup" ? "✔ 이미 회사 메일로 접수된 요청입니다." : "✔ 요청 내용이 회사 메일로도 접수되었습니다." + (photos.length ? (r === "nophoto" ? " 사진은 전송되지 못했으니 카톡 채팅에 직접 보내 주세요." : r === "unsure" ? " 사진 도착은 확인되지 않았으니 카톡 채팅에도 보내 주시면 확실합니다." : " 사진 " + photos.length + "장도 함께 전달되었습니다.") : "") + " 카카오톡 전송이 어려워도 입력하신 연락처로 회신드립니다.";
      } catch (err) { console.error("견적 자동 접수 실패:", err); }
      return;
    }
    if (kind === "mail" && window.emailjs && !sending) {
      // 자동 발송(EmailJS): 고객 PC에 메일 프로그램이 없어도 대표 메일함으로 바로 도착한다. 실패하면 아래 mailto 로 넘어간다.
      sending = true;
      const btn = el.querySelector('[data-qs="mail"]');
      const label = btn.textContent;
      btn.disabled = true; btn.textContent = "전송 중...";
      try {
        const r = await sendRequest(b, text, summary, "쇼핑몰 견적함", photos);
        note(r === "dup" ? "이미 접수된 요청입니다. 확인 후 연락드리겠습니다." : r === "nophoto" ? "견적 요청은 접수되었지만 사진은 전송되지 못했습니다. 카카오톡이나 회신 메일로 사진을 보내 주세요." : r === "unsure" ? "견적 요청이 접수되었습니다. 사진 도착 여부는 확인되지 않아, 회신 시 사진을 못 받았다고 하면 다시 요청드릴 수 있습니다." : "견적 요청이 접수되었습니다. 확인 후 입력하신 연락처로 회신드리겠습니다.");
        btn.textContent = "접수 완료";
        setTimeout(() => { btn.disabled = false; btn.textContent = label; sending = false; }, 15000);
        return;
      } catch (err) {
        console.error("견적 자동 발송 실패:", err);
        btn.disabled = false; btn.textContent = label; sending = false;
        note("자동 전송에 실패해 메일 프로그램을 엽니다. 열리지 않으면 '카카오톡으로 요청' 또는 전화(" + C.phone + ")를 이용해 주세요.");
      }
    }
    if (kind === "mail") {
      const subject = "견적 요청 - " + b.company;
      const mk = (body) => `mailto:${C.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      let url = mk(text), long = false;
      if (url.length > 1900) { long = true; url = mk("견적 내용이 길어 복사해 두었습니다. 이 칸에 붙여넣기(Ctrl+V) 해 주세요.\n회사명: " + b.company + "\n담당자: " + b.person + "\n연락처: " + b.phone + "\n"); }
      let copied = false;
      try { await navigator.clipboard.writeText(text); copied = true; } catch (e) { /* 복사 못 해도 메일은 연다 */ }
      location.href = url;
      note(long ? "메일이 열리면 본문에 붙여넣기(Ctrl+V) 후 보내 주세요. 요청 내용은 복사해 두었습니다." : "메일 프로그램이 열리면 '보내기'를 눌러 주세요." + (copied ? " (요청 내용은 복사해 두었습니다)" : ""));
    }
  }

  function note(msg) {
    let n = el.querySelector(".qs-msg");
    if (!n) { n = document.createElement("p"); n.className = "qs-msg"; n.style.cssText = "max-width:860px;margin:8px auto;color:#fff;font-weight:700;font-size:13px"; el.querySelector(".qs-paper").before(n); }
    n.textContent = msg;
  }

  function close() {
    if (!el || el.hidden) return;
    el.hidden = true;
    document.body.style.overflow = savedOverflow;
    if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }
  }

  let onQty = null;
  function rerender() {
    const b = buyerNow(), c = el.querySelector("#qsConsent"), st = el.scrollTop, keep = c && c.checked;
    el.innerHTML = sheetHtml(b);
    const c2 = el.querySelector("#qsConsent"); if (c2 && keep) c2.checked = true;
    el.scrollTop = st;
  }
  function open(items, buyer, onChange) {
    onQty = onChange || null;
    if (!items || !items.some((l) => byId[l.id])) return false;
    if (!el) {
      el = document.createElement("div");
      el.className = "qs";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      el.setAttribute("aria-label", "견적서");
      el.tabIndex = -1;
      el.hidden = true;
      document.body.appendChild(el);
      el.addEventListener("click", (e) => { const b = e.target.closest("[data-qs]"); if (b) act(b.dataset.qs); else if (e.target === el) close(); });
      el.addEventListener("change", (e) => {
        const q = e.target.closest && e.target.closest(".qs-qty");
        if (!q) return;
        const i = +q.dataset.i;
        if (!lines[i]) return;
        lines[i].qty = Math.max(1, Math.min(99999, parseInt(q.value, 10) || 1));
        if (onQty) onQty(lines.map((l) => ({ id: l.id, size: l.size, qty: l.qty })));
        rerender();
      });
      el.addEventListener("input", (e) => { if (e.target.classList && e.target.classList.contains("qs-miss") && e.target.value.trim()) e.target.classList.remove("qs-miss"); });
      // 견적서가 열려 있을 때 Esc·Tab 은 뒤쪽 창(제품 상세·견적함)이 가로채지 않게 한다
      document.addEventListener("keydown", (e) => {
        if (el.hidden) return;
        if (e.key === "Escape") { e.stopPropagation(); close(); }
        else if (e.key === "Tab") {
          e.stopPropagation();
          const k = [...el.querySelectorAll("button,input")].filter((n) => n.offsetParent !== null);
          if (!k.length) return;
          const first = k[0], last = k[k.length - 1];
          if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }, true);
      // 본문이 overflow:hidden 이면 인쇄가 첫 쪽에서 잘릴 수 있어 인쇄 동안만 풀어 둔다
      window.addEventListener("beforeprint", () => { if (!el.hidden) document.body.style.overflow = ""; });
      window.addEventListener("afterprint", () => { if (!el.hidden) document.body.style.overflow = "hidden"; });
    }
    lines = items.map((l) => ({ id: l.id, size: l.size, qty: l.qty }));
    lastFocus = document.activeElement;
    if (el.hidden) savedOverflow = document.body.style.overflow;
    el.innerHTML = sheetHtml(buyer);
    el.hidden = false;
    el.scrollTop = 0;
    document.body.style.overflow = "hidden";
    el.focus({ preventScroll: true });
    return true;
  }

  window.TSQuote = { open, close, calc: (items) => { lines = items; return calc(); } };
})();
