/* 기술 가이드(#guide) — 이미지 확대 보기 · '난접착물·프라이머 견적/기술자료 문의' 버튼 (2026-12-22) */
(function () {
  "use strict";

  // ---------- 이미지 확대 보기(라이트박스) ----------
  var lb = document.getElementById("guideLightbox");
  if (lb) {
    var img = document.getElementById("guideLightboxImg");
    var cap = document.getElementById("guideLightboxCap");
    var orig = document.getElementById("guideLightboxOpen");
    var lastFocus = null;

    var open = function (src, caption, alt) {
      lastFocus = document.activeElement;
      img.src = src;
      img.alt = alt || caption || "기술 가이드 이미지";
      if (cap) cap.textContent = caption || "";
      if (orig) orig.href = src;
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      lb.setAttribute("tabindex", "-1");
      try { lb.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
    };
    var close = function () {
      if (lb.hidden) return;
      lb.hidden = true;
      document.body.style.overflow = "";
      if (lastFocus && document.contains(lastFocus)) {
        try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
      }
      lastFocus = null;
    };

    document.addEventListener("click", function (e) {
      var thumb = e.target.closest ? e.target.closest("[data-guide-img]") : null;
      if (thumb) {
        e.preventDefault();
        open(thumb.getAttribute("data-guide-img"), thumb.getAttribute("data-guide-cap"), "");
        return;
      }
      if (e.target.closest && e.target.closest("[data-guide-close]")) { close(); return; }
      if (e.target === lb || (e.target.classList && e.target.classList.contains("guide-lightbox-stage"))) close();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  }

  // ---------- '난접착물·프라이머 견적/기술자료 문의' — 기존 견적·자료 요청 폼(#drawer)을 연다 ----------
  var GUIDE_LINE = "[자료 요청] 난접착 플라스틱(PP·PE·PTFE·POM) 프라이머·전용 접착제 — 견적 및 TDS·SDS 자료 문의";
  function inquire(topic) {
    var f = document.getElementById("orderForm");
    var memo = f && f.elements ? f.elements.memo : null;
    if (!memo) return;
    var cur = (memo.value || "").replace(/\s+$/, "");
    var has = cur.split("\n").some(function (s) { return s.trim() === GUIDE_LINE; });
    if (!has) memo.value = cur ? cur + "\n" + GUIDE_LINE : GUIDE_LINE;
    // script.js 의 자료 요청 모드(필수 항목 안내) 갱신
    try { memo.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) { /* 무시 */ }
    var cartBtn = document.getElementById("cartBtn");
    if (cartBtn) cartBtn.click();
    memo.classList.remove("flash");
    void memo.offsetWidth;
    memo.classList.add("flash");
    setTimeout(function () {
      try { memo.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { /* 무시 */ }
    }, 120);
    try {
      if (typeof window.gtag === "function") window.gtag("event", "guide_cta_click", { guide: topic || "primer" });
    } catch (e) { /* 무시 */ }
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-guide-cta]") : null;
    if (b) { e.preventDefault(); inquire(b.getAttribute("data-guide-cta")); }
  });
})();
