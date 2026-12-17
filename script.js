(function () {
  "use strict";
  const S = window.SHOP;
  const C = S.company;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  const byId = Object.fromEntries(S.products.map((p) => [p.id, p]));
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


  function openModal(id) {
    const p = byId[id];
    let size = p.sizes[0];
    const q = encodeURIComponent(`${p.brand.split(" ")[0]} ${p.model}`);
    const hasDocs = p.cat !== "tool";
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
        ${hasDocs ? `<div class="docs"><a href="https://tdx.henkel.com/com/en.html?searchTerm=${q}" target="_blank" rel="noopener">TDS 찾기</a><a href="https://mysds.henkel.com/index.html#/appSelection" target="_blank" rel="noopener">SDS(MSDS) 찾기</a></div>` : ""}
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
  $("askAdvice").href = mail("제품 추천 요청", "붙이는 재질:\n사용 온도:\n필요한 강도:\n회사명:\n담당자:\n연락처:\n");
  $("bizInfo").innerHTML = `<strong>${esc(C.name)}</strong><br>대표 ${esc(C.ceo)} · 사업자등록번호 ${esc(C.bizNo)}${C.mailOrderNo ? " · 통신판매업 신고 " + esc(C.mailOrderNo) : ""}<br>${esc(C.address)}<br>전화 ${esc(C.phone)} · 이메일 ${esc(C.email)}`;
  renderChips();
  renderGrid();
  renderCart();
})();
