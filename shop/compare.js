/* 특징 한눈에 보기: details.js 내용을 분류별 표로 보여줍니다. */
(function () {
  "use strict";
  const S = window.SHOP, D = window.DETAILS || {};
  const box = document.getElementById("compare");
  if (!box) return;
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const spec = (d, ...keys) => { const r = d.specs.find((x) => keys.includes(x[0])); return r ? r[1] : "-"; };
  const list = (items) => "<ul>" + items.map((t) => `<li>${esc(t)}</li>`).join("") + "</ul>";
  const cats = S.categories.filter((c) => c.id !== "tool");
  let now = "uv";

  function draw() {
    const rows = S.products.filter((p) => p.cat === now && D[p.id]).map((p) => {
      const d = D[p.id];
      const cells = [
        ["제품", `<button type="button" class="model" data-open="${p.id}">${esc(p.model)}</button>`],
        ["특징", list(d.features.slice(0, 3))],
        ["주 용도", list(d.uses.slice(0, 2))],
        ["점도", esc(spec(d, "점도", "점도(210℃)"))],
        ["고정 시간", esc(spec(d, "고정 시간", "고정 시간(강재)"))],
        ["용량·포장", list(d.packs.map((k) => k.join(" ") + (((window.BOX || {})[p.id] || {})[k[0]] ? ` (1박스 ${window.BOX[p.id][k[0]]}개)` : "")))],
      ];
      return "<tr>" + cells.map(([th, v]) => `<td data-th="${th}"><div>${v}</div></td>`).join("") + "</tr>";
    }).join("");
    box.innerHTML = "<h2>특징 한눈에 보기</h2><p>제품 번호를 누르면 상세 설명이 열립니다. '-'는 확인된 값이 없는 항목입니다. 수치는 대표값이므로 TDS를 확인해 주세요.</p>" +
      '<div class="compare-tabs">' + cats.map((c) => `<button type="button" class="${c.id === now ? "on" : ""}" data-compare="${c.id}">${esc(c.name)}</button>`).join("") + "</div>" +
      "<table><thead><tr><th>제품</th><th>특징</th><th>주 용도</th><th>점도</th><th>고정 시간</th><th>용량·포장</th></tr></thead><tbody>" + rows + "</tbody></table>";
  }

  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-compare]");
    if (b) { now = b.dataset.compare; draw(); }
  });
  draw();
})();
