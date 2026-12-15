/* 디자인 선택. products.js의 design / showDesignPicker 값으로 기본 디자인과 선택 버튼 표시를 정합니다. */
(function () {
  "use strict";
  const S = window.SHOP;
  const DESIGNS = [
    { id: "navy", name: "1 기본" },
    { id: "show", name: "2 쇼룸" },
    { id: "mini", name: "3 미니멀" },
    { id: "dark", name: "4 다크" },
    { id: "list", name: "5 카탈로그" },
  ];
  const KEY = "ts_shop_design";
  const known = (id) => DESIGNS.some((d) => d.id === id);
  const picker = S.showDesignPicker === true;

  let saved = null;
  if (picker) {
    try { saved = localStorage.getItem(KEY); } catch (e) { saved = null; }
  }
  const fromUrl = picker ? new URLSearchParams(location.search).get("design") : null;
  const start = [fromUrl, saved, S.design, "navy"].find(known);

  // ---------- 쇼룸 디자인 전용: 대표 사진과 분류 타일 ----------
  const hero = document.querySelector(".hero-grid");
  const photos = document.createElement("div");
  photos.className = "hero-photos";
  photos.innerHTML = ["pa657", "e60hp", "403", "242"]
    .map((id) => S.products.find((p) => p.id === id))
    .filter((p) => p && p.img)
    .map((p) => `<button type="button" data-open="${p.id}"><img src="${p.img}" alt="${p.brand} ${p.model}"><span>${p.model}</span></button>`)
    .join("");
  hero.appendChild(photos);

  const tiles = document.createElement("section");
  tiles.className = "wrap tiles";
  tiles.innerHTML = "<h2>용도로 찾기</h2><div>" + S.categories.map((c) => {
    const items = S.products.filter((p) => p.cat === c.id);
    const face = items.find((p) => p.img);
    return `<button type="button" data-cat="${c.id}">${face ? `<img src="${face.img}" alt="">` : ""}<strong>${c.name}</strong><span>${c.desc} · ${items.length}종</span></button>`;
  }).join("") + "</div>";
  const main = document.getElementById("products");
  main.parentNode.insertBefore(tiles, main);
  tiles.addEventListener("click", (e) => { if (e.target.closest("[data-cat]")) main.scrollIntoView(); });

  function apply(id) {
    document.body.dataset.design = id;
    document.querySelectorAll(".design-picker [data-design-id]").forEach((b) => b.classList.toggle("on", b.dataset.designId === id));
  }

  if (picker) {
    const bar = document.createElement("div");
    bar.className = "design-picker";
    bar.innerHTML = "<span>디자인 고르기</span>" + DESIGNS.map((d) => `<button type="button" data-design-id="${d.id}">${d.name}</button>`).join("");
    bar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-design-id]");
      if (!b) return;
      apply(b.dataset.designId);
      try { localStorage.setItem(KEY, b.dataset.designId); } catch (err) { /* 저장이 안 되면 이번 화면에만 적용 */ }
      window.scrollTo(0, 0);
    });
    document.body.appendChild(bar);
  }
  apply(start);
})();
