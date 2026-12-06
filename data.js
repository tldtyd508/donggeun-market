// 동근마켓: 100원에서 어디까지? — 단계 진화형 동근 경영·미연시 채팅 시뮬레이션 데이터

// 🎯 난이도 프리셋 (초보자 / 보통 / 헬)
const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: '🌱 초보자',
    sub: '체력 3 · 시세 바로 공개',
    startEnergy: 3,
    startEye: 3,
    scamMult: 0.45,
    snipeChance: 0.04,
    affinityBonus: 10,
    tempGainMult: 1.5,
    tempLossMult: 0.65,
    vehicleCostMult: 0.85,
  },
  normal: {
    id: 'normal',
    label: '🔥 보통',
    sub: '체력 2 · 정석 밸런스',
    startEnergy: 2,
    startEye: 1,
    scamMult: 1.0,
    snipeChance: 0.1,
    affinityBonus: 0,
    tempGainMult: 1.0,
    tempLossMult: 1.0,
    vehicleCostMult: 1.0,
  },
  hell: {
    id: 'hell',
    label: '💀 헬',
    sub: '체력 2 · 사기·빌런 폭증',
    startEnergy: 2,
    startEye: 1,
    scamMult: 1.65,
    snipeChance: 0.22,
    affinityBonus: -10,
    tempGainMult: 0.75,
    tempLossMult: 1.5,
    vehicleCostMult: 1.4,
  },
};

const DURATION_OPTIONS = [
  { id: '1m', label: '1개월', turns: 30, desc: '30턴 · 가볍게 한 판' },
  { id: '3m', label: '3개월', turns: 90, desc: '90턴 · 한 계절 풀코스' },
  { id: '6m', label: '6개월', turns: 180, desc: '180턴 · 본격 자산 불리기' },
  { id: '12m', label: '12개월', turns: 360, desc: '360턴 · 1년 대장정' },
];

const SEASONS = [
  { id: 'spring', name: '봄', icon: '🌸', hotCat: 'tech', bonus: 1.18, desc: '신학기 특수! 디지털·IT 기기 수요 증가 (+18%)' },
  { id: 'summer', name: '여름', icon: '☀️', hotCat: 'hobby', bonus: 1.2, desc: '휴가·캠핑 시즌! 취미·레저 용품 시세 상승 (+20%)' },
  { id: 'autumn', name: '가을', icon: '🍁', hotCat: 'fashion', bonus: 1.2, desc: '패션의 계절! 의류·명품 거래 활발 (+20%)' },
  { id: 'winter', name: '겨울', icon: '❄️', hotCat: 'life', bonus: 1.18, desc: '연말·방한 시즌! 생활·기프티콘 수요 급증 (+18%)' },
];

const PHASES = [
  { id: 1, name: '1단계 · 맨손 물물교환기', min: 0, desc: '발품과 물물교환으로 종잣돈을 모으는 시기' },
  { id: 2, name: '2단계 · 동네 전문 리셀러', min: 100000, desc: '시세 파악·부품 조합·수리로 수익을 불리는 시기' },
  { id: 3, name: '3단계 · 감정사 & 큰손 컬렉터', min: 5000000, desc: '고액 매물 정보전과 사기 방어가 핵심인 시기' },
  { id: 4, name: '4단계 · VVIP 전설의 동근러', min: 100000000, desc: '억 단위 거래로 시장을 움직이는 전설의 무대' },
];

const NEIGHBORHOODS = [
  {
    id: 'sillim',
    name: '관악구 신림동',
    desc: '자취생·대학생 밀집 지역. 소액 급매, 부품 단품, 무료나눔이 자주 올라온다.',
    unlockNetWorth: 0,
    minTier: 1,
    maxTier: 2,
    richBonus: 1.0,
    badge: '🌱',
  },
  {
    id: 'mapo',
    name: '마포구 망원동',
    desc: '감성 소품·캠핑·중급 IT 기기가 활발한 힙한 동네.',
    unlockNetWorth: 80000,
    minTier: 1,
    maxTier: 3,
    richBonus: 1.08,
    badge: '☕',
  },
  {
    id: 'seongsu',
    name: '성동구 성수동',
    desc: '한정판 스니커즈·명품·크리에이터 장비가 쏟아지는 트렌드의 중심.',
    unlockNetWorth: 800000,
    minTier: 2,
    maxTier: 4,
    richBonus: 1.15,
    badge: '👟',
  },
  {
    id: 'gangnam',
    name: '강남구 역삼동',
    desc: '하이엔드 IT·명품 시계·중고차가 쿨거래되는 큰손들의 무대.',
    unlockNetWorth: 8000000,
    minTier: 3,
    maxTier: 5,
    richBonus: 1.24,
    badge: '🏙️',
  },
  {
    id: 'hannam',
    name: '용산구 한남동',
    desc: '슈퍼카·원화 아트·꼬마빌딩 지분까지 거래되는 전설의 VVIP 동네.',
    unlockNetWorth: 80000000,
    minTier: 4,
    maxTier: 6,
    richBonus: 1.38,
    badge: '👑',
  },
];

const CATEGORIES = {
  life: { name: '생활/잡화', icon: '📦' },
  food: { name: '기프티콘/식품', icon: '☕' },
  tech: { name: '디지털/가전', icon: '📱' },
  fashion: { name: '패션/명품', icon: '👟' },
  hobby: { name: '취미/컬렉터', icon: '🎮' },
  vehicle: { name: '차량/부동산', icon: '🚗' },
};

// 티어별 아이템 (95종+ 현실 공감·웃긴 중고 매물 + 부품 조합 재료)
const ITEMS_DB = [
  // Tier 1 (100원 ~ 1만원)
  { id: 'clip', name: '빨간 클립', emoji: '📎', tier: 1, cat: 'life', baseValue: 100, desc: '전설의 시작. 누군가에게는 꼭 필요한 사무용품.' },
  { id: 'candy', name: '편의점 츄파춥스', emoji: '🍭', tier: 1, cat: 'food', baseValue: 500, desc: '당 떨어질 때 딱 좋은 딸기맛 사탕.' },
  { id: 'ramen_pack', name: '2+1 컵라면 3개 묶음', emoji: '🍜', tier: 1, cat: 'food', baseValue: 2800, desc: '다이어트 결심해서 급처합니다.' },
  { id: 'cable', name: 'C타입 고속 충전 케이블', emoji: '🔌', tier: 1, cat: 'tech', baseValue: 2500, desc: '자취방에서 늘 사라지는 필수템.' },
  { id: 'hanger_set', name: '다이소 논슬립 옷걸이 15개', emoji: '🧥', tier: 1, cat: 'life', baseValue: 3200, desc: '이사 정리 중! 깨진 거 하나도 없음.' },
  { id: 'umbrella', name: '튼튼한 장우산', emoji: '☂️', tier: 1, cat: 'life', baseValue: 4500, desc: '비 오는 날 가치가 치솟는다.' },
  { id: 'coffee', name: '스벅 아아 기프티콘', emoji: '🧋', tier: 1, cat: 'food', baseValue: 4500, desc: '대한민국 중고장터 기축통화.' },
  { id: 'gym_pass', name: '헬스장 1일 체험권', emoji: '🏋️', tier: 1, cat: 'hobby', baseValue: 5000, desc: 'PT 등록할 뻔해서 도망치며 받아옴.' },
  { id: 'toothpaste_set', name: '명절 치약·비누 선물세트', emoji: '🧼', tier: 1, cat: 'life', baseValue: 5500, desc: '회사에서 받았는데 집에 3박스째라 팜.' },
  { id: 'mini_fan', name: '손풍기 미니 선풍기', emoji: '🌀', tier: 1, cat: 'tech', baseValue: 6000, desc: '바람 3단계 조절 가능. 여름에 떡상.' },
  { id: 'picnic_mat', name: '한강 감성 체크 돗자리', emoji: '🧺', tier: 1, cat: 'hobby', baseValue: 6500, desc: '방수 코팅됨. 한강 치맥 1회 사용.' },
  { id: 'puzzle_1000', name: '1000피스 직소퍼즐 (1조각 미확인)', emoji: '🧩', tier: 1, cat: 'hobby', baseValue: 7000, desc: '다 맞췄는데 아마 조각 다 있을 거예요.' },
  { id: 'cat_churu', name: '고양이 츄르 20개입 미개봉', emoji: '🐱', tier: 1, cat: 'life', baseValue: 7500, desc: '우리 집 냥이가 참치맛을 거부해서 팜.' },
  { id: 'tumbler', name: '미개봉 스텐 텀블러', emoji: '🥤', tier: 1, cat: 'life', baseValue: 8000, desc: '행사 기념품으로 받은 깔끔한 새 상품.' },
  { id: 'powerbank', name: '보조배터리 10000mAh', emoji: '🔋', tier: 1, cat: 'tech', baseValue: 8500, desc: '고속충전 지원. 여행 때 한 번 씀.' },
  { id: 'baseball_bat', name: '프로야구 응원봉 세트', emoji: '⚾', tier: 1, cat: 'hobby', baseValue: 9000, desc: '직관 패배 요정이라 눈물의 처분.' },
  { id: 'book', name: '베스트셀러 경제서적', emoji: '📘', tier: 1, cat: 'hobby', baseValue: 9500, desc: '1장만 읽고 덮은 새 책 컨디션.' },
  { id: 'manga_set', name: '인기 만화책 1~3권 세트', emoji: '📚', tier: 1, cat: 'hobby', baseValue: 9800, desc: '비닐 뜯고 한 번 정독. 상태 S급.' },

  // Tier 2 (1만원 ~ 10만원) — 부품 조합 재료 포함
  { id: 'waffle_maker', name: '2번 쓰고 창고행 와플메이커', emoji: '🧇', tier: 2, cat: 'life', baseValue: 18000, desc: '크로플 해먹으려다 귀찮아서 봉인됨.' },
  { id: 'chicken', name: '황금올리브 치킨 쿠폰', emoji: '🍗', tier: 2, cat: 'food', baseValue: 22000, desc: '금요일 밤에 올리면 1분 컷 나는 인기 매물.' },
  { id: 'vertical_mouse', name: '손목보호 버티컬 마우스', emoji: '🖱️', tier: 2, cat: 'tech', baseValue: 26000, desc: '개발자 손목 구원템. 적응 못해서 팜.' },
  { id: 'splendor', name: '보드게임 스플렌더 풀셋', emoji: '💎', tier: 2, cat: 'hobby', baseValue: 29000, desc: '보석 칩 손맛 좋음. 카드 슬리브 씌워둠.' },
  { id: 'stanley', name: '스탠리 퀜처 한정판 컬러', emoji: '🧋', tier: 2, cat: 'life', baseValue: 35000, desc: '얼음 24시간 안 녹음. 박스 그대로.' },
  { id: 'airpod_l', name: '에어팟 프로 왼쪽 유닛', emoji: '🎧', tier: 2, cat: 'tech', baseValue: 38000, desc: '오른쪽을 잃어버린 주인이 내놓은 단품.', isPart: true },
  { id: 'airpod_r', name: '에어팟 프로 오른쪽 유닛', emoji: '🎧', tier: 2, cat: 'tech', baseValue: 38000, desc: '왼쪽을 잃어버린 주인이 내놓은 단품.', isPart: true },
  { id: 'airpod_case', name: '에어팟 프로 충전 케이스', emoji: '🔋', tier: 2, cat: 'tech', baseValue: 32000, desc: '유닛 둘 다 잃어버리고 케이스만 남음.', isPart: true },
  { id: 'idol_stick', name: '아이돌 공식 응원봉 Ver.3', emoji: '🪄', tier: 2, cat: 'hobby', baseValue: 42000, desc: '콘서트 1회 사용. 발광력 최상.' },
  { id: 'airfryer', name: '대용량 5L 에어프라이어', emoji: '🍟', tier: 2, cat: 'life', baseValue: 44000, desc: '종이호일만 써서 기름때 전혀 없음.' },
  { id: 'outback_gc', name: '아웃백 5만원 디지털 상품권', emoji: '🥩', tier: 2, cat: 'food', baseValue: 46000, desc: '기념일에 쓰려다 유효기간 넉넉해서 팜.' },
  { id: 'camping_chair', name: '감성 경량 캠핑의자', emoji: '🪑', tier: 2, cat: 'hobby', baseValue: 48000, desc: '한강 피크닉 1회 사용. 상태 최상.', isPart: true },
  { id: 'indoor_bike', name: '실내자전거 (실제 용도: 빨래건조대)', emoji: '🚲', tier: 2, cat: 'hobby', baseValue: 52000, desc: '옷만 걸어둬서 페달은 거의 새것입니다.' },
  { id: 'keyboard', name: '기계식 적축 커스텀 키보드', emoji: '⌨️', tier: 2, cat: 'tech', baseValue: 55000, desc: '도각도각 타건감 좋음. 사무실 눈치 보여서 팜.' },
  { id: 'camping_table', name: '우드 롤 캠핑테이블', emoji: '🪵', tier: 2, cat: 'hobby', baseValue: 58000, desc: '캠핑의자와 세트로 쓰면 감성 폭발.', isPart: true },
  { id: 'screen_roll', name: '이동식 100인치 빔 스크린', emoji: '🎞️', tier: 2, cat: 'tech', baseValue: 45000, desc: '미니 빔프로젝터랑 합치면 방구석 영화관!', isPart: true },
  { id: 'capsule_coffee', name: '네스프레소 캡슐 머신 (캡슐 20개 덤)', emoji: '☕', tier: 2, cat: 'life', baseValue: 64000, desc: '홈카페 로망으로 샀다가 결국 스벅 감.' },
  { id: 'running_shoes', name: '카본 러닝화 270mm (1회 착화)', emoji: '👟', tier: 2, cat: 'fashion', baseValue: 72000, desc: '러닝크루 1번 나가고 무릎 아파서 급처.' },
  { id: 'lego_small', name: '단종 레고 테크닉 미개봉', emoji: '🧱', tier: 2, cat: 'hobby', baseValue: 78000, desc: '박스 각 살아있음. 리셀가 상승 중.' },
  { id: 'beam_mini', name: '자취방 미니 빔프로젝터', emoji: '📽️', tier: 2, cat: 'tech', baseValue: 85000, desc: '넷플릭스 내장. 스크린과 합치면 완벽!', isPart: true },
  { id: 'perfume', name: '니치 향수 50ml (90% 잔량)', emoji: '🧴', tier: 2, cat: 'fashion', baseValue: 88000, desc: '선물 받았는데 취향이 아니라 내놓습니다.' },
  { id: 'guitar_amp', name: '방구석 연습용 기타 앰프', emoji: '🔊', tier: 2, cat: 'hobby', baseValue: 62000, desc: '일렉기타와 합치면 밴드 풀세트 완성!', isPart: true },

  // Tier 3 (10만원 ~ 150만원) — 조합 완성품 포함
  { id: 'airpod_full', name: '에어팟 프로 풀세트', emoji: '🎵', tier: 3, cat: 'tech', baseValue: 185000, desc: '좌·우 유닛과 케이스를 완벽히 맞춘 풀셋!', craftedOnly: true },
  { id: 'camping_full', name: '감성 차박 캠핑 풀셋', emoji: '⛺', tier: 3, cat: 'hobby', baseValue: 175000, desc: '의자+테이블 세트로 시세가 대폭 상승!', craftedOnly: true },
  { id: 'cinema_full', name: '자취방 홈시네마 풀셋', emoji: '🎬', tier: 3, cat: 'tech', baseValue: 220000, desc: '미니 빔+100인치 스크린 조합으로 인기 폭발!', craftedOnly: true },
  { id: 'switch_body', name: '닌텐도 스위치 OLED 본체', emoji: '📺', tier: 3, cat: 'hobby', baseValue: 180000, desc: '조이콘 없이 본체만 급처합니다.', isPart: true },
  { id: 'joycon', name: '스위치 정품 조이콘 세트', emoji: '🕹️', tier: 3, cat: 'hobby', baseValue: 58000, desc: '쏠림 없음! 본체와 합치면 완벽.', isPart: true },
  { id: 'switch_full', name: '닌텐도 스위치 OLED 풀박스', emoji: '🎮', tier: 3, cat: 'hobby', baseValue: 350000, desc: '본체+조이콘 완벽 세팅 완료!', craftedOnly: true },
  { id: 'guitar_body', name: '펜더 일렉기타 단품', emoji: '🎸', tier: 3, cat: 'hobby', baseValue: 240000, desc: '밴드 로망 접고 내놓습니다. 앰프와 합치면 대박!', isPart: true },
  { id: 'band_full', name: '펜더 일렉기타 + 앰프 풀셋', emoji: '🤘', tier: 3, cat: 'hobby', baseValue: 440000, desc: '기타+앰프 완벽 세팅! 바로 합주 가능!', craftedOnly: true },
  { id: 'dunk', name: '한정판 범고래 스니커즈', emoji: '👟', tier: 3, cat: 'fashion', baseValue: 220000, desc: '270mm 황금 사이즈. 크림 태그 그대로.' },
  { id: 'gundam_pg', name: '한정판 건담 PG 미조립', emoji: '🤖', tier: 3, cat: 'hobby', baseValue: 260000, desc: '조립할 시간이 없어서 눈물의 방출.' },
  { id: 'sony_xm5', name: '소니 WH-1000XM5 헤드폰', emoji: '🎧', tier: 3, cat: 'tech', baseValue: 295000, desc: '노이즈캔슬링 끝판왕. 케이스 포함.' },
  { id: 'turntable', name: '빈티지 LP 턴테이블', emoji: '📀', tier: 3, cat: 'hobby', baseValue: 340000, desc: '감성 카페 사장님들이 탐내는 모델.' },
  { id: 'gopro', name: '고프로 히어로 13 풀셋', emoji: '📹', tier: 3, cat: 'tech', baseValue: 390000, desc: '여행 브이로그 찍으려다 1번 쓰고 팜.' },
  { id: 'airwrap', name: '다이슨 에어랩 풀세트', emoji: '💨', tier: 3, cat: 'tech', baseValue: 430000, desc: '선물용으로도 좋은 S급 컨디션.' },
  { id: 'odyssey_mon', name: '삼성 오디세이 32인치 게이밍 모니터', emoji: '🖥️', tier: 3, cat: 'tech', baseValue: 460000, desc: '불량화소 0개. 박스 있어서 직거래 편함.' },
  { id: 'lv_wallet', name: '루이비통 모노그램 반지갑', emoji: '👛', tier: 3, cat: 'fashion', baseValue: 510000, desc: '백화점 영수증 포함. 모서리 까짐 없음.' },
  { id: 'ipad', name: '아이패드 미니 6세대', emoji: '📱', tier: 3, cat: 'tech', baseValue: 520000, desc: '유튜브 머신으로만 써서 배터리 효율 98%.' },
  { id: 'ps5', name: '플레이스테이션 5 슬림', emoji: '🎮', tier: 3, cat: 'hobby', baseValue: 590000, desc: '와이프 허락 못 받아서 눈물의 급처.' },
  { id: 'stanbyme', name: 'LG 스탠바이미 (이사 급처)', emoji: '📺', tier: 3, cat: 'tech', baseValue: 680000, desc: '침대 옆 넷플릭스 필수템. 기스 없음.' },
  { id: 'camera', name: '레트로 필름 카메라 명기', emoji: '📷', tier: 3, cat: 'hobby', baseValue: 760000, desc: '인스타 감성 폭발. 요즘 시세 미쳤음.' },
  { id: 'apple_ultra', name: '애플워치 울트라 2 티타늄', emoji: '⌚', tier: 3, cat: 'tech', baseValue: 820000, desc: '배터리 성능 100%. 스트랩 3종 덤.' },
  { id: 'roborock', name: '로보락 최신형 로봇청소기', emoji: '🤖', tier: 3, cat: 'life', baseValue: 940000, desc: '물걸레 자동세척! 자취방 삶의 질 수직 상승.' },
  { id: 'rimowa', name: '리모와 알루미늄 기내용 캐리어', emoji: '🧳', tier: 3, cat: 'fashion', baseValue: 1080000, desc: '살짝 찍힌 게 오히려 감성인 여행 끝판왕.' },
  { id: 'macbook_air', name: '맥북 에어 M3 16GB', emoji: '💻', tier: 3, cat: 'tech', baseValue: 1180000, desc: '카페 입장권. 배터리 사이클 15회 미만.' },
  { id: 'herman_miller', name: '허먼밀러 에어론 체어 (개발자 급처)', emoji: '🪑', tier: 3, cat: 'life', baseValue: 1350000, desc: '허리 디스크 구원템. 해외 이주로 급처!' },

  // Tier 4 (150만원 ~ 2,500만원)
  { id: 'bearbrick', name: '한정판 베어브릭 1000%', emoji: '🧸', tier: 4, cat: 'hobby', baseValue: 2100000, desc: '성수동 편집샵 인테리어 끝판왕.' },
  { id: 'gpu', name: 'RTX 5090 미개봉 그래픽카드', emoji: '🖥️', tier: 4, cat: 'tech', baseValue: 3500000, desc: '품귀 현상 끝판왕. AI 개발자와 게이머가 줄 섬.' },
  { id: 'macbook_pro', name: '맥북 프로 M4 Max 풀옵션', emoji: '💻', tier: 4, cat: 'tech', baseValue: 4400000, desc: '영상 편집·AI 로컬 구동의 끝판왕.' },
  { id: 'pokemon_card', name: 'PSA 10 초판 리자몽 카드', emoji: '🃏', tier: 4, cat: 'hobby', baseValue: 4900000, desc: '컬렉터들이 눈 뒤집히는 전설의 등급 카드.' },
  { id: 'gold_bar', name: '순금 골드바 10돈 (보증서 포함)', emoji: '🥇', tier: 4, cat: 'life', baseValue: 5400000, desc: '안전 자산 끝판왕. 금값 상승 중!' },
  { id: 'macallan25', name: '희귀 위스키 맥캘란 25년', emoji: '🥃', tier: 4, cat: 'food', baseValue: 5800000, desc: '우드 케이스 완벽 보관. 미개봉.' },
  { id: 'watch_omega', name: '오메가 문워치 풀셋', emoji: '⌚', tier: 4, cat: 'fashion', baseValue: 6600000, desc: '백화점 스탬핑 보증서 포함.' },
  { id: 'leica_q3', name: '라이카 Q3 풀박스', emoji: '📷', tier: 4, cat: 'hobby', baseValue: 8400000, desc: '빨간 딱지 감성. 셔터 카운트 300컷 미만.' },
  { id: 'bag_chanel', name: '샤넬 클래식 미디움', emoji: '👜', tier: 4, cat: 'fashion', baseValue: 9400000, desc: '매년 가격이 오르는 샤테크의 정석.' },
  { id: 'pinarello', name: '카본 로드바이크 피나렐로 도그마', emoji: '🚴', tier: 4, cat: 'hobby', baseValue: 12500000, desc: '한강 라이더들의 드림바이크. 무사고.' },
  { id: 'harley', name: '할리데이비슨 스포스터 S 중고', emoji: '🏍️', tier: 4, cat: 'vehicle', baseValue: 16800000, desc: '주말 투어용으로만 탄 병적 관리 차량.' },
  { id: 'avante', name: '무사고 아반떼 N 중고', emoji: '🚗', tier: 4, cat: 'vehicle', baseValue: 18500000, desc: '전 차주 병적 관리. 직거래 시 시승 가능.' },
  { id: 'grandeur', name: '그랜저 하이브리드 캘리그래피', emoji: '🚙', tier: 4, cat: 'vehicle', baseValue: 24000000, desc: '연비·승차감 완벽. 1인 신조 무사고.' },
  { id: 'rolex_body', name: '롤렉스 데이토나 단품(무보증)', emoji: '⏱️', tier: 4, cat: 'fashion', baseValue: 26000000, desc: '정품은 맞는데 박스·보증서를 이사 때 분실.', isPart: true },
  { id: 'rolex_box', name: '롤렉스 정품 박스·보증서 세트', emoji: '🎁', tier: 4, cat: 'fashion', baseValue: 2200000, desc: '단품 시계와 합치면 풀셋 가치로 떡상!', isPart: true },

  // Tier 5 (2,500만원 ~ 2억원)
  { id: 'birkin30', name: '에르메스 버킨 30 블랙 금장', emoji: '👜', tier: 5, cat: 'fashion', baseValue: 36000000, desc: 'VIP만 배정받는 전설의 가방. 풀박스.' },
  { id: 'rolex_full', name: '롤렉스 데이토나 성골 풀셋', emoji: '👑', tier: 5, cat: 'fashion', baseValue: 44000000, desc: '오픈런으로도 못 구하는 완벽 풀셋!', craftedOnly: true },
  { id: 'wine_set', name: '로마네 꽁띠 빈티지 세트', emoji: '🍷', tier: 5, cat: 'food', baseValue: 54000000, desc: '와인셀러 완벽 보관. 경매장급 희귀품.' },
  { id: 'hifi_audio', name: '청담동 하이엔드 오디오 풀셋', emoji: '🎵', tier: 5, cat: 'tech', baseValue: 68000000, desc: '귀가 호강하는 억대 사운드 시스템.' },
  { id: 'art_piece', name: '유명 현대미술가 원화 작품', emoji: '🖼️', tier: 5, cat: 'hobby', baseValue: 96000000, desc: '갤러리 진품 보증서 포함. 가치 급등 중.' },
  { id: 'cybertruck', name: '테슬라 사이버트럭 직수입', emoji: '🛻', tier: 5, cat: 'vehicle', baseValue: 125000000, desc: '강남 도로 시선 강탈 100%. 인증 완료.' },
  { id: 'porsche', name: '포르쉐 911 카레라 중고', emoji: '🏎️', tier: 5, cat: 'vehicle', baseValue: 138000000, desc: '드림카. 쿨거래 시 고급 썬팅 서비스.' },
  { id: 'patek', name: '파텍필립 노틸러스 청판', emoji: '💎', tier: 5, cat: 'fashion', baseValue: 165000000, desc: '시계계의 절대 반지. 부르는 게 값.' },
  { id: 'gwagon', name: '벤츠 AMG G63 (G바겐)', emoji: '🚙', tier: 5, cat: 'vehicle', baseValue: 195000000, desc: '무광 블랙 에디션. 실주행 5천km.' },

  // Tier 6 (2억원 ~ 100억원+)
  { id: 'huracan', name: '람보르기니 우라칸 에보', emoji: '🏎️', tier: 6, cat: 'vehicle', baseValue: 310000000, desc: '배기음으로 동네를 울리는 슈퍼카.' },
  { id: 'studio_apt', name: '성수동 수익형 오피스텔', emoji: '🏢', tier: 6, cat: 'vehicle', baseValue: 380000000, desc: '공실률 0%. 매달 월세가 꼬박꼬박 들어온다.' },
  { id: 'ferrari', name: '페라리 로마 스파이더', emoji: '🔥', tier: 6, cat: 'vehicle', baseValue: 470000000, desc: '동근마켓에 올라온 전설의 매물. 실화냐.' },
  { id: 'yacht', name: '한강 프리미엄 요트 (정박권 포함)', emoji: '🛥️', tier: 6, cat: 'vehicle', baseValue: 680000000, desc: '주말 한강 선상 파티 가능. 선장님 연결해 드림.' },
  { id: 'jeju_villa', name: '제주도 오션뷰 독채 풀빌라', emoji: '🏖️', tier: 6, cat: 'vehicle', baseValue: 1150000000, desc: '성수기 예약 1년 치 마감된 수익형 풀빌라.' },
  { id: 'small_building', name: '마포구 연남동 꼬마빌딩', emoji: '🏬', tier: 6, cat: 'vehicle', baseValue: 1850000000, desc: '1층 유명 카페 입점. 진정한 건물주의 시작.' },
  { id: 'seongsu_popup', name: '성수동 팝업스토어 단독 건물', emoji: '🏛️', tier: 6, cat: 'vehicle', baseValue: 4500000000, desc: '대기업 브랜드들이 줄 서서 대관하는 핫플.' },
  { id: 'gangnam_building', name: '강남역 초역세권 빌딩', emoji: '🏙️', tier: 6, cat: 'vehicle', baseValue: 10000000000, desc: '대한민국 중고거래의 최종 종착지. 100억 클럽!' },
];

// 세트 조합 레시피 (중고장터 고증!)
const CRAFT_RECIPES = [
  {
    id: 'recipe_airpod',
    name: '에어팟 프로 풀세트 조립',
    requires: ['airpod_l', 'airpod_r', 'airpod_case'],
    resultId: 'airpod_full',
    desc: '왼쪽·오른쪽 유닛과 충전 케이스를 페어링해 풀세트로 완성!',
  },
  {
    id: 'recipe_camping',
    name: '감성 캠핑 풀셋 묶음',
    requires: ['camping_chair', 'camping_table'],
    resultId: 'camping_full',
    desc: '의자와 테이블을 감성 세트로 묶어 판매가 대폭 상승!',
  },
  {
    id: 'recipe_cinema',
    name: '자취방 홈시네마 풀셋 조합',
    requires: ['beam_mini', 'screen_roll'],
    resultId: 'cinema_full',
    desc: '미니 빔프로젝터와 100인치 스크린을 세트로 묶어 가치 급상승!',
  },
  {
    id: 'recipe_switch',
    name: '닌텐도 스위치 풀박스 구성',
    requires: ['switch_body', 'joycon'],
    resultId: 'switch_full',
    desc: '본체와 조이콘을 결합해 S급 풀박스로 업그레이드!',
  },
  {
    id: 'recipe_band',
    name: '펜더 일렉기타 + 앰프 풀셋',
    requires: ['guitar_body', 'guitar_amp'],
    resultId: 'band_full',
    desc: '일렉기타와 앰프를 묶어 입문자 최고 인기 세트로 완성!',
  },
  {
    id: 'recipe_rolex',
    name: '롤렉스 데이토나 풀셋 완성',
    requires: ['rolex_body', 'rolex_box'],
    resultId: 'rolex_full',
    desc: '단품 시계에 박스·보증서를 갖춰 성골 풀셋 가치로 점프!',
  },
];

// 동네 단골 인맥 (조건 달성 시 자동 해금 → 패시브 보너스)
const CONTACTS_DB = [
  {
    id: 'repair_kim',
    name: '김사장 전파사',
    emoji: '🔧',
    unlockDesc: '총 거래 5회 이상',
    check: (st) => st.tradesCount >= 5,
    perk: '물건 광택/수리 시 가치 상승폭 +12% 추가',
  },
  {
    id: 'barter_pd',
    name: '물물교환 유튜버 PD',
    emoji: '🎥',
    unlockDesc: '물물교환 3회 이상 성공',
    check: (st) => st.bartersCount >= 3,
    perk: '물물교환 제안 성사 확률 +10% 증가',
  },
  {
    id: 'appraiser_lee',
    name: '압구정 명품 감정사',
    emoji: '💎',
    unlockDesc: '총 자산 100만원 돌파',
    check: (st, nw) => nw >= 1000000,
    perk: '미확인 매물 감정 시 진품 확률 증가 & 사기 간파력 +1',
  },
  {
    id: 'vvip_broker',
    name: '한남동 큰손 브로커',
    emoji: '🤵',
    unlockDesc: '매너온도 50.0°C 이상 & 총 자산 1,000만원 돌파',
    check: (st, nw) => st.temp >= 50 && nw >= 10000000,
    perk: '모든 판매 시세 보너스 +10% & 고티어 급매 확률 증가',
  },
];

// 판매자 / 구매자 성격 (현실 동근 말투)
const PERSONAS = [
  {
    id: 'cool',
    name: '쿨거래 아저씨',
    avatar: '😎',
    tempRange: [42, 68],
    negoTolerance: 0.14,
    barterOpenness: 0.58,
    noshowRate: 0.03,
    greeting: '네 아직 있습니다. 바로 거래 가능하신가요?',
    acceptMsg: '네 좋아요. 그렇게 하시죠.',
    rejectMsg: '그 가격은 좀 어렵습니다.',
    angryMsg: '장난하시나요? 차단합니다.',
  },
  {
    id: 'urgent',
    name: '이사 급처 대학생',
    avatar: '🎒',
    tempRange: [36.5, 45],
    negoTolerance: 0.24,
    barterOpenness: 0.74,
    noshowRate: 0.08,
    greeting: '네 있어요! 오늘 방 빼야 해서 빨리 오시면 좋아요 ㅠ',
    acceptMsg: '오 좋아요!! 지금 바로 나오실 수 있나요?',
    rejectMsg: '헉 그건 좀 너무 낮아요 ㅠㅠ 조금만 더 안 될까요?',
    angryMsg: '아 너무하시네요... 다른 분께 팔게요.',
  },
  {
    id: 'collector',
    name: '깐깐한 컬렉터',
    avatar: '🧐',
    tempRange: [45, 78],
    negoTolerance: 0.06,
    barterOpenness: 0.85,
    noshowRate: 0.02,
    greeting: '네 판매중입니다. 글 내용 다 읽어보신 거 맞죠?',
    acceptMsg: '알겠습니다. 잘 쓰실 분 같으니 넘길게요.',
    rejectMsg: '시세 보고 올린 거라 네고는 어렵습니다.',
    angryMsg: '예의 좀 지키세요. 거래 안 합니다.',
  },
  {
    id: 'friendly',
    name: '다정한 동네 이웃',
    avatar: '😊',
    tempRange: [48, 85],
    negoTolerance: 0.18,
    barterOpenness: 0.8,
    noshowRate: 0.02,
    greeting: '안녕하세요~ 네 아직 있어요! 편하게 물어보세요^^',
    acceptMsg: '네 좋아요~ 이웃끼리 좋게 거래해요^^',
    rejectMsg: '아이고 그건 좀 아쉽네요~ 살짝만 더 맞춰주실 수 있을까요?',
    angryMsg: '어머, 말씀이 좀 지나치시네요. 죄송하지만 패스할게요.',
  },
  {
    id: 'stingy',
    name: '짠돌이 업자',
    avatar: '🦊',
    tempRange: [31.2, 36.4],
    negoTolerance: 0.05,
    barterOpenness: 0.35,
    noshowRate: 0.14,
    greeting: '네 있음. 에눌 불가요.',
    acceptMsg: '알겠음. 입금하세요.',
    rejectMsg: '안 됩니다. 살 거 아니면 말아요.',
    angryMsg: '시간 낭비했네 ㅅㄱ',
  },
];

// 매물 특성 (사기/하자 단서 포함)
const LISTING_TRAITS = [
  {
    id: 'normal',
    label: '상태 양호',
    clue: '실사용 몇 번 안 했어요. 사진 그대로입니다.',
    realValueMult: 1.0,
    askMult: 0.95,
    scamType: null,
    needsAppraisal: false,
  },
  {
    id: 'urgent_gem',
    label: '급처 매물',
    clue: '전 애인이 두고 간 거라 보기 싫어서 싸게 던집니다. 오늘만 이 가격.',
    realValueMult: 1.15,
    askMult: 0.72,
    scamType: null,
    needsAppraisal: false,
  },
  {
    id: 'mint',
    label: '미개봉 S급',
    clue: '선물 받고 뜯지도 않았어요. 동근 처음이라 시세를 잘 몰라서 대충 올려요.',
    realValueMult: 1.24,
    askMult: 0.82,
    scamType: null,
    needsAppraisal: false,
  },
  {
    id: 'dirty',
    label: '생활감 있음',
    clue: '먼지가 좀 쌓여 있는데 닦아서 쓰면 멀쩡해요! 귀찮아서 싸게 팜.',
    realValueMult: 1.05,
    askMult: 0.68,
    scamType: null,
    needsAppraisal: false,
    canPolish: true,
  },
  {
    id: 'mystery_vintage',
    label: '진품 추정?',
    clue: '창고에서 나온 건데 비싼 건지 잘 모르겠네요. 직접 감정해 보셔야 함.',
    realValueMult: 1.85,
    askMult: 0.85,
    scamType: null,
    needsAppraisal: true,
  },
  {
    id: 'scam_brick',
    label: '초특가 급매!!',
    clue: '지방 출장 중이라 선입금 택배만 가능해요!! 지금 바로 입금하면 쿨거래!!',
    realValueMult: 0.08,
    askMult: 0.48,
    scamType: 'brick', // 택배 시 벽돌/먹튀! 직거래/안전결제 시 회피 가능!
    needsAppraisal: false,
  },
  {
    id: 'scam_defect',
    label: '최저가 처분',
    clue: '외관은 깨끗해요! (※단순 변심 환불 불가, 작동 테스트 안 해봄)',
    realValueMult: 0.25,
    askMult: 0.58,
    scamType: 'defect', // 침수/하자 숨김!
    needsAppraisal: false,
  },
  {
    id: 'overpriced',
    label: '프리미엄가',
    clue: '제가 아끼던 거라 정가보다 좀 더 받아요. 네고 절대 불가.',
    realValueMult: 0.95,
    askMult: 1.26,
    scamType: null,
    needsAppraisal: false,
  },
];

// 시장 트렌드 (광기 떡상 & 대폭락 포함!)
const MARKET_TRENDS = [
  { id: 'normal', title: '평온한 동네 장터', desc: '계절 시세에 맞춰 잔잔하게 거래되고 있습니다.', cat: null, mult: 1.0, badge: '🌤️' },
  { id: 'tech_moon', title: '🚀 IT 신제품 품절 대란! (+95%)', desc: '디지털/가전 품목이 미친 듯이 떡상했습니다! 지금 팔면 대박!', cat: 'tech', mult: 1.95, badge: '🚀' },
  { id: 'fashion_moon', title: '🔥 셀럽 착용샷 바이럴! (+110%)', desc: '패션/명품 시세가 2배 넘게 폭등했습니다!', cat: 'fashion', mult: 2.1, badge: '🔥' },
  { id: 'hobby_moon', title: '💎 레트로·취미 광풍! (+120%)', desc: '취미/컬렉터 품목이 부르는 게 값입니다!', cat: 'hobby', mult: 2.2, badge: '💎' },
  { id: 'payday_fever', title: '💸 보너스 시즌 특수! (+45%)', desc: '동네 주민들 지갑이 활짝 열려 전체 시세가 45% 상승!', cat: 'ALL', mult: 1.45, badge: '💸' },
  { id: 'crash_dump', title: '📉 패닉셀 대폭락! (-45%)', desc: '급매가 헐값에 쏟아집니다! 지금 싹 쓸어 담아두면 내일 반등 대박!', cat: 'ALL', mult: 0.55, badge: '📉' },
  { id: 'rainy_surge', title: '⛈️ 기록적 폭우! (+70%)', desc: '생활/잡화 수요가 70% 폭등했습니다!', cat: 'life', mult: 1.7, badge: '⛈️' },
];

// 풍부한 동근 돌발 이벤트
const RANDOM_EVENTS = [
  {
    id: 'free_share',
    title: '🎁 선착순 무료나눔 알림!',
    desc: '방금 1분 전, 바로 옆 단지에서 "이사 가면서 안 쓰는 물건 무료나눔합니다~" 글이 올라왔다!',
    choices: [
      { label: '전력질주로 달려간다 (체력 -1)', effect: 'free_item' },
      { label: '정중하게 채팅으로 예약만 건다', effect: 'free_chat' },
      { label: '체력을 아낀다', effect: 'skip' },
    ],
  },
  {
    id: 'youtuber',
    title: '🎥 물물교환 유튜버 등장!',
    desc: '길에서 카메라를 든 유튜버가 말을 걸었다. "혹시 지금 갖고 계신 물건이랑 제 미스터리 박스랑 바꿔보실래요?"',
    requiresItem: true,
    choices: [
      { label: '콘텐츠 각이다! 내 물건과 교환한다', effect: 'youtuber_swap' },
      { label: '구독자라고 인사하고 협상 팁만 듣는다 (협상 +1)', effect: 'youtuber_tip' },
      { label: '부담스러워서 지나간다', effect: 'skip' },
    ],
  },
  {
    id: 'acquaintance',
    title: '😳 직거래 장소에서 마주친 아는 사람',
    desc: '지하철역 출구에서 "혹시 동근이세요?"라고 물었는데, 고개를 들어보니 전 직장 팀장님이다...',
    choices: [
      { label: '쿨하게 웃으며 인사하고 안부 나눈다 (매너 +1.2°C, 협상 +1)', effect: 'acq_cool' },
      { label: '모르는 척 물건만 건네고 빛의 속도로 도망 (체력 -1)', effect: 'acq_run' },
    ],
  },
  {
    id: 'wife_secret',
    title: '🤫 "와이프 몰래 팝니다" 비밀 채팅',
    desc: '한 이웃이 조심스럽게 채팅을 보냈다. "집에 몰래 숨겨둔 물건인데 아내 퇴근 전 10분 안에 가져가시면 반값에 드릴게요!"',
    choices: [
      { label: '현장 급습해서 시세보다 싸게 물건을 받는다 (체력 -1)', effect: 'secret_deal' },
      { label: '수상해서 정중히 거절한다 (안목 +1)', effect: 'secret_skip' },
    ],
  },
  {
    id: 'noshow',
    title: '😤 노쇼 빌런 출몰!',
    desc: '직거래 약속 장소인 편의점 앞에서 30분째 기다렸는데 상대가 읽씹하고 잠수를 탔다...',
    choices: [
      { label: '차분하게 신고하고 돌아간다 (매너 +0.8°C)', effect: 'noshow_report' },
      { label: '기다린 김에 주변 시세를 분석한다 (안목 +1, 체력 -1)', effect: 'noshow_scan' },
    ],
  },
  {
    id: 'kind_neighbor',
    title: '🧡 따뜻한 동근 이웃',
    desc: '지난번에 거래했던 이웃이 "덕분에 잘 쓰고 있어요!"라며 감사 인사와 함께 커피 기프티콘을 보내왔다.',
    choices: [
      { label: '감사히 받는다 (기프티콘 획득 + 매너 +1.0°C)', effect: 'gift_coffee' },
      { label: '마음만 감사히 받겠다고 사양한다 (매너 +2.5°C)', effect: 'refuse_kindly' },
    ],
  },
  {
    id: 'flea_market',
    title: '🎪 동네 플리마켓 개장',
    desc: '주말을 맞아 동네 공원에서 대규모 플리마켓이 열렸다. 보물이 숨어있을지도 모른다!',
    choices: [
      { label: '매의 눈으로 보물찾기 (안목 +1, 소소한 수익)', effect: 'flea_search' },
      { label: '상인들과 노하우 교류 (협상 +1, 운 +1)', effect: 'flea_talk' },
    ],
  },
  {
    id: 'scam_alert',
    title: '🚨 동네생활 사기 주의보',
    desc: '동네생활 게시판에 "최근 선입금 택배 벽돌 사기꾼이 활동 중"이라는 제보가 올라왔다.',
    choices: [
      { label: '사기 수법을 꼼꼼히 공부한다 (안목 +2)', effect: 'study_scam' },
      { label: '댓글로 이웃들에게 주의를 환기한다 (매너 +1.5°C)', effect: 'warn_neighbors' },
    ],
  },
  // 🏢 직장 · 🚚 이사 랜덤 인생 이벤트
  {
    id: 'work_gift',
    title: '🏢 회사 창립기념일 선물 지급!',
    desc: '회사에서 창립기념일 선물로 미개봉 가전제품을 나눠줬다. 집엔 이미 있는데... 동근 각이다!',
    requiresJob: '직장인',
    choices: [
      { label: '미개봉 그대로 내 창고에 챙긴다 (무료 아이템 획득!)', effect: 'work_gift_take' },
      { label: '동기에게 시세대로 바로 현금 처분한다', effect: 'work_gift_cash' },
    ],
  },
  {
    id: 'work_overtime',
    title: '💻 갑작스러운 회사 야근 & 인센티브',
    desc: '팀장님이 급한 프로젝트 마감을 부탁했다. 오늘 체력은 빠지지만 특별 수당이 꽤 짭짤하다.',
    requiresJob: '직장인',
    choices: [
      { label: '야근하고 특별 수당 챙기기 (체력 -1, 현금 보너스)', effect: 'work_overtime_yes' },
      { label: '칼퇴하고 동근 직거래에 집중한다 (체력 유지, 협상 +1)', effect: 'work_overtime_no' },
    ],
  },
  {
    id: 'work_quit',
    title: '🔥 퇴사하고 전업 동근러 선언?',
    desc: '요즘 동근 수익이 심상치 않다. 회사를 그만두고 동근에 올인하면 하루에 쓸 수 있는 시간이 훨씬 늘어난다!',
    requiresJob: '직장인',
    choices: [
      { label: '사표 던진다! 전업 동근러 선언 (최대 체력 +1 영구 증가!)', effect: 'go_fulltime' },
      { label: '안정적인 직장인 병행을 유지한다 (안목 +1, 소소한 월급 보너스)', effect: 'keep_job' },
    ],
  },
  {
    id: 'random_move',
    title: '🚚 뜻밖의 이사 기회!',
    desc: '친구가 핫한 동네에 투룸을 구했다며 룸메이트를 제안했다! 이사하면서 안 쓰는 짐도 정리할 수 있다.',
    choices: [
      { label: '콜! 더 큰 동네로 깜짝 이사 간다 (상위 동네 조기 해금 & 이동!)', effect: 'move_upgrade' },
      { label: '지금 동네 단골들이 좋다. 대신 이사 축하 선물만 받는다 (현금 보너스)', effect: 'move_stay' },
    ],
  },
];

// 💘 실제 동근 하단 추천 문구 스타일의 대화 칩 (찐 동근 말투)
const VN_CHAT_STAGES = [
  // Stage 0: 첫 연락 추천 문구
  [
    {
      id: 'cool_fast',
      chip: '오늘 바로 직거래 가능할까요?',
      myText: '안녕하세요! 오늘 바로 직거래 가능할까요?',
      delta: { cool: 26, urgent: 24, collector: 10, friendly: 12, stingy: 16 },
      replies: {
        cool: '네 가능요. 몇 시쯤 괜찮으세요?',
        urgent: '오 오늘 바로 가능해요!! 언제 오실 수 있어요?',
        collector: '네 저녁 7시 이후 가능합니다.',
        friendly: '네 가능해요~ 편한 시간 말씀해 주세요^^',
        stingy: '네 가능. 시간 약속만 지켜주세요.',
      },
    },
    {
      id: 'compliment',
      chip: '아직 판매중인가요? 상태 좋아보이네요',
      myText: '안녕하세요 아직 판매중인가요? 사진 보니 상태 엄청 깨끗하네요',
      delta: { cool: 6, urgent: 12, collector: 26, friendly: 22, stingy: 5 },
      replies: {
        cool: '네 있어요. 실사용 거의 안 했습니다.',
        urgent: '네 있어요! 아껴 쓰던 건데 급하게 내놨어요 ㅠ',
        collector: '네. 풀박스로 애지중지 보관하던 거라 상태 자신 있습니다.',
        friendly: '네 아직 있어요^^ 깨끗하게 썼어요~',
        stingy: '네 있음. 사진 그대로입니다.',
      },
    },
    {
      id: 'inspect_q',
      chip: '사용감이나 하자 있는지 여쭤봐도 될까요',
      myText: '혹시 사용감이나 숨은 하자, 영수증 여부 여쭤봐도 될까요?',
      delta: { cool: 10, urgent: 4, collector: 18, friendly: 8, stingy: -8 },
      isScamCheck: true,
      replies: {
        cool: '하자 없습니다. 만나서 직접 보시고 결정하세요.',
        urgent: '생활 기스도 거의 없어요! 영수증은 버렸는데 작동 잘 돼요.',
        collector: '하자 전혀 없고 영수증·보증서 다 챙겨뒀습니다.',
        friendly: '네 하자 없어요~ 원하시면 사진 더 찍어드릴까요?',
        stingy: '멀쩡합니다. 예민하시면 새 거 사세요.',
      },
    },
    {
      id: 'sympathy',
      chip: '저 학생인데 혹시 조금만...ㅠ',
      myText: '안녕하세요 저 학생인데 꼭 필요해서요 ㅠㅠ 혹시 잘 부탁드려도 될까요',
      delta: { cool: -14, urgent: 18, collector: -16, friendly: 24, stingy: -24 },
      replies: {
        cool: '학생이신 건 알겠는데 가격은 그대로입니다.',
        urgent: '아 저도 자취생이라 맘 알죠 ㅠㅠ 잘 맞춰볼게요',
        collector: '죄송한데 학생 할인은 안 합니다.',
        friendly: '어머 학생이시구나~ 공부 열심히 하세요! 좀 챙겨드릴게요^^',
        stingy: '학생이면 용돈 모아서 사세요.',
      },
    },
  ],
  // Stage 1: 약속 잡기 / 밀당 추천 문구
  [
    {
      id: 'near_now',
      chip: '지금 근처인데 바로 갈 수 있어요',
      myText: '저 마침 집 근처라 지금 바로 나갈 수 있어요!',
      delta: { cool: 22, urgent: 26, collector: 10, friendly: 16, stingy: 12 },
      replies: {
        cool: '오 빠르시네요. 바로 뵙죠.',
        urgent: '대박 지금 바로 오시면 진짜 감사하죠!!',
        collector: '네 그럼 정문 앞에서 뵙겠습니다.',
        friendly: '어머 같은 동네시네요~ 그럼 바로 내려갈게요^^',
        stingy: '빨리 오시면 좋죠. 도착하면 챗 주세요.',
      },
    },
    {
      id: 'hobby_talk',
      chip: '키워드 알림 걸어두고 찾던 거라 꼭 사고 싶어요',
      myText: '키워드 알림 걸어두고 계속 찾던 물건이라 꼭 사고 싶네요!',
      delta: { cool: 10, urgent: 14, collector: 28, friendly: 18, stingy: 4 },
      replies: {
        cool: '필요하신 분이 가져가시면 좋죠.',
        urgent: '오 잘 쓰실 분한테 보내게 돼서 다행이네요!',
        collector: '아 이 모델 찾으셨군요. 상태 보시고 만족하실 겁니다.',
        friendly: '그러셨구나~ 꼭 이웃님께 보내드리고 싶네요^^',
        stingy: '그러시면 빨리 거래하시죠.',
      },
    },
    {
      id: 'coffee_treat',
      chip: '가면서 캔커피 하나 사갈게요!',
      myText: '나오시는 길에 편의점 캔커피라도 하나 사갈게요!',
      delta: { cool: 14, urgent: 20, collector: 12, friendly: 26, stingy: 10 },
      replies: {
        cool: '아 괜찮습니다 마음만 받을게요 ㅎㅎ',
        urgent: '헐 진짜요?? 안 그러셔도 되는데 감사합니다 ㅠㅠ',
        collector: '매너가 좋으시네요. 감사합니다.',
        friendly: '어머 안 사오셔도 되는데~ 너무 감사해요^^',
        stingy: '오 레쓰비 말고 아아로 부탁해요.',
      },
    },
  ],
];

// 💼 동근 알바 (거래 외 현금·인맥·스탯 획득 루트)
const ALBA_JOBS = [
  {
    id: 'dog_walk',
    title: '🐕 우리집 강아지 1시간 산책 알바',
    pay: 15000,
    energy: 1,
    minPhase: 1,
    desc: '귀여운 시바견 산책. 동네 주민과 친해져 매너온도도 오릅니다.',
    bonusTemp: 0.6,
    bonusStat: 'luck',
    jackpotText: '견주님이 너무 만족해서 팁 +10,000원을 더 주셨습니다!',
    jackpotCash: 10000,
  },
  {
    id: 'cafe_sub',
    title: '☕ 동네 카페 주말 대타 3시간',
    pay: 36000,
    energy: 2,
    minPhase: 1,
    desc: '바쁜 주말 카페 대타. 손님 응대로 협상력이 오릅니다.',
    bonusTemp: 0.4,
    bonusStat: 'nego',
    jackpotText: '사장님이 마감 때 남은 원두와 디저트 +15,000원 상당을 챙겨주셨습니다!',
    jackpotCash: 15000,
  },
  {
    id: 'openrun_line',
    title: '👟 성수 팝업스토어 오픈런 줄서기 대행',
    pay: 65000,
    energy: 2,
    minPhase: 1,
    desc: '새벽부터 줄 서주기 알바! 한정판 시세를 엿듣고 안목이 크게 오릅니다.',
    bonusTemp: 0.3,
    bonusStat: 'eye',
    jackpotText: '줄 서다 만난 리셀러가 급매 정보를 흘려 보너스 +40,000원 수익!',
    jackpotCash: 40000,
  },
  {
    id: 'moving_help',
    title: '📦 원룸 용달 이사 짐 나르기 도우미',
    pay: 95000,
    energy: 3,
    minPhase: 2,
    desc: '체력은 많이 들지만 일당이 쏠쏠하고, 버리는 쓸만한 물건을 건질 수도!',
    bonusTemp: 0.8,
    bonusStat: 'luck',
    jackpotText: '집주인이 안 가져가는 쓸만한 전자기기를 공짜로 넘겨줬습니다! (+80,000원)',
    jackpotCash: 80000,
  },
];

// 🏘️ 동네생활 (커뮤니티 활동 — 사례금·인맥·매너온도·시세 정보)
const COMMUNITY_ACTIONS = [
  {
    id: 'find_pet',
    title: '🐶 실종 반려동물 수색 동참',
    energy: 1,
    desc: '동네생활 긴급 제보! 찾으면 감사 사례금과 엄청난 매너온도를 얻습니다.',
  },
  {
    id: 'local_club',
    title: '🏃 동근 동네 모임 (러닝·정보교류)',
    energy: 1,
    desc: '동네 이웃들과 교류하며 안목·협상력·매너온도를 고루 키웁니다.',
  },
  {
    id: 'scam_expose',
    title: '🚨 동네 사기꾼 수법 분석·공유',
    energy: 1,
    desc: '사기 피해 사례를 정리해 올려 안목과 동네 신뢰도를 높입니다.',
  },
];

// 🎯 진행형 퀘스트 & 동네 의뢰 (완료 시 다음 퀘스트 자동 해금!)
const QUESTS_DB = [
  {
    id: 'q_first_trade',
    title: '첫 거래 성사시키기',
    desc: '구매·판매·물물교환 중 아무 거래나 1회 완료',
    goal: 1,
    progress: (st) => st.tradesCount,
    rewardText: '+5,000원 & 협상 +1',
    applyReward: (st) => { st.cash += 5000; st.stats.nego += 1; },
  },
  {
    id: 'q_first_alba',
    title: '동근 알바 첫 출근',
    desc: '[알바·동네생활] 탭에서 동근 알바 1회 완료',
    goal: 1,
    progress: (st) => st.albaCount || 0,
    rewardText: '+10,000원 & 매너 +1.5°C',
    applyReward: (st) => { st.cash += 10000; st.temp = Math.min(99, Number((st.temp + 1.5).toFixed(1))); },
  },
  {
    id: 'q_barter_1',
    title: '물물교환의 맛',
    desc: '물물교환 1회 성공하기',
    goal: 1,
    progress: (st) => st.bartersCount,
    rewardText: '+12,000원 & 운 +1',
    applyReward: (st) => { st.cash += 12000; st.stats.luck += 1; },
  },
  {
    id: 'q_nego_2',
    title: '동근 네고 장인',
    desc: '채팅 네고 또는 호감도 할인 2회 성공',
    goal: 2,
    progress: (st) => st.negoSuccessCount || 0,
    rewardText: '+20,000원 & 협상 +2',
    applyReward: (st) => { st.cash += 20000; st.stats.nego += 2; },
  },
  {
    id: 'q_nw_100k',
    title: '종잣돈 10만원 돌파!',
    desc: '총 자산 100,000원 달성하기',
    goal: 100000,
    progress: (st, nw) => nw,
    rewardText: '+35,000원 & 안목 +1',
    applyReward: (st) => { st.cash += 35000; st.stats.eye += 1; },
  },
  {
    id: 'q_temp_45',
    title: '동네 인기 이웃 (45°C)',
    desc: '매너온도 45.0°C 달성하기',
    goal: 45,
    progress: (st) => Math.floor(st.temp),
    rewardText: '+60,000원 & 운 +2',
    applyReward: (st) => { st.cash += 60000; st.stats.luck += 2; },
  },
  {
    id: 'q_nw_1m',
    title: '백만장자 동근러',
    desc: '총 자산 1,000,000원 달성하기',
    goal: 1000000,
    progress: (st, nw) => nw,
    rewardText: '+250,000원 & 전 스탯 +1',
    applyReward: (st) => { st.cash += 250000; st.stats.eye += 1; st.stats.nego += 1; st.stats.luck += 1; },
  },
  {
    id: 'q_nw_10m',
    title: '천만 클럽 입성',
    desc: '총 자산 10,000,000원 달성하기',
    goal: 10000000,
    progress: (st, nw) => nw,
    rewardText: '+1,500,000원 & 전 스탯 +2',
    applyReward: (st) => { st.cash += 1500000; st.stats.eye += 2; st.stats.nego += 2; st.stats.luck += 2; },
  },
];

// 🔔 턴 도중 갑자기 날아오는 동근 긴급 푸시 돌발 이벤트!
const MID_TURN_EVENTS = [
  {
    id: 'mid_hidden_cash',
    title: '🔔 [동근 알림] 방금 거래한 물건에서 비상금 발견!',
    desc: '방금 받아온 물건 안쪽 주머니에서 현금 5만원 봉투가 나왔다! 판매자한테 "혹시 안에 뭐 두고 가셨나요?" 물어볼까?',
    choices: [
      { label: '😇 솔직하게 연락해 돌려준다 (매너 +4.0°C · 감동 사례금 확률!)', effect: 'mid_return_cash' },
      { label: '😈 모른 척 내 주머니에 챙긴다 (즉시 +50,000원, 매너 -5.0°C)', effect: 'mid_keep_cash' },
    ],
  },
  {
    id: 'mid_ex_chat',
    title: '🔔 [동근 알림] 전 애인이 내 글에 채팅을 보냈다...',
    desc: '낯익은 프사와 닉네임... "이거 작년에 내가 사준 건데 여기서 파네? 잘 지내나 봐."',
    choices: [
      { label: '😎 쿨하게 "네 잘 쓰고 넘깁니다~" (협상 +1, 매너 +1.0°C)', effect: 'mid_ex_cool' },
      { label: '💸 "그럼 2배 주고 도로 사가실래요?" 드립 시전 (대박 or 차단!)', effect: 'mid_ex_bold' },
    ],
  },
  {
    id: 'mid_viral_review',
    title: '🔔 [동네생활] 내 거래 후기가 인기글 1위 떡상!',
    desc: '아까 거래한 이웃이 "진짜 천사 같은 분 만났어요"라며 올린 후기가 하트 300개를 찍었다!',
    choices: [
      { label: '😊 댓글로 감사 인사를 남긴다 (매너 +2.5°C, 운 +1)', effect: 'mid_viral_thanks' },
      { label: '📢 이 기세로 동네 홍보! (응원 팁 현금 획득 + 협상 +1)', effect: 'mid_viral_promo' },
    ],
  },
];

// 🚲 이동수단 업그레이드 (체력 2칸 시작 → 이동수단으로 행동력 확장!)
const VEHICLES_DB = [
  { id: 'walk', name: '뚜벅이 도보', emoji: '👟', maxEnergy: 2, price: 0, desc: '기본 이동수단. 하루 행동력 ⚡2' },
  { id: 'bike', name: '중고 알톤 자전거', emoji: '🚲', maxEnergy: 3, price: 45000, desc: '동네 기동력 상승! 하루 행동력 ⚡3' },
  { id: 'kickboard', name: '전동 킥보드', emoji: '🛴', maxEnergy: 4, price: 350000, desc: '언덕길도 가뿐! 하루 행동력 ⚡4' },
  { id: 'scooter', name: '배달용 스쿠터', emoji: '🛵', maxEnergy: 5, price: 2500000, desc: '동네 전역 10분 컷! 하루 행동력 ⚡5' },
];

// 🌡️ 매너온도 구간별 등급 & 실질 혜택
const MANNER_TIERS = [
  { min: 70, name: '동네 전설', face: '🔥', perk: '판매가 +8% · 타인 예약 선점 방어 · 호감도 +20%' },
  { min: 50, name: '동네 인기인', face: '🤩', perk: '타인 예약 선점 방어 · 기본 호감도 +12% · 노쇼 감소' },
  { min: 42, name: '믿음직한 이웃', face: '😄', perk: '기본 호감도 +8% · 노쇼 확률 절반 감소' },
  { min: 36.5, name: '일반 이웃', face: '😊', perk: '기본 거래 상태 (열심히 신뢰를 쌓아보세요!)' },
  { min: 30, name: '주의 이웃', face: '😐', perk: '네고 빌런 확률 증가 · 기본 호감도 -10%' },
  { min: 0, name: '이용 제한', face: '🥶', perk: '거래 정지! 동네 봉사로 30°C 이상 복구 필요' },
];

// 📍 동네별 직거래 약속 장소 (현장 씬 연출용)
const MEETUP_SPOTS = {
  sillim: ['신림역 3번 출구 앞', '도림천 스타벅스 앞', '신림동 GS25 편의점 앞'],
  mapo: ['망원역 2번 출구 앞', '망원시장 입구 앞', '한강 망원지구 편의점 앞'],
  seongsu: ['성수역 4번 출구 앞', '서울숲역 벤치 앞', '성수 연무장길 카페 앞'],
  gangnam: ['역삼역 2번 출구 앞', '강남역 11번 출구 앞', '테헤란로 스타벅스 앞'],
  hannam: ['한강진역 1번 출구 앞', '나인원한남 정문 앞', '이태원 카페거리 입구'],
};

// 최종 챌린지 종료 랭크
const FINAL_RANKS = [
  { min: 10000000000, rank: 'GOD', title: '동근의 신 (강남 건물주)', desc: '100원으로 시작해 강남 빌딩을 올린 전설. 경제 교과서에 실릴 업적입니다.' },
  { min: 1000000000, rank: 'SSS', title: '대한민국 리셀 황제', desc: '10억 돌파! 이제 동네가 아니라 시장을 움직이는 큰손입니다.' },
  { min: 100000000, rank: 'SS', title: '억대 자산가', desc: '100원으로 1억을 만들었다! 유튜브 1,000만 조회수 예약.' },
  { min: 10000000, rank: 'S', title: '전설의 동근 마스터', desc: '천만 원 돌파! 웬만한 중고차 한 대 값을 동근으로 벌어들였습니다.' },
  { min: 1000000, rank: 'A', title: '동네 프로 N잡러', desc: '백만 원 돌파! 이 정도면 월급 부럽지 않은 리셀의 고수.' },
  { min: 100000, rank: 'B', title: '알뜰한 동근 고수', desc: '100원을 천 배 넘게 불렸습니다. 뛰어난 안목과 협상력!' },
  { min: 10000, rank: 'C', title: '동근 새싹 상인', desc: '치킨값은 넉넉히 벌었네요. 다음엔 부품 조합과 물물교환을 노려보세요!' },
  { min: 0, rank: 'D', title: '호구 잡힌 이웃', desc: '사기꾼과 네고 빌런에게 당했지만 좋은 경험이었습니다. 다시 도전!' },
];
