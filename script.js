(function () {
  "use strict";
  const S = window.SHOP;
  const C = S.company;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  const byId = Object.fromEntries(S.products.map((p) => [p.id, p]));
  // GA4 이용 이벤트(선택) — 제품명·요청 유형처럼 개인을 식별하지 않는 값만 보낸다. gtag가 없으면 조용히 넘어간다.
  const track = (name, params) => { try { if (typeof window.gtag === "function") window.gtag("event", name, params || {}); } catch (e) { /* 무시 */ } };
  const CART_KEY = "ts_shop_cart";
  const state = { cat: "all", q: "", sort: "rec" };
  let cart = loadCart();

  function loadCart() {
    try {
      return (JSON.parse(localStorage.getItem(CART_KEY)) || []).filter((l) => byId[l.id] && byId[l.id].sizes.some((s) => s.label === l.size));
    } catch (e) {
      return [];
    }
  }

  // ---------- 제품 사진 ----------
  function art(p) {
    return p.img
      ? `<img src="${esc(p.img)}" alt="${esc(p.brand + " " + p.model)}" loading="lazy">`
      : `<span class="noimg">사진 준비 중</span>`;
  }

  // ---------- 검색 ----------
  const norm = (v) => v.toLowerCase().replace(/록타이트/g, "loctite").replace(/테크노멜트/g, "technomelt").replace(/헨켈|henkel/g, "").replace(/[\s\-_]/g, "");
  function matches(p, q) {
    if (!q) return true;
    const cat = S.categories.find((c) => c.id === p.cat).name;
    const hay = norm([p.brand, p.model, p.title, cat, p.tags.join(" "), featOf(p).cert.join(" "), featOf(p).key.join(" ")].join(" "));
    const alt = norm(p.brand.split(" ")[0] + " " + p.model);   // 'LOCTITE EA E-60HP'를 '록타이트 E60HP'로도 찾기
    const need = norm(q);
    return hay.includes(need) || alt.includes(need) || need.replace("loctite", "").length > 1 && hay.includes(need.replace("loctite", ""));
  }

  const featOf = (p) => (window.FEATURES || {})[p.id] || { cert: [], key: p.tags };
  const featHtml = (p) => `<div class="tags">${p.overseas ? '<i class="sea">해외배송</i>' : ""}${featOf(p).cert.map((t) => `<i class="cert">${esc(t)}</i>`).join("")}${featOf(p).key.map((t) => `<i>${esc(t)}</i>`).join("")}</div>`;

  function priceHtml(size) {
    return size.price ? `<span class="price">${won(size.price)}<small>VAT 별도</small></span>` : `<span class="price ask">견적 시 안내</span>`;
  }

  function renderChips() {
    const all = [{ id: "all", name: "전체", desc: S.products.length + "종" }].concat(S.categories);
    $("chips").innerHTML = all.map((c) => `<button type="button" class="chip${state.cat === c.id ? " on" : ""}" data-cat="${c.id}"><strong>${esc(c.name)}</strong><span>${esc(c.desc)}</span></button>`).join("");
  }

  function renderGrid() {
    let list = S.products.filter((p) => (state.cat === "all" || p.cat === state.cat) && matches(p, state.q));
    if (state.sort === "name") list = [...list].sort((a, b) => a.model.localeCompare(b.model, "ko", { numeric: true }));
    else list = [...list].sort((a, b) => (b.best ? 1 : 0) - (a.best ? 1 : 0));
    $("grid").innerHTML = list.map((p) => `
      <article class="card" data-open="${p.id}">
        <button type="button" class="thumb" data-open="${p.id}" aria-label="${esc(p.model)} 자세히">${art(p)}</button>
        <div class="card-body">
          <span class="brand">${esc(p.brand)}</span>
          <h3>${esc(p.model)}</h3>
          <p class="title">${esc(p.title)}</p>
          ${featHtml(p)}
          <p class="packs"><b>용량·포장</b> ${(((window.DETAILS || {})[p.id] || {}).packs || p.sizes.map((s) => [s.label, ""])).map((k) => esc(k.join(" ").trim()) + (((window.BOX || {})[p.id] || {})[k[0]] ? ` (1박스 ${window.BOX[p.id][k[0]]}개)` : "")).join(" · ")}</p>
          <div class="card-foot">${priceHtml(p.sizes[0])}<button type="button" class="add" data-open="${p.id}">선택하기</button></div>
        </div>
      </article>`).join("");
    const cat = S.categories.find((c) => c.id === state.cat);
    $("listTitle").textContent = state.q ? `'${state.q}' 검색 결과` : cat ? cat.name : "전체 제품";
    $("listCount").textContent = list.length + "종";
    $("empty").hidden = list.length > 0;
    $("askMissing").href = mail("제품 문의: " + state.q, `찾는 제품: ${state.q}\n회사명:\n담당자:\n연락처:\n`);
  }

  const mail = (subject, body) => `mailto:${C.email}?subject=${encodeURIComponent("[태산솔루션] " + subject)}&body=${encodeURIComponent(body)}`;

  // ---------- 상세 창 ----------
  const boxQty = (id, size) => ((window.BOX || {})[id] || {})[size];

  function detailHtml(p) {
    const d = (window.DETAILS || {})[p.id];
    if (!d) return "";
    const list = (items) => items.map((t) => `<li>${esc(t)}</li>`).join("");
    const rows = (items) => items.map((r) => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join("");
    const spec = (...keys) => { const r = (d.specs || []).find((x) => keys.includes(x[0])); return r ? r[1] : ""; };
    const quick = [["점도", spec("점도", "점도(210℃)")], ["고정 시간", spec("고정 시간", "고정 시간(강재)")], ["주 용도", (d.uses || []).slice(0, 2).join(" · ")]].filter((r) => r[1]);
    const quickHtml = quick.length ? `<section class="quick"><h4>한눈에 보기</h4><dl>${quick.map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join("")}</dl></section>` : "";
    return `<div class="detail">
        ${quickHtml}
        <section><h4>제품 설명</h4><p>${esc(d.intro)}</p><ul>${list(d.features)}</ul></section>
        <section><h4>사용 예시</h4><ol class="uses">${list(d.uses)}</ol></section>
        <section><h4>패키징 단위</h4><table><thead><tr><th>용량</th><th>포장 형태</th><th>1박스 수량</th></tr></thead><tbody>${d.packs.map((k) => `<tr><th>${esc(k[0])}</th><td>${esc(k[1])}</td><td>${boxQty(p.id, k[0]) ? boxQty(p.id, k[0]) + "개" : "문의"}</td></tr>`).join("")}</tbody></table><p class="note">국내 공급 단위와 납기는 견적 시 확인해 드립니다.</p></section>
        <section><h4>기술 사양</h4><table><tbody>${rows(d.specs)}</tbody></table><p class="note">대표값이며 규격 보증값이 아닙니다. 적용 전 TDS 확인과 시험 접착을 권장합니다.</p></section>
        <section><h4>사용 방법</h4><ol>${list(d.how)}</ol></section>
      </div>`;
  }

  // ---------- 기술자료(TDS·SDS) 요청 ----------
  // 직행 PDF 주소는 두지 않는다. 버튼을 누르면 견적 요청 폼(#drawer)을 열고, 요청 제품을 요청사항 칸에 넣는다.
  const docLine = (p) => `[자료 요청] ${p.brand} ${p.model} — TDS / 국문 SDS 이메일 발송 요청`;
  const docRequestLines = () => {
    const memo = $("orderForm") && $("orderForm").elements.memo;
    return (memo ? memo.value : "").split("\n").map((s) => s.trim()).filter((s) => s.startsWith("[자료 요청]"));
  };
  // 자료만 요청(담은 제품 없음 + 요청사항에 [자료 요청])인지 판별한다.
  // 이때는 사업자등록번호·납품지를 묻지 않고 회사명(또는 담당자명)과 연락처(또는 이메일)만 받는다.
  // 제품을 담은 견적 요청(cart.length > 0)은 기존처럼 6개 항목이 모두 필수다.
  function isDocOnly() {
    return cart.length === 0 && docRequestLines().length > 0;
  }
  // 자료 요청 모드 안내 — 플레이스홀더와 버튼 글씨를 바꿔 "무엇이 필수인지" 눈에 띄게 한다.
  const DOC_PH = { company: "회사명 (또는 담당자명)", person: "담당자명 (또는 회사명)", phone: "연락처 (또는 이메일)", email: "이메일 (또는 연락처)", bizno: "사업자등록번호 (선택 · 세금계산서용)", address: "납품지(주소) (선택)" };
  const NORMAL_PH = { company: "회사명 *", person: "담당자 *", phone: "연락처 *", email: "이메일 *", bizno: "사업자등록번호 * (세금계산서용)", address: "납품지(주소) *" };
  function updateDocMode() {
    const f = $("orderForm");
    if (!f) return;
    const doc = isDocOnly();
    f.classList.toggle("doc-only", doc);
    const note = $("docModeNote");
    if (note) note.hidden = !doc;
    Object.keys(DOC_PH).forEach((n) => { if (f.elements[n]) f.elements[n].placeholder = doc ? DOC_PH[n] : NORMAL_PH[n]; });
    const btn = f.querySelector('button[type="submit"]');
    if (btn && !btn.disabled) btn.textContent = doc ? "자료 요청 보내기" : "견적 요청 보내기";
  }

  function docsHtml(p) {
    return `<div class="docs"><button type="button" class="doc-btn request" data-doc-req="${esc(p.id)}">TDS·SDS 자료 요청</button><a class="doc-all" href="#docs" data-docs-jump="${esc(p.id)}">기술자료실에서 보기</a></div>`;
  }

  function renderDocs() {
    const box = $("docsList");
    if (!box) return;
    const q = ($("docsQ") && $("docsQ").value || "").trim();
    const list = S.products.filter((p) => p.hasDocs && matches(p, q));
    if ($("docsCount")) $("docsCount").textContent = list.length + "종";
    box.innerHTML = list.map((p) => `<div class="doc-row">
        <div class="doc-name"><span class="brand">${esc(p.brand)}</span><strong>${esc(p.model)}</strong><span class="title">${esc(p.title)}</span></div>
        <div class="doc-links"><button type="button" class="doc-btn request" data-doc-req="${esc(p.id)}">TDS·SDS 자료 요청</button></div>
      </div>`).join("") || '<p class="docs-empty">찾는 품번의 기술자료가 없습니다. 번호를 지우고 전체 목록을 보시거나 견적 폼으로 요청해 주세요.</p>';
  }

  // 자료 요청: 견적함(견적 요청 폼)을 열고 요청 제품을 요청사항 칸에 넣는다. 견적함에 제품을 담지는 않으므로 담아 둔 견적은 그대로다.
  function requestDocs(p, opts) {
    const f = $("orderForm");
    const memo = f.elements.memo;
    const line = docLine(p);
    const cur = memo.value.replace(/\s+$/, "");
    if (!cur.split("\n").some((s) => s.trim() === line)) memo.value = cur ? cur + "\n" + line : line;
    if (!$("modal").hidden) close();
    show("drawer");
    updateDocMode();
    memo.classList.remove("flash");
    void memo.offsetWidth;
    memo.classList.add("flash");
    setTimeout(() => { try { memo.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { /* 무시 */ } }, 60);
    toast(`${p.model} 자료 요청을 요청사항에 넣었습니다`);
    if (!opts || !opts.silent) track("doc_request_click", { item_name: p.model });
  }

  function openModal(id) {
    const p = byId[id];
    let size = p.sizes[0];
    const hasDocs = !!p.hasDocs;
    $("modal").innerHTML = `
      <div class="xbar"><button class="x" type="button" data-close aria-label="닫기">×</button></div>
      <div class="thumb">${art(p)}</div>
      <div class="modal-body">
        <span class="brand">${esc(p.brand)}</span>
        <h3>${esc(p.model)}</h3>
        <p class="title">${esc(p.title)}</p>
        ${featHtml(p)}
        <div class="sizes">${p.sizes.map((s, i) => `<button type="button" class="${i ? "" : "on"}" data-size="${i}">${esc(s.label)}</button>`).join("")}</div>
        <div id="mPrice">${priceHtml(size)}</div>
        <div class="qrow"><span class="qlabel">구매 예정 수량</span><div class="qty"><button type="button" data-step="-1" aria-label="줄이기">−</button><input id="mQty" type="number" min="1" value="1" aria-label="구매 예정 수량"><button type="button" data-step="1" aria-label="늘리기">+</button></div>${presetSelect('id="mPreset"')}</div>
        <button class="btn primary" type="button" id="mAdd">견적함에 담기</button>
        <button class="btn ghost quick-quote" type="button" id="mQuote">이 제품 견적서 바로 보기</button>
        ${hasDocs ? docsHtml(p) : ""}
        <a class="detail-link" href="/products/${esc(p.id)}/">상세 페이지 보기 →</a>
      </div>
      ${detailHtml(p)}`;
    $("modal").setAttribute("aria-label", `${p.brand} ${p.model} 상세`);
    show("modal");
    $("modal").scrollTop = 0;
    $("modal").onchange = (e) => {
      if (e.target.id === "mPreset" && e.target.value) { $("mQty").value = e.target.value; e.target.value = ""; }
    };
    $("modal").onclick = (e) => {
      const s = e.target.closest("[data-size]");
      if (s) {
        size = p.sizes[+s.dataset.size];
        $("modal").querySelectorAll("[data-size]").forEach((b) => b.classList.toggle("on", b === s));
        $("mPrice").innerHTML = priceHtml(size);
      }
      const step = e.target.closest("[data-step]");
      if (step) $("mQty").value = Math.max(1, (parseInt($("mQty").value, 10) || 1) + +step.dataset.step);
      if (e.target.id === "mQuote" && window.TSQuote) {
        window.TSQuote.open([{ id: p.id, size: size.label, qty: Math.max(1, parseInt($("mQty").value, 10) || 1) }], buyerFromForm());
      }
      const docsJump = e.target.closest("[data-docs-jump]");
      if (docsJump) {
        e.preventDefault();
        const target = byId[docsJump.dataset.docsJump];
        if (target && $("docsQ")) { $("docsQ").value = target.model; renderDocs(); }
        close();
        const sec = $("docs");
        if (sec) sec.scrollIntoView({ behavior: "smooth" });
        return;
      }
      if (e.target.id === "mAdd") {
        addToCart(p.id, size.label, Math.max(1, parseInt($("mQty").value, 10) || 1));
        close();
        toast(`${p.model} ${size.label} 담았습니다`);
      }
    };
  }

  // ---------- 견적함 ----------
  // 구매 예정 수량 빠른 선택(직접 입력도 가능)
  const PRESETS = [1, 5, 10, 20, 50, 100, 200, 500, 1000];
  const presetSelect = (attr) => `<select class="preset" ${attr} aria-label="구매 예정 수량 빠른 선택"><option value="">빠른 선택</option>${PRESETS.map((n) => `<option value="${n}">${n.toLocaleString("ko-KR")}개</option>`).join("")}</select>`;
  function addToCart(id, size, qty) {
    const line = cart.find((l) => l.id === id && l.size === size);
    if (line) line.qty += qty;
    else cart.push({ id, size, qty });
    saveCart();
  }

  function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderCart();
    updateDocMode();
  }

  const sizeOf = (l) => byId[l.id].sizes.find((s) => s.label === l.size);

  function totals() {
    let sum = 0, ask = 0;
    cart.forEach((l) => { const pr = sizeOf(l).price; if (pr) sum += pr * l.qty; else ask += 1; });
    return { sum, ask };
  }

  function renderCart() {
    $("cartCount").textContent = cart.length;
    $("cartList").innerHTML = cart.length ? cart.map((l, i) => {
      const p = byId[l.id], pr = sizeOf(l).price;
      return `<div class="line">
        <div><strong>${esc(p.brand)} ${esc(p.model)}</strong><div class="meta">${p.overseas ? "해외배송 · " : ""}${esc(l.size)} · ${pr ? won(pr * l.qty) : "견적 시 안내"}</div></div>
        <button type="button" class="del" data-del="${i}">삭제</button>
        <div class="qrow"><span class="qlabel">구매 예정 수량</span><div class="qty"><button type="button" data-line="${i}" data-d="-1" aria-label="줄이기">−</button><input type="number" min="1" value="${l.qty}" data-qty="${i}" aria-label="구매 예정 수량"><button type="button" data-line="${i}" data-d="1" aria-label="늘리기">+</button></div>${presetSelect(`data-preset="${i}"`)}</div>
      </div>`;
    }).join("") : `<p class="sum">담은 제품이 없습니다. 제품 없이 문의만 보내셔도 됩니다.</p>`;
    const t = totals();
    $("cartSum").innerHTML = cart.length ? `${t.sum ? `표시가 합계 <b>${won(t.sum)}</b> (VAT 별도)<br>` : ""}${t.ask ? `단가는 견적서로 안내드립니다.<br>` : ""}${esc(S.shippingNote)}` : "";
  }

  function orderText(f) {
    const docOnly = isDocOnly();
    const v = (n) => f[n].value.trim();
    const lines = cart.map((l, i) => {
      const p = byId[l.id], pr = sizeOf(l).price;
      return `${i + 1}. ${p.brand} ${p.model} (${l.size})${p.overseas ? " [해외배송]" : ""} - 구매 예정 수량 ${l.qty}개${pr ? ` @ ${won(pr)}` : ""}`;
    });
    const t = totals();
    return [
      docOnly ? "[자료 요청]" : "[견적 요청]",
      v("company") ? `회사명: ${v("company")}` : "",
      v("person") ? `담당자: ${v("person")}` : "",
      v("phone") ? `연락처: ${v("phone")}` : "",
      v("bizno") ? `사업자등록번호: ${v("bizno")}` : "",
      v("email") ? `이메일: ${v("email")}` : "",
      v("address") ? `납품지: ${v("address")}` : "",
      "",
      "[요청 제품]",
      lines.length ? lines.join("\n") : (docRequestLines().length ? "(기술자료 요청 — 요청사항 참조)" : "(제품 상담 요청)"),
      t.sum ? `표시가 합계: ${won(t.sum)} (VAT 별도)` : "",
      f.plan && f.plan.value ? `구매 주기: ${f.plan.value}` : "",
      ...(usageText() ? ["", usageText()] : []),
      "",
      "[요청사항]",
      f.memo.value.trim() || "-",
    ].join("\n").replace(/\n{3,}/g, "\n\n");
  }

  function validate(f) {
    const docOnly = isDocOnly();          // 담은 제품 없음 + 요청사항에 [자료 요청] → 자료 요청 전용
    const v = (n) => f[n].value.trim();
    const mark = (n, bad) => { f[n].classList.toggle("invalid", !!bad); return !!bad; };
    let empty = false;
    if (docOnly) {
      // 자료 요청: 회사명(또는 담당자명) 1개, 연락처(또는 이메일) 1개만 필수. 사업자등록번호·납품지는 선택(비워도 됨)
      const noName = !v("company") && !v("person");
      const noContact = !v("phone") && !v("email");
      if (mark("company", noName)) empty = true;
      if (mark("person", noName)) empty = true;
      if (mark("phone", noContact)) empty = true;
      if (mark("email", noContact)) empty = true;
      mark("bizno", false); mark("address", false);
    } else {
      ["company", "person", "phone", "bizno", "email", "address"].forEach((n) => {
        if (mark(n, !v(n))) empty = true;
      });
    }
    const biz = v("bizno"), mailAddr = v("email");
    const badBiz = biz !== "" && biz.replace(/\D/g, "").length !== 10;
    const badMail = mailAddr !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mailAddr);
    const noConsent = !f.consent.checked;
    const noUse = !usageOk();
    if (badBiz) f.bizno.classList.add("invalid");
    if (badMail) f.email.classList.add("invalid");
    markUsage(noUse);
    const docNoName = docOnly && !v("company") && !v("person");
    const docNoContact = docOnly && !v("phone") && !v("email");
    setMsg(docNoName ? "회사명 또는 담당자명 중 하나를 입력해 주세요."
      : docNoContact ? "연락처 또는 이메일 중 하나를 입력해 주세요."
      : empty ? "회사명·담당자·연락처·사업자등록번호·이메일·납품지를 모두 입력해 주세요."
      : badBiz ? "사업자등록번호는 숫자 10자리입니다(예: 123-45-67890)."
      : badMail ? "이메일 주소를 확인해 주세요(예: name@company.com)."
      : noUse ? "「어디에 쓰시나요?」에서 붙이는 소재 2가지와 붙이는 부위를 입력해 주세요(소재를 모르면 '잘 모르겠음'을 고르고, 부위는 한 줄로 적어 주세요)."
      : noConsent ? "위 노란 칸의 「개인정보 수집·이용 및 국외 이전 동의」를 체크해 주세요." : "");
    $("consentBox").classList.toggle("miss", false);
    if (noUse && !empty && !badBiz && !badMail) { try { $("usageBox").scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { /* 무시 */ } }
    else if (noConsent && !empty && !badBiz && !badMail && window.TSShare) window.TSShare.needConsent($("consentBox"));
    else if (noConsent && window.TSShare) $("consentBox").classList.add("miss");
    return !empty && !badBiz && !badMail && !noUse && !noConsent;
  }

  // ---------- 용도(붙이는 소재·부위·환경)와 사진 ----------
  const MATERIALS = ["금속(철·스테인리스)", "알루미늄", "플라스틱(ABS·PC·아크릴)", "PP·PE(붙기 어려운 플라스틱)", "PVC", "고무(EPDM·실리콘 등)", "유리", "세라믹", "목재", "종이·박스", "직물·가죽", "기타", "잘 모르겠음", "재구매(이전과 동일)"];
  const ENVS = ["고온(80℃ 이상)", "저온", "물·습기", "기름·약품", "진동·충격", "야외(자외선)"];
  const MAX_PHOTOS = 3;
  const photos = [];
  const toolsOnly = () => cart.length > 0 && cart.every((l) => byId[l.id].cat === "tool");
  function usageNow() {
    const el = $("orderForm").elements;
    const g = (n) => (el[n] ? el[n].value.trim() : "");
    return { mat1: g("mat1"), mat2: g("mat2"), part: g("part"), envs: [...$("orderForm").querySelectorAll('input[name="env"]:checked')].map((i) => i.value) };
  }
  // 소재 두 칸 필수, 부위는 2자 이상(재구매·동일 제품이면 부위 생략 가능)
  function usageOk() { return true; }   // 용도 입력은 권장 사항이며 필수가 아니다
  function usageText() {
    const u = usageNow();
    if (!u.mat1 && !u.mat2 && !u.part && !u.envs.length && !photos.length) return "";
    return ["[용도 - 무엇을 붙이나요]", `붙이는 소재: ${u.mat1 || "-"} + ${u.mat2 || "-"}`, `붙이는 부위·용도: ${u.part || "-"}`, `사용 환경: ${u.envs.length ? u.envs.join(", ") : "-"}`, photos.length ? `첨부 사진: ${photos.length}장` : ""].filter(Boolean).join("\n");
  }
  function usageBrief() { const u = usageNow(); return u.mat1 || u.mat2 ? ` / 소재 ${u.mat1 || "-"}+${u.mat2 || "-"}` : ""; }
  function markUsage(bad) {
    const box = $("usageBox");
    box.classList.toggle("miss", !!bad);
    const f = $("orderForm");
    ["mat1", "mat2", "part"].forEach((n) => f.elements[n].classList.toggle("invalid", !!bad && !f.elements[n].value.trim()));
  }
  // 견적서 화면에서 용도가 비어 있어 넘어온 경우: 견적함을 열고 그 칸으로 안내
  function askUsage(items, buyer) {
    if (buyer) { const f = $("orderForm"); [["company","company"],["person","person"],["phone","phone"],["bizno","bizno"],["email","email"],["address","address"]].forEach(([k, n]) => { if (buyer[k] && f.elements[n] && !f.elements[n].value) f.elements[n].value = buyer[k]; }); }
    (items || []).forEach((l) => { if (byId[l.id] && !cart.some((c) => c.id === l.id && c.size === l.size)) cart.push({ id: l.id, size: l.size, qty: l.qty }); });
    saveCart();
    show("drawer");
    markUsage(true);
    setMsg("먼저 「어디에 쓰시나요?」에서 붙이는 소재 2가지와 부위를 입력한 뒤 다시 요청을 보내 주세요.");
    try { $("usageBox").scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { /* 무시 */ }
  }
  // 사진: 올리기 전에 줄여서(긴 변 1280px, JPEG) 휴대폰 사진도 빠르게 보낸다
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        const d = c.toDataURL("image/jpeg", 0.72);
        URL.revokeObjectURL(url);
        resolve({ name: (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", data: d.split(",")[1], preview: d });
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("사진을 읽을 수 없습니다")); };
      img.src = url;
    });
  }
  function renderPhotos() {
    const list = $("photoList");
    if (!list) return;
    list.innerHTML = photos.map((p, i) => `<div class="ph"><img src="${p.preview}" alt="첨부 사진 ${i + 1}"><button type="button" data-delphoto="${i}" aria-label="사진 ${i + 1} 삭제">삭제</button></div>`).join("");
    $("photoCount").textContent = photos.length ? `${photos.length}/${MAX_PHOTOS}장 첨부됨` : "";
  }
  (() => {
    const f = $("orderForm");
    const opt = (a) => a.map((m) => `<option>${esc(m)}</option>`).join("");
    const box = document.createElement("fieldset");
    box.className = "usage"; box.id = "usageBox";
    box.innerHTML = `<legend>어디에 쓰시나요? (선택, 알려 주시면 정확해요)</legend>
      <p class="hint">무엇과 무엇을 붙이는지 알려 주시면 맞는 제품을 정확히 안내드립니다.</p>
      <label class="u"><span class="qlabel">붙이는 소재 ①</span><select name="mat1"><option value="">선택해 주세요</option>${opt(MATERIALS)}</select></label>
      <label class="u"><span class="qlabel">붙이는 소재 ②</span><select name="mat2"><option value="">선택해 주세요</option>${opt(MATERIALS)}</select></label>
      <label class="u"><span class="qlabel">붙이는 부위·용도</span><input name="part" maxlength="120" autocomplete="off" placeholder="예: 케이스 덮개와 본체 테두리 접착"></label>
      <div class="u"><span class="qlabel">사용 환경 (해당되는 것 모두)</span><div class="envs">${ENVS.map((e) => `<label class="chk"><input type="checkbox" name="env" value="${esc(e)}"> ${esc(e)}</label>`).join("")}</div></div>
      <div class="u" id="photoBox" hidden><span class="qlabel">접착 부위 사진 (선택, 최대 ${MAX_PHOTOS}장)</span>
        <p class="hint">붙이는 부위가 보이게 2~3장 올려 주시면 더 정확합니다. 사람 얼굴·개인정보·보안 정보가 나오지 않게 찍어 주세요.</p>
        <input type="file" id="photoInput" accept="image/*" multiple>
        <div id="photoList" class="photos"></div><p class="hint" id="photoCount"></p></div>`;
    f.querySelector('textarea[name="memo"]').before(box);
    box.addEventListener("input", () => { if (usageOk()) markUsage(false); });
    if (window.TSShare && window.TSShare.photoEnabled()) {
      $("photoBox").hidden = false;
      $("photoInput").addEventListener("change", async (e) => {
        const files = [...e.target.files];
        e.target.value = "";
        let skipped = 0;
        for (const file of files) {
          if (photos.length >= MAX_PHOTOS) { skipped++; continue; }
          if (!/^image\//.test(file.type) || file.size > 25 * 1024 * 1024) { skipped++; continue; }
          try { photos.push(await shrink(file)); } catch (err) { skipped++; }
        }
        renderPhotos();
        if (skipped) setMsg(`사진 ${skipped}장은 올리지 못했습니다(최대 ${MAX_PHOTOS}장, 이미지 파일, 25MB 이하).`);
      });
      box.addEventListener("click", (e) => { const d = e.target.closest("[data-delphoto]"); if (d) { photos.splice(+d.dataset.delphoto, 1); renderPhotos(); } });
    }
  })();
  // 견적서 화면(quote.js)이 같은 용도·사진을 함께 보내도록 공유
  window.TSExtra = { text: usageText, ok: usageOk, askUsage, brief: usageBrief, photos: () => photos.slice() };
  // 안내 문구: 오류는 빨간 박스, 성공은 초록 박스로 눈에 띄게 보인다
  function setMsg(text, ok) {
    const m = $("formMsg");
    m.textContent = text;
    m.classList.toggle("ok", !!ok);
    if (text) { try { m.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) { /* 무시 */ } }
  }
  // 견적 요청 메일의 제목·요약(홈페이지 요청 알림이 '견적 요청 N종'을 알아본다)
  function summaryOf() {
    const reqs = docRequestLines();
    if (!cart.length && reqs.length) return `기술자료 요청 ${reqs.length}건 - ${reqs.map((s) => s.replace(/^\[자료 요청\]\s*/, "").replace(/\s*—.*$/, "")).join(", ")}`.slice(0, 200);
    return `견적 요청 ${cart.length}종 - ${cart.length ? cart.map((l) => `${byId[l.id].model} ${l.size}`).join(", ") : "제품 상담"}${usageBrief()}`;
  }

  // ---------- 창 열고 닫기 ----------
  let lastFocus = null;
  function show(id) {
    lastFocus = document.activeElement;
    $("scrim").hidden = false;
    const el = $(id);
    el.hidden = false;
    document.body.style.overflow = "hidden";
    if (id === "drawer") { el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); }
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });          // 화면 읽기·키보드 사용자를 위해 창 안으로 포커스 이동
  }
  function close() {
    const wasOpen = !$("modal").hidden || !$("drawer").hidden;
    $("scrim").hidden = $("modal").hidden = $("drawer").hidden = true;
    document.body.style.overflow = "";
    if (wasOpen && lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }
    lastFocus = null;
  }
  // Tab 키가 열린 창 밖으로 나가지 않게 한다
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const box = !$("modal").hidden ? $("modal") : !$("drawer").hidden ? $("drawer") : null;
    if (!box) return;
    const items = [...box.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((n) => n.offsetParent !== null && !n.hidden);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  let toastTimer;
  function toast(text) {
    $("toast").textContent = text;
    $("toast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $("toast").hidden = true; }, 1800);
  }

  document.addEventListener("click", (e) => {
    const open = e.target.closest("[data-open]");
    if (open) openModal(open.dataset.open);
    const chip = e.target.closest("[data-cat]");
    if (chip) { state.cat = chip.dataset.cat; renderChips(); renderGrid(); }
    if (e.target.closest("[data-close]") || e.target.id === "scrim") close();
    const d = e.target.closest("[data-line]");
    if (d) { const l = cart[+d.dataset.line]; l.qty = Math.max(1, l.qty + +d.dataset.d); saveCart(); }
    const del = e.target.closest("[data-del]");
    if (del) { cart.splice(+del.dataset.del, 1); saveCart(); }
    const docReq = e.target.closest("[data-doc-req]");
    if (docReq && byId[docReq.dataset.docReq]) { e.preventDefault(); requestDocs(byId[docReq.dataset.docReq]); }
  });
  document.addEventListener("change", (e) => {
    if (e.target.name === "consent" || (e.target.id && e.target.id.endsWith("Consent"))) {
      const box = e.target.closest(".consent-card");
      if (box && e.target.checked) { box.classList.remove("miss"); if (e.target.name === "consent") setMsg(""); }
    }
    if (e.target.dataset.preset !== undefined && e.target.value) {
      cart[+e.target.dataset.preset].qty = parseInt(e.target.value, 10) || 1;
      saveCart();
      return;
    }
    if (e.target.dataset.qty !== undefined) {
      cart[+e.target.dataset.qty].qty = Math.max(1, parseInt(e.target.value, 10) || 1);
      saveCart();
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  $("q").addEventListener("input", (e) => { state.q = e.target.value.trim(); if (state.q) { state.cat = "all"; renderChips(); } renderGrid(); });
  $("q").addEventListener("keydown", (e) => { if (e.key === "Enter") $("products").scrollIntoView(); });
  $("sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(); });
  if ($("docsQ")) $("docsQ").addEventListener("input", renderDocs);
  $("cartBtn").addEventListener("click", () => show("drawer"));
  $("orderForm").elements.memo.addEventListener("input", updateDocMode);   // [자료 요청] 문구가 생기거나 지워지면 필수 항목 안내를 바꾼다
  $("orderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!validate(f)) return;
    const text = orderText(f);
    // 자동 발송(EmailJS): 고객 PC에 메일 프로그램이 없어도 대표 메일함으로 바로 도착한다. 실패하면 아래 메일 프로그램 방식으로 넘어간다.
    const sendBtn = f.querySelector('button[type="submit"]');
    if (window.TSShare && window.emailjs && !sendBtn.disabled) {
      const label = sendBtn.textContent;
      sendBtn.disabled = true; sendBtn.textContent = "전송 중...";
      try {
        const r = await window.TSShare.sendRequest(buyerFromForm(), text, summaryOf(), "쇼핑몰 견적함", photos.slice());
        const what = isDocOnly() ? "자료 요청이" : "견적 요청이";
        setMsg(r === "dup" ? "이미 접수된 요청입니다. 확인 후 연락드리겠습니다."
          : r === "nophoto" ? what + " 접수되었지만 사진은 전송되지 못했습니다. 카카오톡이나 회신 메일로 사진을 보내 주세요."
          : r === "unsure" ? what + " 접수되었습니다. 사진 도착은 확인되지 않아 카카오톡으로도 보내 주시면 확실합니다."
          : what + " 접수되었습니다." + (photos.length ? ` 사진 ${photos.length}장도 함께 전달되었습니다.` : "") + " 확인 후 입력하신 연락처로 회신드리겠습니다.", true);
        track("quote_request_submit", { request_type: isDocOnly() ? "doc" : "quote", item_count: cart.length });
        sendBtn.textContent = "접수 완료";
        setTimeout(() => { sendBtn.disabled = false; sendBtn.textContent = label; }, 15000);
        return;
      } catch (err) {
        console.error("견적 자동 발송 실패:", err);
        sendBtn.disabled = false; sendBtn.textContent = label;
        setMsg("자동 전송에 실패해 메일 프로그램을 엽니다. 열리지 않으면 카카오톡 또는 전화(" + C.phone + ")로 보내 주세요.");
      }
    }
    const subject = (isDocOnly() ? "자료 요청 - " : "견적 요청 - ") + (f.company.value.trim() || f.person.value.trim());
    let url = mail(subject, text);
    let long = false;
    if (url.length > 1900) {          // 메일 프로그램은 너무 긴 주소를 잘라 버리므로 본문은 붙여넣기로 안내한다
      long = true;
      url = mail(subject, "견적함 내용이 길어 복사해 두었습니다. 이 칸에 붙여넣기(Ctrl+V) 해 주세요." + "\n회사명: " + f.company.value.trim() + "\n담당자: " + f.person.value.trim() + "\n연락처: " + f.phone.value.trim() + "\n사업자등록번호: " + f.bizno.value.trim() + "\n이메일: " + f.email.value.trim() + "\n납품지: " + f.address.value.trim() + "\n");
    }
    let copied = false;
    try { await navigator.clipboard.writeText(text); copied = true; } catch (err) { /* 복사 못 해도 메일은 연다 */ }
    let left = false;
    const mark = () => { left = true; };
    window.addEventListener("blur", mark, { once: true });
    document.addEventListener("visibilitychange", mark, { once: true });
    location.href = url;
    $("formMsg").textContent = long
      ? "메일이 열리면 본문에 붙여넣기(Ctrl+V) 후 '보내기'를 눌러 주세요. 요청 내용은 복사해 두었습니다."
      : "메일 프로그램이 열리면 '보내기'를 눌러 주세요.";
    setTimeout(() => {
      window.removeEventListener("blur", mark);
      if (left) return;
      $("formMsg").textContent = (copied ? "요청 내용을 복사해 두었습니다. " : "") + `메일 프로그램이 열리지 않았다면 아래 '다른 방법'으로 보내 주세요. 복사한 내용을 붙여넣으면 됩니다.`;
      const alt = document.querySelector(".alt-contact");
      if (alt) alt.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 2200);
  });
  // 견적함에서 이미 적어 둔 회사 정보를 견적서에 미리 채운다
  function buyerFromForm() {
    const f = $("orderForm");
    const v = (n) => (f[n] ? f[n].value.trim() : "");
    return { company: v("company"), person: v("person"), phone: v("phone"), bizno: v("bizno"), email: v("email"), address: v("address") };
  }
  $("quoteBtn").addEventListener("click", () => {
    if (!cart.length) { toast("견적함에 제품을 먼저 담아 주세요"); return; }
    if (window.TSQuote) window.TSQuote.open(cart, buyerFromForm(), (ls) => { ls.forEach((l, i) => { if (cart[i]) cart[i].qty = l.qty; }); saveCart(); });
  });
  $("copyBtn").addEventListener("click", async () => {
    const f = $("orderForm");
    if (!validate(f)) return;
    try {
      await navigator.clipboard.writeText(orderText(f));
      toast(`복사했습니다. ${C.email}로 보내 주세요`);
    } catch (err) {
      $("formMsg").textContent = "복사하지 못했습니다. '메일로 견적 요청'을 이용해 주세요.";
    }
  });

  // 카카오톡 채널 채팅으로 견적 요청: 내용을 복사하고 채팅창을 연다(채팅 입력창에 붙여넣기)
  if (C.kakao) {
    $("kakaoBtn").hidden = false;
    $("kakaoBtn").addEventListener("click", async () => {
      const f = $("orderForm");
      if (!validate(f)) return;
      const text = orderText(f);
      const TS = window.TSShare;
      if (!TS) { window.open(C.kakao, "_blank"); return; }
      // 순서가 중요: ① 복사 ② 카카오톡 창 열기. 열고 나서 복사하면 브라우저가 복사를 거부해 채팅창이 빈 채로 열렸다(예전 문제).
      const copying = TS.copyNow(text);
      const opened = TS.openKakao();
      const copied = await copying;
      setMsg("");
      const status = TS.guide($("kakaoGuide"), text, copied, opened);
      // 고객이 붙여넣기를 못 해도 요청이 사라지지 않도록 회사 메일로도 접수한다
      try {
        const r = await TS.sendRequest(buyerFromForm(), text, summaryOf(), "쇼핑몰 견적함 - 카카오톡 채팅 문의 예정", photos.slice());
        status.textContent = r === "dup" ? "✔ 이미 회사 메일로 접수된 요청입니다."
          : "✔ 요청 내용이 회사 메일로도 접수되었습니다." + (photos.length ? (r === "nophoto" ? " 사진은 전송되지 못했으니 카톡 채팅에 직접 보내 주세요." : r === "unsure" ? " 사진 도착은 확인되지 않았으니 카톡 채팅에도 보내 주시면 확실합니다." : ` 사진 ${photos.length}장도 함께 전달되었습니다.`) : "") + " 카카오톡 전송이 어려워도 입력하신 연락처로 회신드립니다.";
      } catch (err) { console.error("견적 자동 접수 실패:", err); }
    });
  }

  // 메일 프로그램이 없는 고객을 위한 다른 방법
  (() => {
    const p = document.createElement("p");
    p.className = "alt-contact";
    p.innerHTML = `다른 방법: ${C.kakao ? `<a href="${esc(C.kakao)}" target="_blank" rel="noopener">카카오톡 상담</a> · ` : ""}<a href="tel:${C.phone.replace(/\D/g, "")}">전화 ${esc(C.phone)}</a> · 메일 ${esc(C.email)}`;
    $("orderForm").appendChild(p);
  })();
  if (S.priceDate && $("priceDate")) $("priceDate").textContent = S.priceDate;

  // ---------- 처음 화면 ----------
  $("heroCall").href = "tel:" + C.phone.replace(/-/g, "");
  $("heroCall").textContent = "전화 상담 " + C.phone;
  // 홈 → 맞춤 제품 추천 도구(/recommend/) 연결: #askAdvice는 index.html의 href(/recommend/#recommender)를 그대로 두고,
  // 메일 추천 요청은 #mailAdvice 링크로 분리한다(추천 도구는 홈에서 고아 페이지였음).
  $("mailAdvice").href = mail("제품 추천 요청", "붙이는 재질:\n사용 온도:\n필요한 강도:\n회사명:\n담당자:\n연락처:\n");
  $("bizInfo").innerHTML = `<strong>${esc(C.name)}</strong><br>대표 ${esc(C.ceo)} · 사업자등록번호 ${esc(C.bizNo)}${C.mailOrderNo ? " · 통신판매업 신고 " + esc(C.mailOrderNo) : ""}<br>${esc(C.address)}<br>전화 ${esc(C.phone)} · 이메일 ${esc(C.email)}`;
  renderChips();
  renderGrid();
  renderCart();
  renderDocs();
  updateDocMode();

  // ---------- 주소의 조건으로 바로 열기 ----------
  // ?p=제품id(모달 열기) · ?cat=분류(분류 선택) · ?doc=모델(기술자료 요청 — 상세 페이지의 CTA가 이 주소로 연결)
  (() => {
    let params;
    try { params = new URLSearchParams(location.search); } catch (err) { return; }
    const cat = params.get("cat");
    if (cat && S.categories.some((c) => c.id === cat)) {
      state.cat = cat; state.q = ""; renderChips(); renderGrid();
    }
    const pid = params.get("p");
    if (pid && byId[pid]) {
      if (state.cat !== "all") { state.cat = "all"; renderChips(); renderGrid(); }
      openModal(pid);
    }
    const doc = params.get("doc");
    if (doc) {
      const key = norm(doc);
      const target = S.products.find((x) => x.id === doc || norm(x.model) === key);
      if (target) {
        if ($("docsQ")) { $("docsQ").value = target.model; renderDocs(); }
        const sec = $("docs");
        if (sec) sec.scrollIntoView();
        if (target.hasDocs) requestDocs(target, { silent: true });
      }
    }
  })();
})();
