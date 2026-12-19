/* 상품 목록 - 이 파일만 고치면 사이트에 반영됩니다.
   img: 제품 사진 파일(images 폴더). 없으면 '사진 준비 중'으로 표시됩니다.
   price: 비워 두면(null) '견적 시 안내'로 표시됩니다. (2026-12-15부터 가격 비공개, 가격 포함 원본은 공개본_보관_20261215\products.js)
   sizes: [{ label: "20g", price: null }]
   hasDocs: true → TDS·국문 SDS(기술자료) 요청 대상 제품입니다. 직행 PDF 주소는 넣지 마세요(요청 시 이메일 발송).
   ※ 매입가·거래처 정보는 절대 넣지 마세요. 이 파일은 방문자가 모두 볼 수 있습니다. */
window.SHOP = {
  design: "show",            // 기본 디자인: navy, show, mini, dark, list
  showDesignPicker: false,    // 디자인을 정한 뒤 false 로 바꾸면 선택 버튼이 사라집니다
  company: {
    name: "주식회사 태산솔루션",
    ceo: "박문철",
    bizNo: "510-87-01114",
    mailOrderNo: "",               // 통신판매업 신고 후 번호를 넣으세요
    address: "대전광역시 서구 도안북로 88(도안동) 목원대학교 창업진흥센터 O1관 312호",
    phone: "010-9485-9738",
    email: "taesanrec333@naver.com",
    kakao: "https://pf.kakao.com/_ijxhxmX/chat",                     // 카카오톡 채널 주소(https://pf.kakao.com/...)를 넣으면 챗봇에 상담 버튼이 생깁니다
  },
  priceDate: "",
  shippingNote: "10개 미만 주문은 배송비 별도",
  categories: [
    { id: "instant", name: "순간접착제", desc: "빠른 조립" },
    { id: "thread", name: "나사고정·고정제", desc: "풀림 방지·끼워맞춤" },
    { id: "seal", name: "배관 실런트", desc: "누설 방지" },
    { id: "structural", name: "에폭시·구조용", desc: "고강도 접합" },
    { id: "uv", name: "광경화(UV)", desc: "빛으로 경화" },
    { id: "hotmelt", name: "핫멜트", desc: "Technomelt" },
    { id: "prep", name: "프라이머·활성제", desc: "접착 전처리" },
    { id: "tool", name: "도포 장비·부자재", desc: "건·노즐" },
  ],
  products: [
    { id: "401", img: "images/401.jpg", cat: "instant", shape: "bottle", brand: "LOCTITE", model: "401", title: "범용 순간접착제", tags: ["금속", "플라스틱", "고무"], sizes: [{ label: "20g", price: null }, { label: "500ml", price: null }], hasDocs: true },
    { id: "402", overseas: true, img: "images/402.jpg", cat: "instant", shape: "bottle", brand: "LOCTITE", model: "402", title: "내열 속경화 순간접착제", tags: ["135℃", "속경화"], sizes: [{ label: "20g", price: null }, { label: "500g", price: null }], hasDocs: true },
    { id: "403", img: "images/403.jpg", cat: "instant", shape: "bottle", brand: "LOCTITE", model: "403", title: "저냄새·저백화 순간접착제", tags: ["외관 부품"], best: true, sizes: [{ label: "20g", price: null }, { label: "454g", price: null }], hasDocs: true },
    { id: "406", img: "images/406.jpg", cat: "instant", shape: "bottle", brand: "LOCTITE", model: "406", title: "플라스틱·고무용 순간접착제", tags: ["플라스틱", "고무"], sizes: [{ label: "20g", price: null }, { label: "500g" }], hasDocs: true },
    { id: "435", img: "images/435.jpg", cat: "instant", shape: "bottle", brand: "LOCTITE", model: "435", title: "강인화 순간접착제", tags: ["충격 대응"], sizes: [{ label: "20g", price: null }, { label: "500g" }], hasDocs: true },
    { id: "460", img: "images/460.jpg", cat: "instant", shape: "bottle", brand: "LOCTITE", model: "460", title: "저냄새·저백화 순간접착제", tags: ["외관 부품"], sizes: [{ label: "20g", price: null }, { label: "50g" }, { label: "500g", price: null }], hasDocs: true },
    { id: "480", img: "images/480.jpg", cat: "instant", shape: "bottle", brand: "LOCTITE", model: "480", title: "강인화 순간접착제(흑색)", tags: ["금속", "고무"], sizes: [{ label: "20g", price: null }, { label: "500g", price: null }], hasDocs: true },
    { id: "495", img: "images/495.jpg", cat: "instant", shape: "bottle", brand: "LOCTITE", model: "495", title: "범용 순간접착제", tags: ["시아노아크릴레이트"], sizes: [{ label: "20g", price: null }, { label: "50g" }, { label: "500g" }], hasDocs: true },
    { id: "454", img: "images/454.jpg", cat: "instant", shape: "tube", brand: "LOCTITE", model: "454", title: "젤 타입 순간접착제", tags: ["수직면", "틈새"], sizes: [{ label: "20g", price: null }], hasDocs: true },

    { id: "222", img: "images/222.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "222", title: "저강도 나사 고정제", tags: ["풀림 방지", "소형 나사"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "242", img: "images/242.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "242", title: "중강도 나사고정제", tags: ["분해 가능"], sizes: [{ label: "10ml" }, { label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "243", img: "images/243.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "243", title: "중강도 범용 나사 고정제", tags: ["풀림 방지", "내유성"], sizes: [{ label: "10ml", price: null }, { label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "263", img: "images/263.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "263", title: "고강도 나사고정제", tags: ["영구 고정"], sizes: [{ label: "10ml", price: null }, { label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "272", img: "images/272.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "272", title: "고강도·내열 나사고정제", tags: ["고온"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "277", img: "images/277.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "277", title: "대구경용 고강도 나사고정제", tags: ["대형 볼트"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "290", img: "images/290.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "290", title: "침투형 나사 고정제", tags: ["체결 후 도포"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "609", img: "images/609.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "609", title: "원통 끼워맞춤 고정제", tags: ["베어링", "부싱"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "620", img: "images/620.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "620", title: "내열 원통 고정제", tags: ["고온"], sizes: [{ label: "50ml" }, { label: "250ml", price: null }], hasDocs: true },
    { id: "638", img: "images/638.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "638", title: "고강도 원통 고정제", tags: ["베어링", "샤프트"], sizes: [{ label: "250ml", price: null }], hasDocs: true },
    { id: "641", img: "images/641.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "641", title: "분해 가능 원통 고정제", tags: ["베어링", "유지보수"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "648", img: "images/648.jpg", cat: "thread", shape: "bottle", brand: "LOCTITE", model: "648", title: "고강도 원통 고정제", tags: ["샤프트"], sizes: [{ label: "50ml" }, { label: "250ml", price: null }], hasDocs: true },

    { id: "565", img: "images/565.jpg", cat: "seal", shape: "tube", brand: "LOCTITE", model: "565", title: "배관 나사 실런트", tags: ["금속 배관"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "577", img: "images/577.jpg", cat: "seal", shape: "tube", brand: "LOCTITE", model: "577", title: "배관 나사 실런트", tags: ["금속 배관"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "510", img: "images/510.jpg", cat: "seal", shape: "tube", brand: "LOCTITE", model: "510", title: "내열 플랜지 실런트", tags: ["플랜지", "가스켓"], sizes: [{ label: "50ml", price: null }, { label: "300ml", price: null }], hasDocs: true },
    { id: "518", img: "images/518.jpg", cat: "seal", shape: "tube", brand: "LOCTITE", model: "518", title: "범용 플랜지 실런트", tags: ["플랜지", "가스켓"], sizes: [{ label: "50ml", price: null }], hasDocs: true },
    { id: "567", img: "images/567.jpg", cat: "seal", shape: "tube", brand: "LOCTITE", model: "567", title: "배관 나사 실런트(테이퍼 나사)", tags: ["금속 배관", "내열"], sizes: [{ label: "50ml", price: null }, { label: "250ml", price: null }], hasDocs: true },
    { id: "5910", img: "images/5910.jpg", cat: "seal", shape: "tube", brand: "LOCTITE SI", model: "5910", title: "실리콘 플랜지 실런트", tags: ["검정", "실리콘"], sizes: [{ label: "50ml", price: null }, { label: "100ml", price: null }, { label: "300ml", price: null }], hasDocs: true },

    { id: "e60hp", img: "images/e60hp.jpg", cat: "structural", shape: "cartridge", brand: "LOCTITE EA", model: "E-60HP", title: "강인화 2액형 에폭시", tags: ["긴 작업시간", "고박리"], best: true, sizes: [{ label: "50ml", price: null }, { label: "400ml", price: null }], hasDocs: true },
    { id: "e30cl", img: "images/e30cl.jpg", cat: "structural", shape: "cartridge", brand: "LOCTITE EA", model: "E-30CL", title: "투명 2액형 에폭시", tags: ["유리", "투명"], sizes: [{ label: "50ml", price: null }, { label: "200ml" }], hasDocs: true },
    { id: "m121hp", img: "images/m121hp.jpg", cat: "structural", shape: "cartridge", brand: "LOCTITE EA", model: "M-121HP", title: "2액형 구조용 에폭시", tags: ["구조 접합"], sizes: [{ label: "50ml", price: null }], hasDocs: true },
    { id: "326", img: "images/326.jpg", cat: "structural", shape: "bottle", brand: "LOCTITE AA", model: "326", title: "구조용 아크릴 접착제", tags: ["자석 접착", "활성제 경화"], sizes: [{ label: "50ml", price: null }, { label: "1L", price: null }], hasDocs: true },
    { id: "ea9412", cat: "structural", shape: "cartridge", brand: "LOCTITE EA", model: "9412", title: "2액형 에폭시", tags: ["구조 접합"], sizes: [{ label: "10lb 키트", price: null }], hasDocs: true },

    { id: "3105", img: "images/3105.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3105", title: "저점도 투명 광경화 접착제", tags: ["저점도", "유리·플라스틱"], sizes: [{ label: "1L", price: null }, { label: "15L" }], hasDocs: true },
    { id: "3106", img: "images/3106.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3106", title: "중점도 광경화 접착제", tags: ["틈 메움", "흐름 방지"], sizes: [{ label: "25ml" }, { label: "1L", price: null }, { label: "15L" }], hasDocs: true },
    { id: "3301", img: "images/3301.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3301", title: "유연한 저점도 광경화 접착제", tags: ["PVC·PC", "의료기기"], sizes: [{ label: "25ml" }], hasDocs: true },
    { id: "3311", img: "images/3311.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3311", title: "광경화 접착제", tags: ["의료기기 플라스틱"], sizes: [{ label: "25ml" }, { label: "250ml", price: null }, { label: "1L", price: null }], hasDocs: true },
    { id: "3321", img: "images/3321.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3321", title: "고점도 의료기기용 광경화 접착제", tags: ["고점도", "의료기기"], sizes: [{ label: "25ml" }, { label: "1L", price: null }], hasDocs: true },
    { id: "3341", img: "images/3341.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3341", title: "연질 PVC용 광경화 접착제", tags: ["연질 PVC", "형광 검사"], sizes: [{ label: "25ml" }, { label: "15L" }], hasDocs: true },
    { id: "3491", img: "images/3491.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3491", title: "저황변 투명 광경화 접착제", tags: ["저황변", "고투명"], sizes: [{ label: "1L" }], hasDocs: true },
    { id: "3494", img: "images/3494.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3494", title: "유리 접착용 광경화 접착제", tags: ["유리", "내습·내수"], sizes: [{ label: "25ml" }], hasDocs: true },
    { id: "3525", img: "images/3525.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3525", title: "강인화 고강도 광경화 접착제", tags: ["고강도", "140℃"], sizes: [{ label: "25ml" }, { label: "1L" }], hasDocs: true },
    { id: "3526", img: "images/3526.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3526", title: "그늘 부위 2차 경화형 접착제", tags: ["가열 2차경화"], sizes: [{ label: "1L" }], hasDocs: true },
    { id: "3922", img: "images/3922.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3922", title: "주사바늘 접착용 광경화 접착제", tags: ["오토클레이브", "형광 검사"], sizes: [{ label: "25ml" }, { label: "1L" }], hasDocs: true },
    { id: "3942", img: "images/3942.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "3942", title: "의료기기용 광경화 접착제", tags: ["UV 경화", "플라스틱"], sizes: [{ label: "1L" }], hasDocs: true },
    { id: "352", img: "images/352.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE AA", model: "352", title: "내화학성 구조용 UV 접착제", tags: ["금속·유리", "내진동"], sizes: [{ label: "50ml" }, { label: "1L", price: null }], hasDocs: true },
    { id: "5088", img: "images/5088.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE SI", model: "5088", title: "UV·습기 경화 실리콘", tags: ["실리콘", "-60~200℃"], sizes: [{ label: "300ml", price: null }], hasDocs: true },
    { id: "4305", img: "images/4305.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE", model: "4305", title: "광경화 순간접착제 (저강도 광원)", tags: ["2초 고정", "UV·습기"], sizes: [{ label: "28g (1oz)", price: null }], hasDocs: true },
    { id: "4310", img: "images/4310.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE", model: "4310", title: "광경화 순간접착제", tags: ["빠른 고정"], sizes: [{ label: "28g (1oz)" }, { label: "454g (1lb)", price: null }], hasDocs: true },
    { id: "4311", img: "images/4311.jpg", cat: "uv", shape: "bottle", brand: "LOCTITE", model: "4311", title: "광경화 순간접착제 (필렛·표면)", tags: ["형광 검사", "UV·습기"], sizes: [{ label: "28g (1oz)" }, { label: "454g (1lb)" }], hasDocs: true },

    { id: "pa657", img: "images/pa657.jpg", cat: "hotmelt", shape: "bag", brand: "TECHNOMELT", model: "PA 657", title: "폴리아미드 핫멜트(흑색)", tags: ["저압 몰딩", "커넥터"], best: true, sizes: [{ label: "20kg", price: null }], hasDocs: true },
    { id: "pa678", img: "images/pa678.jpg", cat: "hotmelt", shape: "bag", brand: "TECHNOMELT", model: "PA 678", title: "폴리아미드 핫멜트(흑색)", tags: ["저압 몰딩"], best: true, sizes: [{ label: "20kg", price: null }], hasDocs: true },
    { id: "pa646", img: "images/pa646.jpg", cat: "hotmelt", shape: "bag", brand: "TECHNOMELT", model: "PA 646", title: "폴리아미드 핫멜트", tags: ["저압 몰딩"], sizes: [{ label: "20kg", price: null }], hasDocs: true },
    { id: "supra100", img: "images/supra100.jpg", cat: "hotmelt", shape: "bag", brand: "TECHNOMELT", model: "SUPRA 100", title: "포장용 핫멜트", tags: ["박스 포장"], sizes: [{ label: "25kg" }], hasDocs: true },

    { id: "sf770", img: "images/sf770.jpg", cat: "prep", shape: "bottle", brand: "LOCTITE SF", model: "770", title: "난접착 플라스틱용 프라이머", tags: ["PP", "PE"], sizes: [{ label: "52ml", price: null }, { label: "473ml", price: null }], hasDocs: true },
    { id: "sf7649", img: "images/sf7649.jpg", cat: "prep", shape: "bottle", brand: "LOCTITE SF", model: "7649", title: "혐기성 접착제용 프라이머", tags: ["경화 촉진"], sizes: [{ label: "169ml", price: null }, { label: "500ml" }], hasDocs: true },
    { id: "sf7387", img: "images/sf7387.jpg", cat: "prep", shape: "bottle", brand: "LOCTITE SF", model: "7387", title: "아크릴 접착제용 활성제", tags: ["활성제"], sizes: [{ label: "13ml", price: null }, { label: "128g", price: null }], hasDocs: true },
    { id: "sf7452", img: "images/sf7452.jpg", cat: "prep", shape: "bottle", brand: "LOCTITE SF", model: "7452", title: "순간접착제 경화 촉진제", tags: ["촉진제"], sizes: [{ label: "52ml", price: null }], hasDocs: true },

    { id: "gun", img: "images/gun.jpg", cat: "tool", shape: "gun", brand: "도포 장비", model: "에폭시 건", title: "2액형 카트리지용 수동 건", tags: ["50ml 카트리지"], sizes: [{ label: "1개", price: null }] },
    { id: "nozzle", img: "images/nozzle.jpg", cat: "tool", shape: "nozzle", brand: "부자재", model: "믹싱 노즐", title: "2액형 혼합 노즐", tags: ["소모품"], sizes: [{ label: "E-60HP용", price: null }, { label: "E-30CL용", price: null }] },
  ],
};
