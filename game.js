// 동근마켓 v2 — 단계 진화형 경영·시뮬레이션 엔진

const SAVE_KEY_PREFIX = 'donggeun_sim_slot_';
const SLOT_COUNT = 3;
const HOF_KEY = 'donggeun_sim_hof_v2';
const MAX_INVENTORY = 10;
const DAYS_PER_SEASON = 15;

let state = null;
let activeSlot = 1;
let selectedStartMode = 'clip';
let selectedMaxTurns = 30;
let selectedDifficulty = 'normal';
let activeChat = null;
let activeView = 'home'; // 'home' | 'life' | 'chat' | 'inventory' | 'my'

function getDifficulty() {
  const id = (state && state.difficulty) || selectedDifficulty || 'normal';
  return DIFFICULTIES[id] || DIFFICULTIES.normal;
}

// 유틸리티
const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const uid = () => Math.random().toString(36).slice(2, 9);

function formatWon(n) {
  const num = Math.round(n);
  if (Math.abs(num) >= 100000000) {
    const eok = Math.floor(Math.abs(num) / 100000000);
    const man = Math.floor((Math.abs(num) % 100000000) / 10000);
    const sign = num < 0 ? '-' : '';
    return man > 0 ? `${sign}${eok}억 ${man.toLocaleString()}만원` : `${sign}${eok}억원`;
  }
  if (Math.abs(num) >= 1000000) {
    const man = Math.floor(Math.abs(num) / 10000);
    return `${num < 0 ? '-' : ''}${man.toLocaleString()}만원`;
  }
  return `${num.toLocaleString()}원`;
}

function roundPrice(price) {
  if (price < 1000) return Math.max(100, Math.round(price / 50) * 50);
  if (price < 10000) return Math.round(price / 500) * 500;
  if (price < 100000) return Math.round(price / 1000) * 1000;
  if (price < 1000000) return Math.round(price / 10000) * 10000;
  if (price < 10000000) return Math.round(price / 100000) * 100000;
  return Math.round(price / 1000000) * 1000000;
}

function getSeasonInfo(day) {
  const zero = day - 1;
  const year = Math.floor(zero / (DAYS_PER_SEASON * 4)) + 1;
  const seasonIdx = Math.floor((zero % (DAYS_PER_SEASON * 4)) / DAYS_PER_SEASON);
  const seasonDay = (zero % DAYS_PER_SEASON) + 1;
  return { year, season: SEASONS[seasonIdx], seasonDay };
}

function getTrendMultiplier(cat) {
  let mult = 1.0;
  if (!state) return mult;
  const { season } = getSeasonInfo(state.day);
  if (season.hotCat === cat) mult *= season.bonus;
  if (state.trend && (state.trend.cat === 'ALL' || state.trend.cat === cat)) {
    mult *= state.trend.mult;
  }
  return mult;
}

function getItemCurrentValue(invItem) {
  return Math.max(50, Math.round(invItem.realValue * getTrendMultiplier(invItem.cat)));
}

function getNetWorth() {
  if (!state) return 0;
  const invTotal = state.inventory.reduce((s, it) => s + getItemCurrentValue(it), 0);
  return state.cash + invTotal;
}

function getCurrentPhase(netWorth = getNetWorth()) {
  let cur = PHASES[0];
  for (const p of PHASES) {
    if (netWorth >= p.min) cur = p;
  }
  return cur;
}

function getCurrentNeighborhood() {
  return NEIGHBORHOODS.find((h) => h.id === state.neighborhoodId) || NEIGHBORHOODS[0];
}

function hasContact(contactId) {
  return state && state.unlockedContacts.includes(contactId);
}

function isSuspended() {
  return state && state.temp < 30.0;
}

function isDigitalGift(item) {
  return item && item.cat === 'food' && (item.baseValue || item.realValue || 0) < 100000;
}

function isVehicleOrRealEstate(item) {
  return item && item.cat === 'vehicle';
}

function getMannerTier(temp = state ? state.temp : 36.5) {
  return MANNER_TIERS.find((t) => temp >= t.min) || MANNER_TIERS[MANNER_TIERS.length - 1];
}

function getNextMannerTier(temp = state ? state.temp : 36.5) {
  const higher = [...MANNER_TIERS].reverse().find((t) => t.min > temp);
  return higher || null;
}

function getCurrentVehicle() {
  const vid = (state && state.vehicleId) || 'walk';
  return VEHICLES_DB.find((v) => v.id === vid) || VEHICLES_DB[0];
}

function showToast(msg, type = '') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2300);
}

// 대형 잭팟 / 쪽박 도파민 팝업 & 화면 흔들림
function triggerFxBanner(text, type = 'jackpot') {
  const el = document.getElementById('fx-banner');
  if (!el) return;
  el.textContent = text;
  el.className = `fx-banner ${type}`;
  if (type === 'disaster') {
    document.body.classList.remove('shake-screen');
    void document.body.offsetWidth;
    document.body.classList.add('shake-screen');
  }
  clearTimeout(el._timer);
  el._timer = setTimeout(() => {
    el.classList.add('hidden');
  }, 1900);
}

function pulseNetWorth() {
  const el = document.getElementById('stat-networth');
  if (!el) return;
  el.classList.remove('networth-pop');
  void el.offsetWidth;
  el.classList.add('networth-pop');
}

function getFeverMultiplier() {
  return 1.0;
}

// 실시간 피드 기록 추가
function pushFeed(text, type = 'normal', delta = null, isHighlight = false) {
  const { year, season } = getSeasonInfo(state.day);
  state.feed.unshift({
    id: uid(),
    turn: state.day,
    dayLabel: `Turn ${state.day} · ${year}년차 ${season.icon}${season.name}`,
    text,
    type, // 'good' | 'bad' | 'event' | 'craft' | 'normal'
    delta,
    isHighlight,
  });
  if (state.feed.length > 100) state.feed.pop();
  if (activeView !== 'chat') {
    state.unreadNotifs = (state.unreadNotifs || 0) + 1;
  }

  // 최고 자산 추적
  const nw = getNetWorth();
  if (!state.peakNetWorth || nw > state.peakNetWorth) state.peakNetWorth = nw;
}

// 📜 내 연대기 (Recap) 핵심 사건 기록
function addChronicle(title, detail, type = 'event') {
  if (!state.chronicle) state.chronicle = [];
  const { year, season } = getSeasonInfo(state.day);
  state.chronicle.unshift({
    id: uid(),
    turn: state.day,
    label: `Turn ${state.day} · ${year}년차 ${season.icon}${season.name}`,
    netWorth: getNetWorth(),
    title,
    detail,
    type,
  });
  if (state.chronicle.length > 40) state.chronicle.pop();
}

function saveState() {
  if (!state) return;
  try {
    localStorage.setItem(`${SAVE_KEY_PREFIX}${activeSlot}`, JSON.stringify(state));
  } catch (e) {}
}

function loadSlotState(slotNum) {
  try {
    const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${slotNum}`);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function deleteSlotState(slotNum) {
  try {
    localStorage.removeItem(`${SAVE_KEY_PREFIX}${slotNum}`);
  } catch (e) {}
}

function loadHof() {
  try {
    const raw = localStorage.getItem(HOF_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveHof(netWorth, rank, days) {
  const prev = loadHof();
  if (!prev || netWorth > prev.netWorth) {
    try {
      localStorage.setItem(HOF_KEY, JSON.stringify({ netWorth, rank, days }));
    } catch (e) {}
  }
}

function createNewState(mode) {
  const diff = DIFFICULTIES[selectedDifficulty] || DIFFICULTIES.normal;
  const clip = ITEMS_DB.find((i) => i.id === 'clip');
  const startInv =
    mode === 'clip'
      ? [
          {
            uid: uid(),
            id: clip.id,
            name: clip.name,
            emoji: clip.emoji,
            tier: clip.tier,
            cat: clip.cat,
            realValue: 100,
            boughtPrice: 100,
            polished: true,
            needsAppraisal: false,
            isScam: false,
            note: '운명의 첫 물건',
          },
        ]
      : [];

  return {
    day: 1,
    maxTurns: selectedMaxTurns,
    difficulty: diff.id,
    extended: false,
    job: '직장인',
    startBase: mode === 'clip' ? 100 : 1000,
    cash: mode === 'clip' ? 0 : 1000,
    vehicleId: 'walk',
    energy: diff.startEnergy,
    maxEnergy: diff.startEnergy,
    temp: 36.5,
    phaseId: 1,
    stats: { eye: diff.startEye, nego: 1, copy: 1, luck: 1 },
    unreadNotifs: 0,
    neighborhoodId: 'sillim',
    trend: MARKET_TRENDS[0],
    inventory: startInv,
    listings: [],
    discoveredIds: mode === 'clip' ? ['clip'] : [],
    unlockedContacts: [],
    policeCases: [],
    tradesCount: 0,
    sellCount: 0,
    trainCount: 0,
    bartersCount: 0,
    craftsCount: 0,
    albaCount: 0,
    negoSuccessCount: 0,
    scamCount: 0,
    recoveredCount: 0,
    streak: 0,
    bestProfit: 0,
    peakNetWorth: mode === 'clip' ? 100 : 1000,
    bestItemName: mode === 'clip' ? '📎 빨간 클립' : '🪙 현금 1,000원',
    bestItemVal: mode === 'clip' ? 100 : 1000,
    claimedQuests: [],
    doneToday: [],
    chatHistory: [],
    tutStep: 1, // 1 → 2 → 3 → 4 → 5(완료)
    tutorialDismissed: false,
    midEventTurn: 0,
    netWorthHistory: [mode === 'clip' ? 100 : 1000],
    chronicle: [
      {
        id: uid(),
        turn: 1,
        label: 'Turn 1 · 1년차 🌸봄',
        netWorth: mode === 'clip' ? 100 : 1000,
        title: '🚀 전설의 시작',
        detail:
          mode === 'clip'
            ? '주머니에 빨간 클립(100원) 하나만 쥐고 관악구 신림동에서 동근마켓 일지를 시작했다.'
            : '종잣돈 1,000원을 들고 관악구 신림동에서 동근마켓 일지를 시작했다.',
        type: 'event',
      },
    ],
    feed: [
      {
        id: uid(),
        turn: 1,
        dayLabel: 'Turn 1 · 1년차 🌸봄',
        text:
          mode === 'clip'
            ? '📎 빨간 클립(100원) 하나로 동근 챌린지를 시작했습니다! 물물교환이나 [💼 알바·동네생활]로 첫 종잣돈을 모아보세요.'
            : '🪙 현금 1,000원으로 동근 챌린지를 시작했습니다! 동네 급매와 알바·동네생활로 자산을 키워보세요.',
        type: 'event',
        delta: null,
        isHighlight: true,
      },
    ],
  };
}

// 단골 & 단계 승급 체크
function checkMilestonesAndContacts() {
  const nw = getNetWorth();
  if (!state.peakNetWorth || nw > state.peakNetWorth) state.peakNetWorth = nw;
  state.inventory.forEach((it) => {
    const v = getItemCurrentValue(it);
    if (!state.bestItemVal || v > state.bestItemVal) {
      state.bestItemVal = v;
      state.bestItemName = `${it.emoji} ${it.name}`;
    }
  });

  const phase = getCurrentPhase(nw);
  if (phase.id > state.phaseId) {
    state.phaseId = phase.id;
    pushFeed(`🚀 단계 승급! [${phase.name}]에 진입했습니다 — ${phase.desc}`, 'event', null, true);
    addChronicle(`🚀 ${phase.name} 돌파!`, phase.desc, 'good');
    showToast(`🚀 ${phase.name} 진입!`, 'good');
  }

  CONTACTS_DB.forEach((c) => {
    if (!state.unlockedContacts.includes(c.id) && c.check(state, nw)) {
      state.unlockedContacts.push(c.id);
      pushFeed(`🤝 새 단골 인맥 해금! [${c.emoji} ${c.name}] — ${c.perk}`, 'good', null, true);
      addChronicle(`🤝 단골 인맥 [${c.name}] 합류`, c.perk, 'good');
      showToast(`🤝 단골 [${c.name}] 합류!`, 'good');
    }
  });
}

// 매물 생성 (조합 부품 힌트 반영)
function generateListings() {
  const hood = getCurrentNeighborhood();
  const netWorth = getNetWorth();
  const listings = [];
  const count = 6;

  const normalItems = ITEMS_DB.filter((it) => !it.craftedOnly);
  const hoodItems = normalItems.filter((it) => it.tier >= hood.minTier && it.tier <= hood.maxTier);
  const affordablePool = normalItems.filter((it) => it.baseValue <= Math.max(5000, netWorth * 4.5));

  // 내가 이미 조합 부품 1개 이상 가지고 있으면 나머지 부품이 뜰 확률 보너스!
  const missingParts = [];
  CRAFT_RECIPES.forEach((rec) => {
    const ownedIds = state.inventory.map((i) => i.id);
    const hasAny = rec.requires.some((id) => ownedIds.includes(id));
    if (hasAny) {
      rec.requires.forEach((id) => {
        if (!ownedIds.includes(id)) {
          const tpl = ITEMS_DB.find((x) => x.id === id);
          if (tpl && tpl.baseValue <= Math.max(80000, netWorth * 5)) missingParts.push(tpl);
        }
      });
    }
  });

  const prevIds = new Set((state.listings || []).map((l) => l.id));
  const usedToday = new Set();
  const pickFresh = (pool) => {
    const fresh = pool.filter((x) => !usedToday.has(x.id) && !prevIds.has(x.id));
    if (fresh.length > 0) return pick(fresh);
    const noDup = pool.filter((x) => !usedToday.has(x.id));
    return noDup.length > 0 ? pick(noDup) : pick(pool);
  };

  for (let i = 0; i < count; i++) {
    let baseItem;
    if (i === 0 && missingParts.length > 0 && Math.random() < 0.55) {
      baseItem = pickFresh(missingParts);
    } else if (i < 2 && affordablePool.length > 0) {
      baseItem = pickFresh(affordablePool);
    } else if (i === 2 && netWorth < 25000) {
      const jumpPool = normalItems.filter(
        (it) => it.baseValue >= Math.max(500, netWorth * 1.5) && it.baseValue <= Math.max(15000, netWorth * 8)
      );
      baseItem = jumpPool.length > 0 ? pickFresh(jumpPool) : pickFresh(hoodItems);
    } else {
      const nearPool = hoodItems.filter((it) => it.baseValue <= Math.max(40000, netWorth * 6));
      baseItem = nearPool.length > 0 && Math.random() < 0.78 ? pickFresh(nearPool) : pickFresh(hoodItems);
    }
    usedToday.add(baseItem.id);

    const luckBonus = state.stats.luck * 0.02 + (hasContact('vvip_broker') ? 0.06 : 0);
    const isDigital = isDigitalGift(baseItem);
    const isVeh = isVehicleOrRealEstate(baseItem);
    const canDirty = !isDigital && baseItem.baseValue < 200000000;
    const canAppraise = !isDigital && !isVeh && baseItem.baseValue >= 30000 && ['fashion', 'hobby', 'tech'].includes(baseItem.cat);
    const canBrickScam = !isDigital && !isVeh && baseItem.baseValue >= 10000;
    const canDefectScam = !isDigital && baseItem.baseValue >= 10000 && ['tech', 'hobby', 'vehicle'].includes(baseItem.cat);

    const diff = getDifficulty();
    const roll = Math.random();
    const brickEnd = 0.48 + 0.09 * diff.scamMult;
    const defectEnd = brickEnd + 0.08 * diff.scamMult;
    let trait;
    if (roll < 0.14 + luckBonus) trait = LISTING_TRAITS.find((t) => t.id === 'urgent_gem');
    else if (roll < 0.26 + luckBonus) trait = LISTING_TRAITS.find((t) => t.id === 'mint');
    else if (roll < 0.38 && canDirty) trait = LISTING_TRAITS.find((t) => t.id === 'dirty');
    else if (roll < 0.48 && canAppraise) trait = LISTING_TRAITS.find((t) => t.id === 'mystery_vintage');
    else if (roll < brickEnd && i >= 2 && canBrickScam) trait = LISTING_TRAITS.find((t) => t.id === 'scam_brick');
    else if (roll < defectEnd && i >= 2 && canDefectScam) trait = LISTING_TRAITS.find((t) => t.id === 'scam_defect');
    else if (roll < 0.78) trait = LISTING_TRAITS.find((t) => t.id === 'overpriced');
    else trait = LISTING_TRAITS.find((t) => t.id === 'normal');

    const persona = pick(PERSONAS);
    const sellerTemp = Number(rand(persona.tempRange[0], persona.tempRange[1]).toFixed(1));
    const trendMult = getTrendMultiplier(baseItem.cat);
    const variance = rand(0.92, 1.08);

    let realValue = Math.round(baseItem.baseValue * trait.realValueMult * variance);
    let isGenuineMystery = true;
    if (trait.needsAppraisal) {
      const genChance = clamp(
        0.55 + state.stats.luck * 0.03 + (hasContact('appraiser_lee') ? 0.12 : 0),
        0.5,
        0.9
      );
      isGenuineMystery = Math.random() < genChance;
      realValue = isGenuineMystery
        ? Math.round(baseItem.baseValue * rand(1.5, 2.25))
        : Math.round(baseItem.baseValue * rand(0.18, 0.35));
    }

    const askPrice = roundPrice(baseItem.baseValue * trait.askMult * trendMult * rand(0.94, 1.06));

    listings.push({
      uid: uid(),
      id: baseItem.id,
      name: baseItem.name,
      emoji: baseItem.emoji,
      tier: baseItem.tier,
      cat: baseItem.cat,
      isPart: !!baseItem.isPart,
      baseValue: baseItem.baseValue,
      realValue,
      askPrice: Math.max(100, askPrice),
      trait,
      isGenuineMystery,
      persona,
      sellerTemp,
      minutesAgo: randInt(1, 55),
      sold: false,
      blocked: false,
    });
  }

  // 40% 확률로 동근 찐 도파민! [⚡ 방금 올라온 1초 컷 급처 / 선착순 무료나눔] 등장!
  if (Math.random() < 0.4) {
    const isFree = Math.random() < 0.45;
    const flashPool = isFree
      ? normalItems.filter((i) => i.tier <= Math.min(3, hood.maxTier))
      : hoodItems.filter((i) => i.baseValue <= Math.max(25000, netWorth * 2.5));
    const flashItem = flashPool.length > 0 ? pick(flashPool) : pick(affordablePool);
    const flashAsk = isFree ? 0 : Math.max(100, roundPrice(flashItem.baseValue * rand(0.32, 0.48)));

    listings.unshift({
      uid: uid(),
      id: flashItem.id,
      name: flashItem.name,
      emoji: flashItem.emoji,
      tier: flashItem.tier,
      cat: flashItem.cat,
      isPart: !!flashItem.isPart,
      isFlashDeal: true,
      baseValue: flashItem.baseValue,
      realValue: Math.round(flashItem.baseValue * rand(1.05, 1.25)),
      askPrice: flashAsk,
      trait: {
        id: 'flash_deal',
        label: isFree ? '🎁 선착순 무료나눔' : '⚡ 방금 뜬 초급처!',
        clue: isFree
          ? '이민 가기 전에 선착순 1분께 무료나눔합니다!! 바로 오실 분!'
          : '10분 안에 바로 가져가실 분만! 이 가격에 다시 안 나옵니다!!',
        scamType: null,
        needsAppraisal: false,
      },
      isGenuineMystery: true,
      persona: pick(PERSONAS),
      sellerTemp: 52.4,
      minutesAgo: 1,
      sold: false,
      blocked: false,
    });
  }

  // 🎓 Turn 1 튜토리얼 전용: 다정한 동네 이웃의 첫 거래 매물 1개 보장 (현금 1,000원도 구매 가능 + 클립 교환 100%!)
  if (state.day === 1 && listings.length > 0) {
    const tutItem = ITEMS_DB.find((x) => x.id === 'cable') || ITEMS_DB[2];
    const friendlyPersona = PERSONAS.find((p) => p.id === 'friendly') || PERSONAS[3];
    listings[0] = {
      uid: uid(),
      id: tutItem.id,
      name: tutItem.name,
      emoji: tutItem.emoji,
      tier: tutItem.tier,
      cat: tutItem.cat,
      isPart: false,
      isFlashDeal: true,
      isTutorialItem: true,
      baseValue: tutItem.baseValue,
      realValue: 3200,
      askPrice: 800,
      trait: {
        id: 'urgent_gem',
        label: '🎓 첫 거래 추천',
        clue: '새로 산 충전기 남아서 싸게 올려요~ 100원 클립 물물교환도 100% 환영해요^^',
        scamType: null,
        needsAppraisal: false,
      },
      isGenuineMystery: true,
      persona: friendlyPersona,
      sellerTemp: 58.5,
      minutesAgo: 2,
      sold: false,
      blocked: false,
    };
  }

  state.listings = listings;
}

function getAppraisalHint(listing) {
  const eyePower = state.stats.eye + (hasContact('appraiser_lee') ? 1 : 0);

  // 현장에서 직접 실물을 보고 온 매물은 100% 정확한 정보 공개!
  if (listing.inspected) {
    if (listing.trait.scamType) {
      return {
        text: '🔍 현장 확인 완료: 고장·사기 매물 확인됨!',
        badge: '⚠️ 사기 확정',
        badgeCls: 'bad',
        cls: 'warn',
      };
    }
    const exactVal = roundPrice(listing.realValue * getTrendMultiplier(listing.cat));
    return {
      text: `🔍 실물 확인 완료 — 실제 가치 약 ${formatWon(exactVal)}`,
      badge: exactVal > listing.askPrice * 1.1 ? '🔥 검증된 꿀매물' : '✅ 실물 확인됨',
      badgeCls: exactVal > listing.askPrice * 1.1 ? 'great' : 'ok',
      cls: 'normal',
    };
  }

  // 안목 Lv.7 이상: 사기·하자 간파 경고 해금!
  if (listing.trait.scamType && eyePower >= 7) {
    return {
      text:
        listing.trait.scamType === 'brick'
          ? '⚠️ 안목 간파: 선입금 택배 사기 의심! (직거래/안전결제 필수)'
          : '⚠️ 안목 간파: 침수·하자 숨김 의심 매물!',
      badge: '⚠️ 사기 주의',
      badgeCls: 'bad',
      cls: 'warn',
    };
  }

  if (listing.trait.needsAppraisal) {
    return {
      text: '🔍 진품 여부 미확인 (구매 후 감정 필요)',
      badge: eyePower >= 3 ? '🔍 감정 도박' : '',
      badgeCls: 'ok',
      cls: 'mystery',
    };
  }

  // 안목 Lv.1~2: 시세 정보 비공개! (본문 단서와 직감으로 판단 → 안목 레벨링 투자 유도)
  if (eyePower < 3) {
    return {
      text: '👁️ 시세 불명 (안목 Lv.3부터 추정 시세 해금)',
      badge: '',
      badgeCls: 'ok',
      cls: 'normal',
    };
  }

  const trendVal = listing.realValue * getTrendMultiplier(listing.cat);
  const marginError = clamp(0.28 - (eyePower - 2) * 0.035, 0.06, 0.24);
  const estLow = roundPrice(trendVal * (1 - marginError));
  const estHigh = roundPrice(trendVal * (1 + marginError));
  const diffPct = Math.round(((trendVal - listing.askPrice) / Math.max(100, trendVal)) * 100);

  // 안목 Lv.5 이상: 꿀매물/비쌈 배지 해금!
  let badge = '';
  let badgeCls = 'ok';
  if (eyePower >= 5) {
    if (diffPct >= 18) {
      badge = `🔥 꿀매물 (~${diffPct}% 저렴)`;
      badgeCls = 'great';
    } else if (diffPct >= 5) {
      badge = `✨ ~${diffPct}% 저렴`;
      badgeCls = 'ok';
    } else if (diffPct <= -10) {
      badge = `💸 시세보다 +${Math.abs(diffPct)}%`;
      badgeCls = 'bad';
    } else {
      badge = '⚖️ 적정 시세';
      badgeCls = 'ok';
    }
  }

  return {
    text: `👁️ 추정 시세: ${formatWon(estLow)} ~ ${formatWon(estHigh)}`,
    badge,
    badgeCls,
    cls: 'normal',
  };
}

function getCoachTip() {
  if (!state) return '';
  if (isSuspended()) {
    return '🚨 매너온도가 30°C 미만입니다. 상단 [동네 봉사로 복구]를 눌러 거래 제한을 해제하세요!';
  }
  const crafts = getAvailableCrafts();
  if (crafts.length > 0) {
    return `🧩 창고에서 [${crafts[0].name}] 조합이 가능합니다! 합쳐서 팔면 수익이 크게 뜁니다.`;
  }
  const unpolished = state.inventory.find((i) => !i.polished);
  if (unpolished) {
    return `✨ 창고의 [${unpolished.name}]을 먼저 [광택·손질]하면 가치가 +30~45% 뛰어 수익이 극대화됩니다!`;
  }
  const unappraised = state.inventory.find((i) => i.needsAppraisal);
  if (unappraised) {
    return `🔍 창고의 [${unappraised.name}]을 감정해서 진품 여부를 확인해 보세요!`;
  }
  if (state.cash < 500 && state.inventory.length > 0) {
    return '💡 현금이 부족할 땐 저렴한 매물 채팅방에서 [물물교환]을 걸어보세요! (성공률 표시 · 거절돼도 체력 소모 없음)';
  }
  const hotItem = state.inventory.find((i) => getTrendMultiplier(i.cat) >= 1.15);
  if (hotItem) {
    return `📈 지금 [${hotItem.name}] 시세가 급등 중입니다! 창고에서 팔아 차익을 실현해 보세요.`;
  }
  return '💡 수익 공식: [🔥 꿀매물]을 네고로 더 깎아 구매 → 광택/조합/시세 상승 시 판매하면 빠르게 불어납니다!';
}

function calcBarterOffer(myItem, listing, targetPrice) {
  if (listing && listing.isTutorialItem) {
    return { cashAdd: 0, offeredPower: getItemCurrentValue(myItem), chance: 1.0 };
  }
  const myVal = getItemCurrentValue(myItem);
  let cashAdd = 0;
  if (myVal < targetPrice && state.cash > 0) {
    cashAdd = Math.min(state.cash, Math.round((targetPrice - myVal) * 0.55));
  }
  const offeredPower = myVal + cashAdd;
  const ratio = offeredPower / Math.max(100, targetPrice);
  const lowTierBoost = targetPrice <= 5000 ? 0.45 : targetPrice <= 30000 ? 0.25 : 0.08;
  const contactBoost = hasContact('barter_pd') ? 0.1 : 0;
  const affinityBoost = activeChat && activeChat.mode === 'buy' ? ((activeChat.affinity || 50) - 50) * 0.006 : 0;
  const statBoost = state.stats.nego * 0.05 + state.stats.luck * 0.03 + (state.temp - 36.5) * 0.008 + contactBoost + affinityBoost;
  const openness = listing.persona.barterOpenness;

  let chance;
  if (ratio >= 0.95) chance = clamp(0.78 + openness * 0.18 + statBoost, 0.55, 0.96);
  else if (ratio >= 0.45) chance = clamp(ratio * 0.72 + openness * 0.25 + lowTierBoost + statBoost - 0.1, 0.18, 0.92);
  else if (targetPrice <= 5000 && ratio >= 0.02) chance = clamp(0.52 + openness * 0.28 + statBoost, 0.35, 0.9);
  else chance = clamp(ratio * 0.48 + statBoost * 0.5, 0.05, 0.38);

  return { cashAdd, offeredPower, chance };
}

function consumeEnergy(cost = 1) {
  if (state.energy < cost) {
    showToast('오늘 체력을 다 썼어요! [다음 날]을 눌러 휴식하세요 🌙', 'bad');
    return false;
  }
  state.energy -= cost;
  return true;
}

// =========================================
// 다음 날 (계절 전환 + 경찰서 회수 + 돌발 이벤트)
// =========================================
function nextDay() {
  const prevSeason = getSeasonInfo(state.day).season.id;
  state.day += 1;
  state.energy = state.maxEnergy;
  state.doneToday = [];

  if (!state.netWorthHistory) state.netWorthHistory = [state.startBase || 100];
  state.netWorthHistory.push(getNetWorth());
  if (state.netWorthHistory.length > 30) state.netWorthHistory.shift();

  const { year, season } = getSeasonInfo(state.day);
  if (season.id !== prevSeason) {
    pushFeed(`${season.icon} ${year}년차 ${season.name}이 시작되었습니다! ${season.desc}`, 'event');
  }

  state.trend = Math.random() < 0.35 ? MARKET_TRENDS[0] : pick(MARKET_TRENDS.slice(1));
  generateListings();

  // 경찰서 사기 신고 처리 체크
  const resolved = state.policeCases.filter((c) => state.day >= c.resolveDay);
  if (resolved.length > 0) {
    state.policeCases = state.policeCases.filter((c) => state.day < c.resolveDay);
    resolved.forEach((c) => {
      const catchChance = clamp(0.55 + state.stats.luck * 0.04, 0.5, 0.88);
      if (Math.random() < catchChance) {
        const recovered = roundPrice(c.lostAmount * rand(0.65, 1.0));
        state.cash += recovered;
        state.recoveredCount += 1;
        pushFeed(
          `🚔 경찰서 연락! [${c.itemName}] 사기범 검거 성공 — 피해금 ${formatWon(recovered)} 환급!`,
          'good',
          recovered,
          true
        );
        addChronicle(`🚔 사기범 검거 & 피해금 환급`, `[${c.itemName}] 사기범이 잡혀 ${formatWon(recovered)}을 돌려받았다!`, 'good');
        showToast(`🚔 사기범 검거! ${formatWon(recovered)} 회수!`, 'good');
      } else {
        pushFeed(`🚔 경찰서 통보: [${c.itemName}] 사기범이 대포통장이라 추적이 종료되었습니다...`, 'bad');
        showToast(`🚔 [${c.itemName}] 사기 수사 미결 종료...`, 'bad');
      }
    });
  }

  // 선택한 챌린지 기간 종료 체크!
  if (state.maxTurns && state.day > state.maxTurns && !state.extended) {
    saveState();
    renderAll();
    openEndChallengeModal(true);
    return;
  }

  // 돌발 이벤트 (58% 확률 — 직장·이사·동근 이벤트 포함!)
  if (Math.random() < 0.58) {
    triggerRandomEvent();
  } else {
    showToast(`☀️ Turn ${state.day} 시작! 새로운 동네 매물이 올라왔어요.`);
  }

  checkMilestonesAndContacts();
  saveState();
  renderAll();
}

// =========================================
// 구매 채팅방 (거래 방식 선택 + 네고 + 물물교환)
// =========================================
function openBuyChat(listingUid) {
  if (isSuspended()) {
    showToast('🚨 매너온도 이용 제한 중! 상단에서 동네 봉사로 복구하세요.', 'bad');
    return;
  }
  const listing = state.listings.find((l) => l.uid === listingUid);
  if (!listing || listing.sold || listing.blocked) return;

  const defaultMethod = isDigitalGift(listing) ? 'online' : 'direct';
  const diff = getDifficulty();
  const tempBonus = state.temp >= 70 ? 18 : state.temp >= 50 ? 12 : state.temp >= 42 ? 8 : state.temp < 36.5 ? -10 : 0;
  const startAffinity = clamp(42 + tempBonus + diff.affinityBonus + randInt(-5, 5), 18, 76);
  activeChat = {
    mode: 'buy',
    listing,
    currentPrice: listing.askPrice,
    tradeMethod: defaultMethod, // 'direct' | 'parcel' | 'safe' | 'online'
    selectedBarterUid: state.inventory.length > 0 ? state.inventory[0].uid : null,
    showBarterDrawer: state.cash < listing.askPrice && state.inventory.length > 0,
    barterTriedUids: [],
    affinity: startAffinity,
    chatExchanges: 0,
    vnStage: 0,
    affinityDiscountApplied: false,
    negoTries: 0,
    closed: false,
    messages: [
      { who: 'system', text: `${listing.persona.name}님과의 채팅이 시작되었습니다. 먼저 대화로 거래 가능 여부를 확인하세요!` },
      { who: 'other', text: listing.persona.greeting },
    ],
  };

  renderChatModal();
  document.getElementById('chat-modal').classList.remove('hidden');
}

function setTradeMethod(method) {
  if (!activeChat || activeChat.mode !== 'buy') return;
  activeChat.tradeMethod = method;
  renderChatModal();
}

function renderChatModal() {
  if (!activeChat) return;

  // 🏷️ 판매글 작성 · 가격 & 사진/글빨 & 옵션 설정!
  if (activeChat.mode === 'sell_setup') {
    const it = activeChat.invItem;
    const est = getItemCurrentValue(it);
    const fastP = Math.max(100, roundPrice(est * 0.85));
    const fairP = Math.max(100, roundPrice(est * 1.05));
    const boldP = Math.max(200, roundPrice(est * 1.45));
    const style = activeChat.postStyle || 'aesthetic';
    const copyLv = state.stats.copy || 1;

    document.getElementById('chat-avatar').textContent = it.emoji;
    document.getElementById('chat-partner-name').textContent = '판매글 작성 · 옵션 설정';
    document.getElementById('chat-partner-temp').textContent = `📸 글빨 Lv.${copyLv}`;
    document.getElementById('chat-partner-sub').textContent = `${getCurrentNeighborhood().name} · 잘 올릴수록 비싸게 팔려요`;
    document.getElementById('chat-affinity-bar').classList.add('hidden');

    document.getElementById('chat-item-strip').innerHTML = `
      <span style="font-size:22px;">${it.emoji}</span>
      <div style="flex:1;">
        <strong>${it.name}</strong>
        <div style="font-size:12px;color:var(--text-muted);">매입가 ${formatWon(it.boughtPrice)} · 현재 추정 시세 ${formatWon(est)}</div>
      </div>
    `;

    const msgBox = document.getElementById('chat-messages');
    msgBox.innerHTML = activeChat.messages
      .map((m) => `<div class="bubble-row ${m.who}"><div class="bubble">${m.text}</div></div>`)
      .join('');
    msgBox.scrollTop = msgBox.scrollHeight;

    const actions = document.getElementById('chat-actions');
    actions.innerHTML = `
      <div class="quick-chip-label">📸 사진 · 판매글 스타일 (촬영·글빨 Lv.${copyLv} 보너스 적용)</div>
      <div class="method-selector">
        <button class="method-btn ${style === 'basic' ? 'active' : ''}" onclick="setSellStyle('basic')">
          📱 대충 찍기<span>기본 · 무난</span>
        </button>
        <button class="method-btn ${style === 'aesthetic' ? 'active' : ''}" onclick="setSellStyle('aesthetic')">
          📸 자연광 감성컷<span>배짱가·큰손↑</span>
        </button>
        <button class="method-btn ${style === 'viral' ? 'active' : ''}" onclick="setSellStyle('viral')">
          🔥 썰 풀기 급처<span>조회수·입찰↑↑</span>
        </button>
      </div>
      <div class="sell-options-row">
        <label class="sell-check-label">
          <input type="checkbox" id="chk-allow-nego" ${activeChat.allowNego ? 'checked' : ''} onchange="toggleSellOption('allowNego', this.checked)" />
          가격 제안 받기
        </label>
        <label class="sell-check-label">
          <input type="checkbox" id="chk-allow-barter" ${activeChat.allowBarter ? 'checked' : ''} onchange="toggleSellOption('allowBarter', this.checked)" />
          물물교환 가능
        </label>
      </div>
      <div class="quick-chip-label">🏷️ 희망 판매가 설정</div>
      <div class="method-selector">
        <button class="method-btn" onclick="setSellAskInput(${fastP})">⚡ 급처가<span>${formatWon(fastP)}</span></button>
        <button class="method-btn" onclick="setSellAskInput(${fairP})">⚖️ 적정가<span>${formatWon(fairP)}</span></button>
        <button class="method-btn" onclick="setSellAskInput(${boldP})">🔥 배짱가<span>${formatWon(boldP)}</span></button>
      </div>
      <form id="sell-price-form" class="chat-input-form">
        <input id="sell-ask-input" class="chat-input" type="number" min="100" step="100" value="${activeChat.askPrice}" placeholder="희망 판매가 입력 (원)" />
        <button type="submit" class="btn btn-primary btn-sm" style="border-radius:999px;">글 올리기</button>
      </form>
    `;
    document.getElementById('sell-price-form').onsubmit = (e) => {
      e.preventDefault();
      const val = parseInt(document.getElementById('sell-ask-input').value, 10);
      if (!val || val < 100) {
        showToast('100원 이상 가격을 입력해 주세요!', 'bad');
        return;
      }
      publishSellListing(val);
    };
    return;
  }

  const isBuy = activeChat.mode === 'buy';
  const partner = isBuy ? activeChat.listing.persona : activeChat.buyer;
  const partnerTemp = isBuy ? activeChat.listing.sellerTemp : activeChat.buyerTemp;

  document.getElementById('chat-avatar').textContent = partner.avatar;
  document.getElementById('chat-partner-name').textContent = partner.name;
  document.getElementById('chat-partner-temp').textContent = `${partnerTemp}°C`;
  document.getElementById('chat-partner-sub').textContent = isBuy
    ? `${getCurrentNeighborhood().name} · 판매자`
    : `${getCurrentNeighborhood().name} · 구매 희망자`;

  // 💘 미연시 호감도 바 렌더링
  const affBar = document.getElementById('chat-affinity-bar');
  if (isBuy && !activeChat.closed) {
    affBar.classList.remove('hidden');
    const aff = clamp(activeChat.affinity || 50, 0, 100);
    const moodText =
      aff >= 80 ? '😍 완전 호감! (파격 할인·교환 보너스)' : aff >= 60 ? '😊 호감' : aff >= 35 ? '😐 보통' : '😠 경계 중';
    document.getElementById('affinity-val').textContent = `${aff}% · ${moodText}`;
    const fill = document.getElementById('affinity-fill');
    fill.style.width = `${aff}%`;
    fill.className = `affinity-fill ${aff >= 75 ? 'high' : aff <= 30 ? 'low' : ''}`;
  } else {
    affBar.classList.add('hidden');
  }

  const strip = document.getElementById('chat-item-strip');
  if (isBuy) {
    const l = activeChat.listing;
    strip.innerHTML = `
      <span style="font-size:22px;">${l.emoji}</span>
      <div style="flex:1;">
        <strong>${l.name}</strong>
        <div style="color:var(--carrot);font-weight:800;">제시가 ${formatWon(activeChat.currentPrice)}</div>
      </div>
      <div style="font-size:12px;color:var(--text-muted);">내 현금 ${formatWon(state.cash)}</div>
    `;
  } else {
    const it = activeChat.invItem;
    let profit = 0;
    if (activeChat.offerType === 'barter' && activeChat.swapTemplate) {
      profit = activeChat.swapTemplate.baseValue + activeChat.cashOffer - getItemCurrentValue(it);
    } else {
      profit = activeChat.cashOffer - it.boughtPrice;
    }
    const pSign = profit >= 0 ? '+' : '';
    const pCls = profit >= 0 ? 'pos' : 'neg';
    const pText = profit >= 0 ? `${pSign}${formatWon(profit)} 이득 🔥` : `${formatWon(profit)} 손해`;

    strip.innerHTML = `
      <span style="font-size:22px;">${it.emoji}</span>
      <div style="flex:1;">
        <strong>${it.name}</strong> <span style="font-size:11.5px;color:var(--text-muted);">(매입 ${formatWon(it.boughtPrice)})</span>
        <div style="color:var(--green);font-weight:800;">
          상대 제안: ${activeChat.offerSummary}
          <span class="profit-tag ${pCls}">${pText}</span>
        </div>
      </div>
    `;
  }

  const msgBox = document.getElementById('chat-messages');
  msgBox.innerHTML = activeChat.messages
    .map((m) => `<div class="bubble-row ${m.who}"><div class="bubble">${m.text}</div></div>`)
    .join('');
  msgBox.scrollTop = msgBox.scrollHeight;

  const actions = document.getElementById('chat-actions');
  if (activeChat.closed) {
    actions.innerHTML = `<button class="btn btn-dark btn-full" id="btn-chat-done">채팅방 나가기</button>`;
    document.getElementById('btn-chat-done').onclick = closeChatModal;
    return;
  }

  if (isBuy) {
    const l = activeChat.listing;
    const isFreeShare = activeChat.currentPrice === 0;
    const isDigital = isDigitalGift(l);
    const isVeh = isVehicleOrRealEstate(l);
    const method = activeChat.tradeMethod;
    const fee = method === 'safe' && !isFreeShare ? Math.max(100, Math.round(activeChat.currentPrice * 0.035)) : 0;
    const totalCost = activeChat.currentPrice + fee;
    const canAfford = state.cash >= totalCost;
    const invFull = state.inventory.length >= MAX_INVENTORY;
    const mildPrice = roundPrice(activeChat.currentPrice * 0.85);
    const boldPrice = roundPrice(activeChat.currentPrice * 0.55);

    let barterHtml = '';
    if (!isFreeShare && state.inventory.length > 0) {
      if (!activeChat.selectedBarterUid || !state.inventory.some((i) => i.uid === activeChat.selectedBarterUid)) {
        activeChat.selectedBarterUid = state.inventory[0].uid;
      }
      const selItem = state.inventory.find((i) => i.uid === activeChat.selectedBarterUid) || state.inventory[0];
      const { cashAdd, chance } = calcBarterOffer(selItem, activeChat.listing, activeChat.currentPrice);
      const pct = Math.round(chance * 100);
      const alreadyTried = activeChat.barterTriedUids.includes(selItem.uid);

      const opts = state.inventory
        .map(
          (it) =>
            `<option value="${it.uid}" ${it.uid === selItem.uid ? 'selected' : ''}>${it.emoji} ${it.name} (${formatWon(getItemCurrentValue(it))})</option>`
        )
        .join('');
      const extraCashText = cashAdd > 0 ? `+${formatWon(cashAdd)} ` : '';
      const isTutBarter = state.tutStep === 1 && activeChat.listing.isTutorialItem && !alreadyTried;
      barterHtml = `
        <div class="barter-select-row">
          <select id="barter-item-select" class="barter-select">${opts}</select>
          <button class="btn ${isTutBarter ? 'btn-primary tut-highlight' : 'btn-outline'} btn-sm" id="btn-propose-barter" ${alreadyTried ? 'disabled' : ''}>
            ${alreadyTried ? '거절됨' : `🔄 교환 ${extraCashText}(${pct}%)`}
          </button>
        </div>
      `;
    }

    const needChatFirst = (activeChat.chatExchanges || 0) < 1;
    const buyLabel = invFull
      ? '창고 가득 참'
      : needChatFirst
      ? '💬 먼저 위 추천 문구/채팅으로 인사하세요'
      : isFreeShare
      ? '🎁 무료나눔 받기 (⚡1)'
      : method === 'online'
      ? `📲 구매 ${formatWon(totalCost)}`
      : method === 'direct'
      ? `🚶 ${isVeh ? '현장 방문·계약' : '직거래 만나기'} ${formatWon(totalCost)}`
      : method === 'parcel'
      ? `📦 택배 ${formatWon(totalCost)}`
      : `🛡️ 안전결제 ${formatWon(totalCost)}`;

    // 💘 가로 1줄 스크롤 추천 칩 (무료나눔일 땐 네고 칩 숨김!)
    const vnChips = activeChat.vnStage < VN_CHAT_STAGES.length ? VN_CHAT_STAGES[activeChat.vnStage] : [];
    const chipList = vnChips.map(
      (c) => `<button class="quick-chip" onclick="pickVnChoice('${c.id}')">${c.chip}</button>`
    );
    if (!isFreeShare) {
      chipList.push(
        `<button class="quick-chip nego-chip" id="btn-nego-mild" ${activeChat.negoTries >= 2 ? 'disabled' : ''}>혹시 ${formatWon(mildPrice)} 가능?</button>`,
        `<button class="quick-chip nego-chip" id="btn-nego-bold" ${activeChat.negoTries >= 2 ? 'disabled' : ''}>${formatWon(boldPrice)}에 쿨거래 ㄱㄴ?</button>`
      );
    }

    // 컴팩트 거래방식 드롭다운 (물리 일반 매물일 때만)
    let methodSelectHtml = '';
    if (!isFreeShare && !isDigital && !isVeh) {
      methodSelectHtml = `
        <select id="method-mini-select" class="method-mini-select" onchange="setTradeMethod(this.value)">
          <option value="direct" ${method === 'direct' ? 'selected' : ''}>🤝 직거래 (⚡1)</option>
          <option value="parcel" ${method === 'parcel' ? 'selected' : ''}>📦 택배 (⚡0)</option>
          <option value="safe" ${method === 'safe' ? 'selected' : ''}>🛡️ 안전결제 (+3.5%)</option>
        </select>
      `;
    }

    const canInspect = !isFreeShare && !isDigital && !l.inspected && activeChat.currentPrice >= 100000;
    const showBarterToggle = !isFreeShare && state.inventory.length > 0;
    const barterDrawerHtml =
      showBarterToggle && activeChat.showBarterDrawer
        ? `<div class="barter-drawer">${barterHtml}</div>`
        : '';

    actions.innerHTML = `
      <div class="quick-chip-bar">${chipList.join('')}</div>
      <form id="chat-input-form" class="chat-input-form">
        <input id="chat-free-input" class="chat-input" type="text" autocomplete="off"
          placeholder="${isFreeShare ? '감사 인사를 남겨보세요!' : `메시지 입력 (예: ${formatWon(mildPrice)} 가능할까요?)`}" />
        <button type="submit" class="chat-send-btn" title="전송">↑</button>
      </form>
      ${barterDrawerHtml}
      <div class="chat-deal-dock">
        ${methodSelectHtml}
        <button class="btn btn-primary btn-sm" style="flex:1;" id="btn-buy-now" ${!canAfford || invFull || needChatFirst ? 'disabled' : ''}>
          ${buyLabel}
        </button>
        ${
          canInspect
            ? `<button class="btn btn-secondary btn-sm" id="btn-inspect-first" title="사기 전에 실물만 먼저 보고 오기">🔍 실물확인</button>`
            : ''
        }
        ${
          showBarterToggle
            ? `<button class="btn btn-outline btn-sm" id="btn-toggle-barter">${activeChat.showBarterDrawer ? '닫기' : '🔄 교환'}</button>`
            : ''
        }
      </div>
    `;

    document.getElementById('btn-buy-now').onclick = executeCashBuy;
    const inspectBtn = document.getElementById('btn-inspect-first');
    if (inspectBtn) inspectBtn.onclick = inspectHighValueListing;
    const toggleBarterBtn = document.getElementById('btn-toggle-barter');
    if (toggleBarterBtn) {
      toggleBarterBtn.onclick = () => {
        activeChat.showBarterDrawer = !activeChat.showBarterDrawer;
        renderChatModal();
      };
    }
    const mildBtn = document.getElementById('btn-nego-mild');
    if (mildBtn) mildBtn.onclick = () => attemptNego(0.15, 'mild');
    const boldBtn = document.getElementById('btn-nego-bold');
    if (boldBtn) boldBtn.onclick = () => attemptNego(0.45, 'bold');
    document.getElementById('chat-input-form').onsubmit = (e) => {
      e.preventDefault();
      const input = document.getElementById('chat-free-input');
      const txt = input.value.trim();
      if (!txt) return;
      input.value = '';
      handleFreeTextChat(txt);
    };
    const bSel = document.getElementById('barter-item-select');
    if (bSel) {
      bSel.onchange = () => {
        activeChat.selectedBarterUid = bSel.value;
        renderChatModal();
      };
    }
    const bBtn = document.getElementById('btn-propose-barter');
    if (bBtn) bBtn.onclick = attemptBarterBuy;
  } else {
    // 판매 채팅방 (일반 판매 vs 🔥 입찰 전쟁!)
    if (activeChat.isBiddingWar && !activeChat.bidBusted) {
      const nextSuccessPct = Math.round(
        clamp(0.68 - activeChat.bidRound * 0.16 + state.stats.nego * 0.03 + state.stats.luck * 0.02, 0.2, 0.85) * 100
      );
      actions.innerHTML = `
        <div class="bidding-banner">
          🔥 채팅 99+ 폭주! 입찰 전쟁 ${activeChat.bidRound + 1}라운드 — 지금 팔거나 더 끌어올리세요!
        </div>
        <button class="btn btn-primary btn-full" id="btn-sell-accept">
          💰 지금 최고가(${formatWon(activeChat.cashOffer)})로 즉시 확정! (⚡1)
        </button>
        <button class="btn btn-dark btn-full" id="btn-bid-push">
          🎰 욕심 더 부리기! 1.45배 경매 콜 (성공률 ${nextSuccessPct}% / 실패 시 반값 폭락!)
        </button>
      `;
      document.getElementById('btn-sell-accept').onclick = acceptSellOffer;
      document.getElementById('btn-bid-push').onclick = pushBiddingWar;
    } else {
      actions.innerHTML = `
        <button class="btn btn-primary btn-full" id="btn-sell-accept">🤝 제안 수락하고 거래 완료 (⚡1)</button>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <button class="btn btn-outline btn-sm" id="btn-sell-counter" ${activeChat.countered ? 'disabled' : ''}>
            🗣️ 조금 더 올려달라고 협상
          </button>
          <button class="btn btn-secondary btn-sm" id="btn-sell-next">
            ⏭️ 끌올 · 다른 구매자 (⚡1)
          </button>
        </div>
      `;
      document.getElementById('btn-sell-accept').onclick = acceptSellOffer;
      document.getElementById('btn-sell-counter').onclick = counterSellOffer;
      document.getElementById('btn-sell-next').onclick = nextBuyerOffer;
    }
  }
}

function closeChatModal() {
  const ctx = activeChat && activeChat.closed ? activeChat.completedContext : null;

  // 💬 거래 채팅방 기록 저장 (채팅 탭에 실제 당근 채팅 목록처럼 쌓임!)
  if (activeChat && (activeChat.mode === 'buy' || activeChat.mode === 'sell') && activeChat.messages.length >= 2) {
    if (!state.chatHistory) state.chatHistory = [];
    const isBuy = activeChat.mode === 'buy';
    const partner = isBuy ? activeChat.listing.persona : activeChat.buyer;
    const item = isBuy ? activeChat.listing : activeChat.invItem;
    const lastMsg = activeChat.messages[activeChat.messages.length - 1]?.text || '';
    const { year, season } = getSeasonInfo(state.day);
    state.chatHistory.unshift({
      id: uid(),
      turnLabel: `Turn ${state.day} · ${year}년차 ${season.icon}${season.name}`,
      partnerName: partner.name,
      partnerAvatar: partner.avatar,
      partnerTemp: isBuy ? activeChat.listing.sellerTemp : activeChat.buyerTemp,
      itemEmoji: item.emoji,
      itemName: item.name,
      statusTag: activeChat.closed ? (isBuy ? '구매/종료' : '판매 완료') : '대화 중',
      lastMsg,
      messages: [...activeChat.messages],
    });
    if (state.chatHistory.length > 25) state.chatHistory.pop();
    saveState();
  }

  activeChat = null;
  document.getElementById('chat-modal').classList.add('hidden');
  renderAll();
  if (ctx) {
    maybeTriggerMidTurnEvent(ctx);
  }
}

// 📌 공식 [동근알림] 채팅방 열기 (연대기 + 공식 알림을 카톡/당근 알림방처럼!)
function openOfficialAlertRoom() {
  if (!state) return;
  state.unreadNotifs = 0;
  saveState();

  const msgs = [...state.feed].reverse().map((f) => ({
    who: f.isHighlight ? 'system' : 'other',
    text: `[${f.dayLabel}] ${f.text}${f.delta ? ` (${f.delta > 0 ? '+' : ''}${formatWon(f.delta)})` : ''}`,
  }));

  activeChat = {
    mode: 'replay',
    title: '동근알림 (공식 연대기)',
    avatar: '🧡',
    temp: '공식',
    sub: `최고 자산 ${formatWon(Math.max(getNetWorth(), state.peakNetWorth || 0))} · 도감 ${state.discoveredIds.length}/${ITEMS_DB.length}`,
    stripText: `📜 나의 동근 연대기 · 총 ${state.tradesCount}회 거래 · 물물교환 ${state.bartersCount}회`,
    messages: msgs.length > 0 ? msgs : [{ who: 'other', text: '아직 도착한 동근알림이 없습니다.' }],
    closed: true,
  };
  renderReplayModal();
  renderAll();
}

// 💬 과거 거래 채팅방 다시보기
function openPastChatRoom(roomId) {
  const room = (state.chatHistory || []).find((r) => r.id === roomId);
  if (!room) return;
  activeChat = {
    mode: 'replay',
    title: room.partnerName,
    avatar: room.partnerAvatar,
    temp: `${room.partnerTemp}°C`,
    sub: `${room.turnLabel} · ${room.statusTag}`,
    stripText: `${room.itemEmoji} ${room.itemName}`,
    messages: room.messages,
    closed: true,
  };
  renderReplayModal();
}

function renderReplayModal() {
  document.getElementById('chat-avatar').textContent = activeChat.avatar;
  document.getElementById('chat-partner-name').textContent = activeChat.title;
  document.getElementById('chat-partner-temp').textContent = activeChat.temp;
  document.getElementById('chat-partner-sub').textContent = activeChat.sub;
  document.getElementById('chat-affinity-bar').classList.add('hidden');
  document.getElementById('chat-item-strip').innerHTML = `<strong>${activeChat.stripText}</strong>`;

  const msgBox = document.getElementById('chat-messages');
  msgBox.innerHTML = activeChat.messages
    .map((m) => `<div class="bubble-row ${m.who}"><div class="bubble">${m.text}</div></div>`)
    .join('');
  msgBox.scrollTop = msgBox.scrollHeight;

  document.getElementById('chat-actions').innerHTML =
    `<button class="btn btn-secondary btn-full" id="btn-chat-done">채팅 목록으로 돌아가기</button>`;
  document.getElementById('btn-chat-done').onclick = closeChatModal;
  document.getElementById('chat-modal').classList.remove('hidden');
}

// 💘 미연시 스타일 채팅 선택지 처리
function pickVnChoice(choiceId) {
  if (!activeChat || activeChat.mode !== 'buy' || activeChat.closed) return;
  const stageChoices = VN_CHAT_STAGES[activeChat.vnStage];
  if (!stageChoices) return;
  const ch = stageChoices.find((c) => c.id === choiceId);
  if (!ch) return;

  const { listing } = activeChat;
  const persona = listing.persona;
  activeChat.chatExchanges = (activeChat.chatExchanges || 0) + 1;

  activeChat.messages.push({ who: 'me', text: ch.myText });

  // 랜덤 변수: 매너온도 50°C 미만이면 난이도별 확률로 타인이 먼저 예약 선점! (튜토리얼 매물 제외)
  const snipeRate = getDifficulty().snipeChance;
  if (state.day > 1 && state.temp < 50 && Math.random() < snipeRate) {
    listing.blocked = true;
    activeChat.closed = true;
    activeChat.messages.push({
      who: 'other',
      text: '앗 죄송해요 ㅠㅠ 방금 다른 분이 먼저 예약금 걸고 예약하셨네요! 다음에 또 거래해요.',
    });
    activeChat.messages.push({
      who: 'system',
      text: '💨 다른 이웃이 먼저 예약해 매물이 마감되었습니다. (매너온도 50°C+ 시 예약 우선권!)',
    });
    pushFeed(`💨 [${listing.name}] 채팅 도중 다른 사람에게 예약 선점당했습니다.`, 'normal');
    saveState();
    renderChatModal();
    renderAll();
    return;
  }

  // 사기꾼에게 날카로운 질문을 던진 경우!
  if (ch.isScamCheck && listing.trait.scamType) {
    activeChat.affinity = clamp(activeChat.affinity - 20, 0, 100);
    activeChat.vnStage += 1;
    activeChat.messages.push({
      who: 'other',
      text: '어... 갑자기 회사에 급한 일이 생겨서요! 영수증은 없고 지금 바로 선입금해주시면 택배 보내드릴게요!!',
    });
    activeChat.messages.push({
      who: 'system',
      text: '🔍 대화로 사기 정황을 포착했습니다!! 선입금 택배는 절대 금물! (안목 +1)',
    });
    state.stats.eye += 1;
    showToast('🔍 채팅으로 사기꾼의 허점을 간파했습니다! (안목 +1)', 'good');
    saveState();
    renderChatModal();
    renderAll();
    return;
  }

  // 성격별 호감도 변화 + 랜덤 기분 변수(어르고 달래면 다 되는 문제 해결!)
  const rawDelta = ch.delta[persona.id] ?? 8;
  const randomMood = randInt(-7, 5);
  const negoAdj = rawDelta > 0 ? Math.round(state.stats.nego * 1.0) : 0;
  const delta = rawDelta + negoAdj + randomMood;
  activeChat.affinity = clamp(activeChat.affinity + delta, 0, 100);
  activeChat.vnStage += 1;

  const replyText =
    randomMood <= -6
      ? '음, 요즘 연락이 너무 많이 와서 좀 피곤하네요. 살 거면 빨리 정해주세요.'
      : ch.replies[persona.id] || '네, 알겠습니다.';
  activeChat.messages.push({ who: 'other', text: replyText });
  activeChat.messages.push({
    who: 'system',
    text: `${delta >= 0 ? '💖' : '💢'} 상대 호감도 ${delta >= 0 ? `+${delta}` : delta}% (현재 ${activeChat.affinity}%)`,
  });

  // 💢 호감도 바닥 → 차단!
  if (activeChat.affinity <= 15) {
    listing.blocked = true;
    activeChat.closed = true;
    state.temp = Number(clamp(state.temp - 1.8, 15, 99).toFixed(1));
    activeChat.messages.push({ who: 'other', text: persona.angryMsg });
    activeChat.messages.push({ who: 'system', text: '🚫 대화 분위기가 험악해져 차단당했습니다! (매너온도 -1.8°C)' });
    pushFeed(`🚫 [${listing.name}] 채팅 중 말실수로 차단당했습니다. (매너온도 -1.8°C)`, 'bad');
  } else if (activeChat.affinity >= 85 && !activeChat.affinityDiscountApplied && activeChat.currentPrice > 100 && Math.random() < 0.7) {
    // 😍 호감도 85%+ 달성 시 확률적으로 14% 호감 할인!
    activeChat.affinityDiscountApplied = true;
    state.negoSuccessCount = (state.negoSuccessCount || 0) + 1;
    const discounted = Math.max(100, roundPrice(activeChat.currentPrice * 0.86));
    activeChat.currentPrice = discounted;
    activeChat.messages.push({
      who: 'other',
      text: `매너가 너무 좋으시네요! 기분 좋게 ${formatWon(discounted)}까지 맞춰드릴게요 😊`,
    });
    activeChat.messages.push({
      who: 'system',
      text: `😍 높은 호감도 보너스! 판매자가 가격을 ${formatWon(discounted)}로 낮춰줬습니다!`,
    });
    triggerFxBanner(`😍 호감 할인!! ${formatWon(discounted)}!`, 'jackpot');
  }

  saveState();
  renderChatModal();
  renderAll();
}

// 한국어 채팅에서 금액 파싱 (예: "3000원", "1.5만", "3천원", "5만원")
function parseKoreanPrice(text) {
  const clean = text.replace(/,/g, '');
  let m = clean.match(/(\d+(?:\.\d+)?)\s*억/);
  if (m) return Math.round(parseFloat(m[1]) * 100000000);
  m = clean.match(/(\d+(?:\.\d+)?)\s*만\s*(\d+)?\s*천?/);
  if (m) {
    const man = parseFloat(m[1]) * 10000;
    const extra = m[2] ? parseInt(m[2], 10) * 1000 : 0;
    return Math.round(man + extra);
  }
  m = clean.match(/(\d+(?:\.\d+)?)\s*천/);
  if (m) return Math.round(parseFloat(m[1]) * 1000);
  m = clean.match(/(\d{3,10})\s*원?/);
  if (m) return parseInt(m[1], 10);
  return null;
}

// ✍️ 실제 유저 자유 채팅 입력 파싱 & 미연시/네고 반응!
function handleFreeTextChat(text) {
  if (!activeChat || activeChat.mode !== 'buy' || activeChat.closed) return;
  activeChat.chatExchanges = (activeChat.chatExchanges || 0) + 1;
  const { listing } = activeChat;
  const persona = listing.persona;

  // 1) 숫자로 가격을 직접 제시한 경우 → 커스텀 네고 처리!
  const customPrice = parseKoreanPrice(text);
  if (customPrice && customPrice >= 100 && customPrice < activeChat.currentPrice) {
    if (activeChat.negoTries >= 2) {
      activeChat.messages.push({ who: 'me', text });
      activeChat.messages.push({ who: 'other', text: '가격 얘기는 아까 충분히 한 것 같아요! 현재 가격으로 결정해 주세요.' });
      renderChatModal();
      return;
    }
    const ratio = (activeChat.currentPrice - customPrice) / activeChat.currentPrice;
    const style = ratio >= 0.3 ? 'bold' : 'mild';
    attemptNego(ratio, style, text, customPrice);
    return;
  }

  activeChat.messages.push({ who: 'me', text });

  // 2) 의도/키워드 분석
  const t = text.toLowerCase();
  if (/영수증|정품|하자|고장|사기|침수|진짜/.test(t)) {
    if (listing.trait.scamType) {
      activeChat.affinity = clamp(activeChat.affinity - 20, 0, 100);
      activeChat.messages.push({
        who: 'other',
        text: '어... 갑자기 급한 일이 생겨서요! 영수증은 없고 지금 선입금만 하시면 택배 보내드릴게요!!',
      });
      activeChat.messages.push({ who: 'system', text: '🔍 직접 질문으로 사기 정황을 간파했습니다!! (안목 +1)' });
      state.stats.eye += 1;
      showToast('🔍 사기꾼 정황 포착! (안목 +1)', 'good');
    } else {
      activeChat.affinity = clamp(activeChat.affinity + 8, 0, 100);
      activeChat.messages.push({ who: 'other', text: '직거래 오셔서 직접 확인하셔도 돼요! 상태는 자신 있습니다 😊' });
    }
  } else if (/반값|공짜|거저|후려/.test(t)) {
    if (activeChat.negoTries < 2) {
      activeChat.messages.pop(); // attemptNego가 다시 넣으므로
      attemptNego(0.45, 'bold', text);
      return;
    }
    activeChat.messages.push({ who: 'other', text: '반값은 좀 너무하시네요 😅' });
  } else if (/네고|깎아|에누리|할인|싸게/.test(t)) {
    if (activeChat.negoTries < 2) {
      activeChat.messages.pop();
      attemptNego(0.15, 'mild', text);
      return;
    }
    activeChat.messages.push({ who: 'other', text: '이미 많이 맞춰드렸어요! 더 이상은 어렵습니다.' });
  } else if (/교환|물물|바꿀/.test(t)) {
    activeChat.messages.push({ who: 'other', text: '물물교환도 괜찮아요! 아래에서 교환할 물건 골라서 제안해 주세요 🧡' });
  } else if (/꺼져|미쳤|비싸네|호구|야 |님아|얼마냐/.test(t)) {
    applyAffinityDelta(-26, '말씀이 너무 무례하시네요. 기분 나빠서 거래 안 할게요.');
  } else if (/커피|음료|간식|선물/.test(t)) {
    const d = { cool: 14, urgent: 18, collector: 14, friendly: 25, stingy: 12 }[persona.id] || 15;
    applyAffinityDelta(d, '아 안 사오셔도 되는데 ㅎㅎ 마음만 감사히 받을게요!');
  } else if (/깔끔|예쁘|좋네|관리|최고|감사|고맙|팬|찾았/.test(t)) {
    const d = { cool: 8, urgent: 12, collector: 24, friendly: 20, stingy: 6 }[persona.id] || 12;
    applyAffinityDelta(d, '감사합니다~ 상태는 진짜 깨끗해요!');
  } else if (/쿨거래|바로|지금|당장|입금|5분/.test(t)) {
    const d = { cool: 24, urgent: 22, collector: 10, friendly: 12, stingy: 14 }[persona.id] || 15;
    applyAffinityDelta(d, '오 좋죠! 바로 거래하시죠.');
  } else if (/학생|자취|가난|사정|ㅠㅠ|ㅜㅜ/.test(t)) {
    const d = { cool: -10, urgent: 16, collector: -12, friendly: 22, stingy: -18 }[persona.id] || 5;
    applyAffinityDelta(d, d >= 0 ? '아이고 고생 많으시네요ㅠ 최대한 맞춰볼게요' : '사정은 알겠는데 가격은 그대로입니다.');
  } else if (/동근이세요|안녕|반갑|어디/.test(t)) {
    applyAffinityDelta(6, '네 안녕하세요! 아직 판매중이에요~');
  } else {
    applyAffinityDelta(4, pick([
      '네 확인했습니다! 어떻게 거래하실래요?',
      '네네~ 시간 맞추고 바로 거래해요!',
      '알겠습니다! 아래에서 거래 방식 정해주세요.',
    ]));
  }

  saveState();
  renderChatModal();
  renderAll();
}

function applyAffinityDelta(delta, replyText) {
  const { listing } = activeChat;
  const persona = listing.persona;
  const negoAdj = delta > 0 ? Math.round(state.stats.nego * 0.8) : 0;
  const finalDelta = delta + negoAdj + randInt(-4, 4);
  activeChat.affinity = clamp(activeChat.affinity + finalDelta, 0, 100);
  activeChat.messages.push({ who: 'other', text: replyText });
  activeChat.messages.push({
    who: 'system',
    text: `${finalDelta >= 0 ? '💖' : '💢'} 상대 호감도 ${finalDelta >= 0 ? `+${finalDelta}` : finalDelta}% (현재 ${activeChat.affinity}%)`,
  });

  if (activeChat.affinity <= 15) {
    listing.blocked = true;
    activeChat.closed = true;
    state.temp = Number(clamp(state.temp - 1.8, 15, 99).toFixed(1));
    activeChat.messages.push({ who: 'other', text: persona.angryMsg });
    activeChat.messages.push({ who: 'system', text: '🚫 대화 분위기가 험악해져 차단당했습니다! (매너온도 -1.8°C)' });
    pushFeed(`🚫 [${listing.name}] 채팅 중 차단당했습니다. (매너온도 -1.8°C)`, 'bad');
  } else if (activeChat.affinity >= 85 && !activeChat.affinityDiscountApplied && activeChat.currentPrice > 100 && Math.random() < 0.7) {
    activeChat.affinityDiscountApplied = true;
    state.negoSuccessCount = (state.negoSuccessCount || 0) + 1;
    const discounted = Math.max(100, roundPrice(activeChat.currentPrice * 0.86));
    activeChat.currentPrice = discounted;
    activeChat.messages.push({
      who: 'other',
      text: `매너가 너무 좋으시네요! 특별히 ${formatWon(discounted)}까지 맞춰드릴게요 😊`,
    });
    activeChat.messages.push({
      who: 'system',
      text: `😍 높은 호감도 보너스! 판매자가 가격을 ${formatWon(discounted)}로 낮춰줬습니다!`,
    });
    triggerFxBanner(`😍 호감 할인!! ${formatWon(discounted)}!`, 'jackpot');
  }
}

function attemptNego(discountRatio, style, customText = null, explicitPrice = null) {
  const { listing } = activeChat;
  const targetPrice = explicitPrice || Math.max(100, roundPrice(activeChat.currentPrice * (1 - discountRatio)));
  activeChat.negoTries += 1;

  activeChat.messages.push({
    who: 'me',
    text:
      customText ||
      (style === 'mild'
        ? `혹시 ${formatWon(targetPrice)} 가능할까요? 바로 갈게요!`
        : `${formatWon(targetPrice)}에 쿨거래 ㄱㄴ? 지금 바로 감`),
  });

  const persona = listing.persona;
  const affBonus = ((activeChat.affinity || 50) - 50) * 0.006;
  const negoPower = state.stats.nego * 0.045 + (state.temp - 36.5) * 0.005 + affBonus;
  const chance = clamp(0.58 + (persona.negoTolerance - discountRatio) * 1.6 + negoPower, 0.08, 0.92);

  if (Math.random() < chance) {
    activeChat.currentPrice = targetPrice;
    state.negoSuccessCount = (state.negoSuccessCount || 0) + 1;
    activeChat.messages.push({ who: 'other', text: persona.acceptMsg });
    activeChat.messages.push({ who: 'system', text: `🎉 네고 성공! 가격이 ${formatWon(targetPrice)}로 내려갔습니다.` });
    if (style === 'bold') {
      triggerFxBanner(`🔥 반값 후려치기 성공!!`, 'jackpot');
    }
  } else if (style === 'bold' && Math.random() < 0.5) {
    listing.blocked = true;
    activeChat.closed = true;
    state.streak = 0;
    state.temp = Number(clamp(state.temp - 1.5, 15, 99).toFixed(1));
    activeChat.messages.push({ who: 'other', text: persona.angryMsg });
    activeChat.messages.push({ who: 'system', text: `🚫 판매자가 극대노해 차단했습니다! (매너온도 -1.5°C, 연승 초기화)` });
    pushFeed(`🚫 [${listing.name}] 반값 후려치기 실패로 차단! (매너온도 -1.5°C)`, 'bad');
    triggerFxBanner(`🚫 극대노 차단!! (-1.5°C)`, 'disaster');
  } else if (Math.random() < 0.45) {
    const mid = roundPrice((activeChat.currentPrice + targetPrice) / 2);
    activeChat.currentPrice = mid;
    activeChat.messages.push({ who: 'other', text: `그건 힘들고... 딱 ${formatWon(mid)}까지만 맞춰드릴게요!` });
  } else {
    activeChat.messages.push({ who: 'other', text: persona.rejectMsg });
  }

  saveState();
  renderChatModal();
  renderAll();
}

// 🔍 고가 매물(10만원+) 구매 전 실물만 먼저 보고 오기 (⚡1)
function inspectHighValueListing() {
  if (!activeChat || activeChat.mode !== 'buy') return;
  if (!consumeEnergy(1)) return;
  const l = activeChat.listing;
  l.inspected = true;

  const spots = MEETUP_SPOTS[state.neighborhoodId] || MEETUP_SPOTS.sillim;
  const spot = pick(spots);
  if (l.trait.scamType) {
    activeChat.messages.push({
      who: 'system',
      text: `🔍 [${spot}]에서 실물을 직접 확인했습니다! 숨겨진 고장·사기 정황을 100% 적발했습니다! (안목 +1)`,
    });
    state.stats.eye += 1;
    showToast('🔍 현장 확인으로 사기 매물 적발! (안목 +1)', 'good');
  } else {
    const exactVal = roundPrice(l.realValue * getTrendMultiplier(l.cat));
    activeChat.messages.push({
      who: 'system',
      text: `🔍 [${spot}]에서 실물 확인 완료! 상태 이상 없음 · 실제 시세 약 ${formatWon(exactVal)}`,
    });
    showToast(`🔍 실물 확인 완료! 실제 가치 약 ${formatWon(exactVal)}`, 'good');
  }
  saveState();
  renderChatModal();
  renderAll();
}

// 🚶 현장 직거래 이동 & 실물 검수 씬 모달!
function openMeetupScene(listing, price) {
  const spots = MEETUP_SPOTS[state.neighborhoodId] || MEETUP_SPOTS.sillim;
  const spot = pick(spots);
  const veh = getCurrentVehicle();

  document.getElementById('meetup-spot').textContent = `📍 ${spot}`;
  document.getElementById('meetup-me-icon').textContent = veh.emoji;
  document.getElementById('meetup-other-icon').textContent = listing.persona.avatar;
  document.getElementById('meetup-item-pill').textContent = `${listing.emoji} ${listing.name} · ${formatWon(price)}`;

  const modal = document.getElementById('meetup-modal');
  const titleEl = document.getElementById('meetup-title');
  const descEl = document.getElementById('meetup-desc');
  const choicesEl = document.getElementById('meetup-choices');

  // 짧은 이동/확인 연출
  titleEl.textContent = `${veh.name}(으)로 약속 장소 이동 중...`;
  descEl.textContent = `${listing.persona.name}님과 만나 물건 상태를 직접 확인하고 있습니다.`;
  choicesEl.innerHTML = '';
  modal.classList.remove('hidden');

  setTimeout(() => {
    const noshowRate = state.temp >= 42 ? listing.persona.noshowRate * 0.5 : listing.persona.noshowRate;
    const roll = Math.random();

    // 1) 노쇼 빌런!
    if (roll < noshowRate) {
      listing.blocked = true;
      titleEl.textContent = '😤 30분째 연락 두절... 노쇼!';
      descEl.textContent = `${spot}에서 30분 기다렸지만 판매자가 읽씹하고 나오지 않았습니다.`;
      choicesEl.innerHTML = `<button class="btn btn-primary btn-full" id="btn-m-ok">비매너 신고하고 돌아가기 (매너 +0.2°C)</button>`;
      document.getElementById('btn-m-ok').onclick = () => {
        state.temp = Number(clamp(state.temp + 0.2, 15, 99).toFixed(1));
        pushFeed(`😤 [${listing.name}] ${spot} 직거래 노쇼 피해! 신고 완료.`, 'bad');
        modal.classList.add('hidden');
        saveState();
        renderAll();
      };
      return;
    }

    // 2) 현장 검수로 침수/하자 사기 적발!
    if (listing.trait.scamType === 'defect') {
      listing.blocked = true;
      state.stats.eye += 1;
      titleEl.textContent = '🛡️ 현장 검수로 숨은 고장 적발!';
      descEl.textContent = `직접 켜보니 화면이 깨지고 침수 흔적이 보인다! 직거래 덕분에 사기를 완벽히 피했습니다! (안목 +1)`;
      choicesEl.innerHTML = `<button class="btn btn-primary btn-full" id="btn-m-ok">안 사고 깔끔히 돌아가기 (안목 +1)</button>`;
      document.getElementById('btn-m-ok').onclick = () => {
        pushFeed(`🛡️ [${listing.name}] 현장 검수로 고장 사기를 피했습니다! (안목 +1)`, 'good', null, true);
        modal.classList.add('hidden');
        saveState();
        renderAll();
      };
      return;
    }

    // 3) 20% 확률: 사진에 없던 미세 기스 발견! (현장 추가 네고 / 그냥 사기 / 취소)
    if (roll < noshowRate + 0.2 && price >= 2000) {
      const cutPrice = Math.max(100, roundPrice(price * 0.85));
      titleEl.textContent = '🔍 사진에 없던 미세 기스 발견!';
      descEl.textContent = `현장에서 꼼꼼히 보니 모서리에 작은 찍힘이 있습니다. 어떻게 할까요?`;
      choicesEl.innerHTML = `
        <button class="btn btn-primary btn-full" id="btn-m-cut">🗣️ 현장에서 ${formatWon(cutPrice)}으로 추가 네고 시도</button>
        <button class="btn btn-outline btn-full" id="btn-m-buy">🤝 그냥 원래 가격(${formatWon(price)})에 구매</button>
        <button class="btn btn-secondary btn-full" id="btn-m-cancel">↩️ 생각과 달라 거래 취소하고 돌아가기</button>
      `;
      document.getElementById('btn-m-cut').onclick = () => {
        modal.classList.add('hidden');
        if (Math.random() < clamp(0.55 + state.stats.nego * 0.05, 0.4, 0.9)) {
          finalizeDirectBuy(listing, cutPrice, 1.0, '현장 추가 네고 성공!');
        } else {
          showToast('판매자가 거절해서 원래 가격에 거래했습니다.');
          finalizeDirectBuy(listing, price, 1.0, '현장 직거래 완료');
        }
      };
      document.getElementById('btn-m-buy').onclick = () => {
        modal.classList.add('hidden');
        finalizeDirectBuy(listing, price, 1.0, '현장 직거래 완료');
      };
      document.getElementById('btn-m-cancel').onclick = () => {
        modal.classList.add('hidden');
        pushFeed(`↩️ [${listing.name}] 현장 실물 확인 후 미세 기스로 거래를 취소했습니다.`, 'normal');
        saveState();
        renderAll();
      };
      return;
    }

    // 4) 18% 확률: 예상보다 훨씬 S급 풀박스!! (가치 +18%)
    if (roll < noshowRate + 0.38) {
      titleEl.textContent = '✨ 실물이 사진보다 훨씬 S급 풀박스!';
      descEl.textContent = `직접 받아보니 영수증에 사은품까지 챙겨주셨다! 실제 가치가 +18% 상승했습니다!`;
      choicesEl.innerHTML = `<button class="btn btn-primary btn-full" id="btn-m-ok">🙌 감사히 구매 확정 (${formatWon(price)})</button>`;
      document.getElementById('btn-m-ok').onclick = () => {
        modal.classList.add('hidden');
        finalizeDirectBuy(listing, price, 1.18, '✨ 현장 S급 풀박스 보너스!');
      };
      return;
    }

    // 5) 14% 확률: 판매자 대신 어머님이 나오심 (간식 덤 + 매너 +0.3°C!)
    if (roll < noshowRate + 0.52) {
      titleEl.textContent = '👵 판매자 대신 어머님이 나오셨다!';
      descEl.textContent = `"아들 대신 나왔어요~ 멀리서 왔으니 귤도 좀 챙겨가세요^^" 따뜻한 정을 느꼈습니다!`;
      choicesEl.innerHTML = `<button class="btn btn-primary btn-full" id="btn-m-ok">🍊 감사히 거래 완료 (매너 +0.3°C)</button>`;
      document.getElementById('btn-m-ok').onclick = () => {
        state.temp = Number(clamp(state.temp + 0.2, 15, 99).toFixed(1));
        modal.classList.add('hidden');
        finalizeDirectBuy(listing, price, 1.05, '👵 어머님 대리 쿨거래');
      };
      return;
    }

    // 6) 기본 깔끔한 쿨거래!
    titleEl.textContent = '🤝 깔끔한 현장 쿨거래 완료!';
    descEl.textContent = `${spot}에서 ${listing.persona.name}님과 기분 좋게 실물 확인 후 거래를 마쳤습니다.`;
    choicesEl.innerHTML = `<button class="btn btn-primary btn-full" id="btn-m-ok">✅ ${formatWon(price)} 결제하고 챙기기</button>`;
    document.getElementById('btn-m-ok').onclick = () => {
      modal.classList.add('hidden');
      finalizeDirectBuy(listing, price, 1.0, '🤝 현장 직거래 완료');
    };
  }, 550);
}

function finalizeDirectBuy(listing, finalPrice, valueMult, noteText) {
  if (state.cash < finalPrice || state.inventory.length >= MAX_INVENTORY) return;
  state.cash -= finalPrice;
  const newItem = convertListingToInventory(listing, finalPrice);
  newItem.realValue = Math.round(newItem.realValue * valueMult);
  state.inventory.push(newItem);
  listing.sold = true;
  state.tradesCount += 1;
  state.temp = Number(clamp(state.temp + 0.1, 15, 99).toFixed(1));
  if (!state.discoveredIds.includes(newItem.id)) state.discoveredIds.push(newItem.id);

  pushFeed(`🤝 [${newItem.emoji} ${newItem.name}] ${noteText} (${formatWon(finalPrice)})`, valueMult > 1 ? 'good' : 'normal', -finalPrice);
  showToast(`🤝 ${newItem.emoji} ${newItem.name} 직거래 완료!`, 'good');
  checkMilestonesAndContacts();
  saveState();
  renderAll();
  maybeTriggerMidTurnEvent(!isVehicleOrRealEstate(listing) ? 'buy_physical' : 'buy_digital');
}

function executeCashBuy() {
  const { listing, currentPrice, tradeMethod } = activeChat;
  const isFreeShare = currentPrice === 0;
  const fee = tradeMethod === 'safe' && !isFreeShare ? Math.max(100, Math.round(currentPrice * 0.035)) : 0;
  const totalCost = currentPrice + fee;
  if (state.cash < totalCost || state.inventory.length >= MAX_INVENTORY) return;
  if ((tradeMethod === 'direct' || isFreeShare) && !consumeEnergy(1)) return;

  // 벽돌/선입금 사기 매물 처리 (직거래/안전결제 시 회피!)
  if (listing.trait.scamType === 'brick') {
    if (tradeMethod === 'direct' || tradeMethod === 'safe') {
      listing.blocked = true;
      activeChat.closed = true;
      state.stats.eye += 1;
      activeChat.messages.push({
        who: 'system',
        text: `🛡️ ${tradeMethod === 'direct' ? '직거래' : '안전결제'}를 요구하자 판매자가 갑자기 글을 삭제하고 도망쳤습니다! 사기 방어 성공! (안목 +1)`,
      });
      pushFeed(`🛡️ [${listing.name}] 선입금 사기꾼을 ${tradeMethod === 'direct' ? '직거래' : '안전결제'}로 완벽히 간파했습니다! (안목 +1)`, 'good');
      showToast('🛡️ 사기 방어 성공! 안목 +1', 'good');
      saveState();
      renderChatModal();
      renderAll();
      return;
    } else {
      state.cash -= totalCost;
      listing.sold = true;
      state.scamCount += 1;
      activeChat.closed = true;
      pushFeed(`😱 [${listing.name}] 선입금 택배 사기 피해! 상자 안에 벽돌만 들어있었습니다...`, 'bad', -totalCost, true);
      addChronicle(`😱 벽돌 사기 피해`, `[${listing.name}] 선입금 택배로 ${formatWon(totalCost)}을 날렸다...`, 'bad');
      saveState();
      closeChatModal();
      openScamResponseModal(listing.name, totalCost, 'brick');
      return;
    }
  }

  // 🚶 실물 직거래(무료나눔 제외)는 현장 직거래 검수 씬으로 이동!
  if (tradeMethod === 'direct' && !isFreeShare) {
    activeChat.closed = true;
    activeChat.messages.push({ who: 'me', text: `네 그럼 약속 장소에서 뵙겠습니다!` });
    saveState();
    closeChatModal();
    openMeetupScene(listing, totalCost);
    return;
  }

  // 온라인 전송 / 택배 / 안전결제 / 무료나눔 즉시 완료
  state.cash -= totalCost;
  const newItem = convertListingToInventory(listing, totalCost);
  state.inventory.push(newItem);
  listing.sold = true;
  state.tradesCount += 1;
  state.temp = Number(clamp(state.temp + 0.1, 15, 99).toFixed(1));
  if (!state.discoveredIds.includes(newItem.id)) state.discoveredIds.push(newItem.id);

  if (listing.trait.scamType === 'defect') {
    state.scamCount += 1;
    pushFeed(`😱 [${listing.name}] 택배 받아서 켜보니 침수·고장 품목이었다!`, 'bad', -totalCost);
    saveState();
    closeChatModal();
    openScamResponseModal(listing.name, totalCost, 'defect');
    return;
  }

  const methodTag =
    currentPrice === 0
      ? '무료나눔'
      : tradeMethod === 'online'
      ? '온라인 전송'
      : tradeMethod === 'parcel'
      ? '택배'
      : '안전결제';
  pushFeed(`🛒 [${newItem.emoji} ${newItem.name}] ${methodTag}로 ${currentPrice === 0 ? '0원 득템!' : `${formatWon(totalCost)}에 구매`}`, 'normal', -totalCost);
  activeChat.messages.push({ who: 'me', text: `거래 감사합니다! 좋은 하루 되세요 😊` });
  activeChat.messages.push({ who: 'system', text: `✅ 거래 완료! 내 창고에서 확인하세요. (매너온도 +0.1°C)` });
  activeChat.closed = true;
  activeChat.completedContext = !isDigitalGift(listing) && !isVehicleOrRealEstate(listing) ? 'buy_physical' : 'buy_digital';
  showToast(`🛒 ${newItem.emoji} ${newItem.name} 획득 완료!`, 'good');

  checkMilestonesAndContacts();
  saveState();
  renderChatModal();
  renderAll();
}

// 사기 피해 후속 대응 모달
function openScamResponseModal(itemName, lostAmount, scamType) {
  document.getElementById('event-badge').textContent = '🚨 사기 피해 발생!';
  document.getElementById('event-title').textContent =
    scamType === 'brick' ? '📦 택배 상자에 벽돌이 들어있다!' : '💧 침수·하자 사기 매물이었다!';
  document.getElementById('event-desc').textContent =
    `[${itemName}] 거래로 ${formatWon(lostAmount)} 피해를 입었습니다. 어떻게 대응할까요?`;

  const choicesEl = document.getElementById('event-choices');
  choicesEl.innerHTML = '';

  const opts = [
    {
      label: '🚔 경찰서 사이버수사대에 정식 신고 (⚡1 · 며칠 뒤 회수 가능)',
      fn: () => {
        if (state.energy > 0) state.energy -= 1;
        state.policeCases.push({
          id: uid(),
          itemName,
          lostAmount,
          resolveDay: state.day + randInt(2, 5),
        });
        pushFeed(`🚔 [${itemName}] 사기 사건을 경찰서에 접수했습니다. 수사 결과를 기다립니다.`, 'event');
        showToast('🚔 경찰서 신고 완료! 며칠 내로 연락이 올 거예요.');
      },
    },
    {
      label: '📞 동근 고객센터 분쟁조정 신청 (일부 보상 시도)',
      fn: () => {
        if (Math.random() < 0.5) {
          const refund = roundPrice(lostAmount * 0.35);
          state.cash += refund;
          pushFeed(`📞 동근 분쟁조정으로 피해액 일부(${formatWon(refund)})를 보상받았습니다.`, 'good', refund);
          showToast(`📞 일부 보상 ${formatWon(refund)} 수령!`, 'good');
        } else {
          pushFeed(`📞 분쟁조정을 신청했지만 판매자가 탈퇴해 보상에 실패했습니다.`, 'bad');
          showToast('보상 처리가 거절되었습니다 😢', 'bad');
        }
      },
    },
    {
      label: '😢 비싼 수업료라 생각하고 교훈을 얻는다 (안목 +1)',
      fn: () => {
        state.stats.eye += 1;
        pushFeed(`👁️ 뼈아픈 사기 경험으로 보는 눈이 날카로워졌습니다. (안목 +1)`, 'event');
        showToast('👁️ 안목 Lv +1 상승!', 'good');
      },
    },
  ];

  opts.forEach((o) => {
    const btn = document.createElement('button');
    btn.className = 'btn btn-outline btn-full';
    btn.textContent = o.label;
    btn.onclick = () => {
      document.getElementById('event-modal').classList.add('hidden');
      o.fn();
      saveState();
      renderAll();
    };
    choicesEl.appendChild(btn);
  });

  document.getElementById('event-modal').classList.remove('hidden');
}

function attemptBarterBuy() {
  const select = document.getElementById('barter-item-select');
  if (!select) return;
  const myItem = state.inventory.find((i) => i.uid === select.value);
  if (!myItem) return;
  if (activeChat.barterTriedUids.includes(myItem.uid)) return;
  if (state.energy < 1) {
    showToast('오늘 체력을 다 썼어요! [다음 날]을 눌러 휴식하세요 🌙', 'bad');
    return;
  }

  const { listing } = activeChat;
  const targetPrice = activeChat.currentPrice;
  const { cashAdd, offeredPower, chance } = calcBarterOffer(myItem, listing, targetPrice);

  activeChat.messages.push({
    who: 'me',
    text:
      cashAdd > 0
        ? `물물교환 챌린지 중인데요! [${myItem.emoji} ${myItem.name}] + 현금 ${formatWon(cashAdd)}으로 교환 가능할까요?`
        : `안녕하세요! 100원 물물교환 챌린지 중인데 [${myItem.emoji} ${myItem.name}]이랑 교환해주실 수 있나요? 🧡`,
  });

  if (Math.random() < chance) {
    state.energy -= 1;
    state.inventory = state.inventory.filter((i) => i.uid !== myItem.uid);
    state.cash -= cashAdd;
    const newItem = convertListingToInventory(listing, offeredPower);
    state.inventory.push(newItem);
    listing.sold = true;
    state.tradesCount += 1;
    state.bartersCount += 1;
    state.temp = Number(clamp(state.temp + 0.2, 15, 99).toFixed(1));
    if (!state.discoveredIds.includes(newItem.id)) state.discoveredIds.push(newItem.id);

    const gain = getItemCurrentValue(newItem) - offeredPower;
    if (gain > state.bestProfit) state.bestProfit = gain;

    pushFeed(`🔄 물물교환 성공! [${myItem.name}] ➔ [${newItem.emoji} ${newItem.name}]`, 'good', gain);
    activeChat.messages.push({ who: 'other', text: `물물교환 챌린지 재밌네요! 응원하는 마음으로 바꿔드릴게요 😄` });
    activeChat.messages.push({ who: 'system', text: `🎉 [${newItem.emoji} ${newItem.name}] 획득! (⚡-1, 매너온도 +0.2°C)` });
    activeChat.closed = true;
    showToast(`🔄 물물교환 대성공! ${newItem.emoji} ${newItem.name}`, 'good');
    checkMilestonesAndContacts();
  } else {
    activeChat.barterTriedUids.push(myItem.uid);
    activeChat.messages.push({ who: 'other', text: `죄송해요, 그 물건은 제가 필요 없어서 패스할게요 ㅠㅠ` });
    activeChat.messages.push({ who: 'system', text: `💡 거절당했지만 체력은 소모되지 않았습니다. 다른 물건이나 네고를 시도해 보세요!` });
    showToast('물물교환 거절됨 (체력 소모 없음)');
  }

  saveState();
  renderChatModal();
  renderAll();
}

function convertListingToInventory(listing, boughtPrice) {
  return {
    uid: uid(),
    id: listing.id,
    name: listing.trait.scamType === 'defect' ? `${listing.name} (고장)` : listing.name,
    emoji: listing.emoji,
    tier: listing.tier,
    cat: listing.cat,
    realValue: listing.realValue,
    boughtPrice,
    polished: !listing.trait.canPolish,
    needsAppraisal: listing.trait.needsAppraisal,
    isGenuineMystery: listing.isGenuineMystery,
    isScam: !!listing.trait.scamType,
    note: listing.trait.scamType === 'defect' ? '💧 하자 있음' : listing.trait.label,
  };
}

// =========================================
// 창고: 부품 세트 조합 · 광택 · 감정 · 판매
// =========================================
function getAvailableCrafts() {
  const ownedIds = state.inventory.map((i) => i.id);
  return CRAFT_RECIPES.filter((rec) => rec.requires.every((reqId) => ownedIds.includes(reqId)));
}

function executeCraft(recipeId) {
  const rec = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!rec) return;

  // 재료 아이템 1개씩 소모
  let totalBought = 0;
  for (const reqId of rec.requires) {
    const idx = state.inventory.findIndex((i) => i.id === reqId);
    if (idx === -1) return;
    totalBought += state.inventory[idx].boughtPrice;
    state.inventory.splice(idx, 1);
  }

  const resTpl = ITEMS_DB.find((x) => x.id === rec.resultId);
  const crafted = {
    uid: uid(),
    id: resTpl.id,
    name: resTpl.name,
    emoji: resTpl.emoji,
    tier: resTpl.tier,
    cat: resTpl.cat,
    realValue: resTpl.baseValue,
    boughtPrice: totalBought,
    polished: true,
    needsAppraisal: false,
    isScam: false,
    note: '🧩 풀세트 완성품',
  };
  state.inventory.push(crafted);
  state.craftsCount += 1;
  if (!state.discoveredIds.includes(crafted.id)) state.discoveredIds.push(crafted.id);

  const profit = getItemCurrentValue(crafted) - totalBought;
  if (profit > state.bestProfit) state.bestProfit = profit;

  pushFeed(`🧩 세트 조합 완성! [${crafted.emoji} ${crafted.name}] (추정가 ${formatWon(getItemCurrentValue(crafted))})`, 'craft', profit, true);
  addChronicle(`🧩 풀세트 조합 완성!`, `[${crafted.emoji} ${crafted.name}]을 조립해 가치를 크게 끌어올렸다.`, 'good');
  showToast(`🧩 ${crafted.emoji} ${crafted.name} 완성! 가치 급상승!`, 'good');
  checkMilestonesAndContacts();
  saveState();
  renderAll();
}

function polishItem(itemUid) {
  const item = state.inventory.find((i) => i.uid === itemUid);
  if (!item || item.polished) return;
  if (!consumeEnergy(1)) return;

  const extra = hasContact('repair_kim') ? 0.14 : 0;
  const boost = rand(1.28 + extra, 1.44 + extra);
  const oldVal = item.realValue;
  item.realValue = Math.round(item.realValue * boost);
  item.polished = true;
  item.note = '✨ 깔끔 손질 완료';

  pushFeed(`✨ [${item.name}] 정성껏 닦아 가치가 +${formatWon(item.realValue - oldVal)} 올랐습니다!`, 'good', item.realValue - oldVal);
  showToast(`✨ ${item.name} 광택 완료!`, 'good');
  saveState();
  renderAll();
}

function appraiseItem(itemUid) {
  const item = state.inventory.find((i) => i.uid === itemUid);
  if (!item || !item.needsAppraisal) return;
  if (!consumeEnergy(1)) return;

  item.needsAppraisal = false;
  if (item.isGenuineMystery) {
    item.note = '💎 진품 인증!';
    const cur = getItemCurrentValue(item);
    pushFeed(`💎 감정 대박!! [${item.name}] 진품 판정 (추정가 ${formatWon(cur)})`, 'good', cur - item.boughtPrice);
    showToast(`💎 진품 대박!! ${formatWon(cur)}`, 'good');
  } else {
    item.note = '💀 가품 판정...';
    pushFeed(`💀 감정 결과 [${item.name}] 가품으로 판명되었습니다...`, 'bad');
    showToast(`💀 아쉽지만 가품이었습니다...`, 'bad');
  }
  checkMilestonesAndContacts();
  saveState();
  renderAll();
}

function setSellAskInput(price) {
  const inp = document.getElementById('sell-ask-input');
  if (inp) inp.value = price;
  if (activeChat) activeChat.askPrice = price;
}

function setSellStyle(style) {
  if (!activeChat) return;
  activeChat.postStyle = style;
  renderChatModal();
}

function toggleSellOption(key, checked) {
  if (!activeChat) return;
  activeChat[key] = checked;
}

function publishSellListing(askPrice) {
  const item = activeChat.invItem;
  const est = getItemCurrentValue(item);
  const ratio = askPrice / Math.max(100, est);
  const copyLv = state.stats.copy || 1;
  const style = activeChat.postStyle || 'aesthetic';
  const allowNego = activeChat.allowNego !== false;
  const allowBarter = activeChat.allowBarter !== false;

  // 촬영·글빨 + 스타일 + 가격제안 여부에 따른 조회수/노챗 확률 계산!
  const copyReduce = copyLv * 0.045 + (style === 'aesthetic' ? 0.08 : style === 'viral' ? 0.14 : 0);
  const noNegoPenalty = allowNego ? 0 : 0.14;
  const baseNoChat = ratio > 1.85 ? 0.8 : ratio > 1.5 ? 0.45 : ratio > 1.25 ? 0.18 : 0;
  const noChatChance = clamp(baseNoChat + noNegoPenalty - copyReduce, 0, 0.88);

  if (Math.random() < noChatChance) {
    activeChat.askPrice = askPrice;
    activeChat.messages.push({
      who: 'system',
      text: `👀 ${formatWon(askPrice)}에 올렸지만 조회수만 찍히고 채팅이 안 옵니다... 가격을 낮추거나 [가격 제안 받기]를 켜보세요!`,
    });
    renderChatModal();
    return;
  }

  const opts = { style, allowNego, allowBarter };
  const offer = createBuyerOffer(item, askPrice, opts);

  // 잘 쓴 글로 입찰 전쟁이나 큰손이 붙으면 촬영·글빨 자연 성장!
  if ((offer.isBiddingWar || offer.whaleHit) && Math.random() < 0.35) {
    state.stats.copy = copyLv + 1;
    showToast(`📸 기가 막힌 판매글! 촬영·글빨 Lv.${state.stats.copy} 상승!`, 'good');
  }

  const optTags = [
    style === 'aesthetic' ? '📸 감성컷' : style === 'viral' ? '🔥 썰풀기' : '📱 기본샷',
    allowNego ? '가격제안 O' : '에눌불가',
    allowBarter ? '교환 O' : '현금만',
  ].join(' · ');

  activeChat = {
    mode: 'sell',
    invItem: item,
    myAskPrice: askPrice,
    sellOpts: opts,
    ...offer,
    countered: false,
    closed: false,
    messages: [
      { who: 'system', text: `[${item.emoji} ${item.name}] ${formatWon(askPrice)} 등록 완료 (${optTags})` },
      { who: 'other', text: offer.openingLine },
    ],
  };
  saveState();
  renderChatModal();
  renderAll();
}

function openSellChat(itemUid) {
  if (isSuspended()) {
    showToast('🚨 매너온도 이용 제한 중! 동네 봉사로 복구하세요.', 'bad');
    return;
  }
  const item = state.inventory.find((i) => i.uid === itemUid);
  if (!item) return;

  const est = getItemCurrentValue(item);
  activeChat = {
    mode: 'sell_setup',
    invItem: item,
    askPrice: Math.max(100, roundPrice(est * 1.05)),
    postStyle: 'aesthetic',
    allowNego: true,
    allowBarter: true,
    closed: false,
    messages: [
      {
        who: 'system',
        text: `[${item.emoji} ${item.name}] 판매글을 꾸미고 가격·교환 옵션을 설정해 올려보세요!`,
      },
    ],
  };

  renderChatModal();
  document.getElementById('chat-modal').classList.remove('hidden');
}

// =========================================
// 💼 동근 알바 & 🏘️ 동네생활 활동
// =========================================
function doAlbaJob(jobId) {
  const job = ALBA_JOBS.find((j) => j.id === jobId);
  if (!job) return;
  if (!state.doneToday) state.doneToday = [];
  if (state.doneToday.includes(`alba_${jobId}`)) {
    showToast('이미 오늘 완료한 알바입니다! 내일 다시 지원할 수 있어요.', 'bad');
    return;
  }
  if (!consumeEnergy(job.energy)) return;
  state.doneToday.push(`alba_${jobId}`);

  let earned = job.pay;
  const jackpotHit = Math.random() < clamp(0.28 + state.stats.luck * 0.04, 0.25, 0.65);
  if (jackpotHit) {
    earned += job.jackpotCash;
  }

  state.cash += earned;
  state.albaCount = (state.albaCount || 0) + 1;
  const tempGain = Math.max(0.1, Number((job.bonusTemp * 0.4).toFixed(1)));
  state.temp = Number(clamp(state.temp + tempGain, 15, 99).toFixed(1));
  if (Math.random() < 0.45) {
    state.stats[job.bonusStat] += 1;
  }

  if (jackpotHit) {
    pushFeed(`💼 [${job.title}] 완료 + 보너스! ${job.jackpotText} (총 +${formatWon(earned)})`, 'good', earned);
    triggerFxBanner(`💼 알바 대박 팁!! +${formatWon(earned)}!`, 'jackpot');
  } else {
    pushFeed(`💼 [${job.title}] 완료! 일당 ${formatWon(earned)} 정산 (매너 +${tempGain}°C)`, 'good', earned);
    showToast(`💼 일당 ${formatWon(earned)} 정산 완료!`, 'good');
  }

  pulseNetWorth();
  checkMilestonesAndContacts();
  saveState();
  renderAll();
  maybeTriggerMidTurnEvent('alba');
}

// 🔔 턴 도중 갑자기 날아오는 동근 긴급 푸시 알림! (상황에 맞는 이벤트만 출현)
function maybeTriggerMidTurnEvent(context = 'sell') {
  if (!state || state.midEventTurn === state.day) return;
  if (Math.random() > 0.3) return;

  const eligible = MID_TURN_EVENTS.filter((ev) => {
    if (ev.id === 'mid_hidden_cash') return context === 'buy_physical';
    if (ev.id === 'mid_ex_chat') return context === 'sell' || state.inventory.length > 0;
    return true;
  });
  if (eligible.length === 0) return;

  state.midEventTurn = state.day;
  const ev = pick(eligible);
  document.getElementById('event-badge').textContent = '🔔 동근 긴급 푸시 알림!';
  document.getElementById('event-title').textContent = ev.title;
  document.getElementById('event-desc').textContent = ev.desc;
  const choicesEl = document.getElementById('event-choices');
  choicesEl.innerHTML = '';

  ev.choices.forEach((ch) => {
    const btn = document.createElement('button');
    btn.className = 'btn btn-outline btn-full';
    btn.textContent = ch.label;
    btn.onclick = () => resolveEvent(ch.effect);
    choicesEl.appendChild(btn);
  });

  document.getElementById('event-modal').classList.remove('hidden');
}

function doCommunityAction(actionId) {
  const act = COMMUNITY_ACTIONS.find((a) => a.id === actionId);
  if (!act) return;
  if (!state.doneToday) state.doneToday = [];
  if (state.doneToday.includes(`comm_${actionId}`)) {
    showToast('이미 오늘 참여한 활동입니다! 내일 다시 참여할 수 있어요.', 'bad');
    return;
  }
  if (!consumeEnergy(act.energy)) return;
  state.doneToday.push(`comm_${actionId}`);

  if (actionId === 'find_pet') {
    const findChance = clamp(0.35 + state.stats.luck * 0.05 + state.stats.eye * 0.03, 0.3, 0.75);
    if (Math.random() < findChance) {
      const reward = roundPrice(Math.max(50000, getNetWorth() * 0.15));
      state.cash += reward;
      state.temp = Number(clamp(state.temp + 2.5, 15, 99).toFixed(1));
      pushFeed(`🐶 실종 강아지를 무사히 찾아주었습니다! 감동한 견주님의 사례금 ${formatWon(reward)} & 매너온도 +2.5°C!`, 'good', reward);
      triggerFxBanner(`🐶 수색 성공!! 사례금 +${formatWon(reward)}!`, 'jackpot');
      pulseNetWorth();
    } else {
      state.temp = Number(clamp(state.temp + 0.8, 15, 99).toFixed(1));
      pushFeed(`🐶 동네를 샅샅이 돌며 수색에 동참했습니다. 이웃들의 응원으로 매너온도 +0.8°C!`, 'event');
      showToast('동네 이웃들이 고마워합니다! (매너 +0.8°C)', 'good');
    }
  } else if (actionId === 'local_club') {
    const statPick = pick(['eye', 'nego', 'luck']);
    const statNames = { eye: '👁️ 안목', nego: '🗣️ 협상력', luck: '🍀 운' };
    state.stats[statPick] += 1;
    state.temp = Number(clamp(state.temp + 1.0, 15, 99).toFixed(1));
    pushFeed(`🏃 동근 동네 모임에서 이웃들과 친해졌습니다! (${statNames[statPick]} +1, 매너 +1.0°C)`, 'event');
    showToast(`${statNames[statPick]} +1 & 매너 +1.0°C!`, 'good');
  } else if (actionId === 'scam_expose') {
    state.stats.eye += 1;
    state.temp = Number(clamp(state.temp + 1.2, 15, 99).toFixed(1));
    pushFeed(`🚨 동네생활에 최신 사기 수법을 정리해 공유했습니다! 베스트 글 등극 (안목 +1, 매너 +1.2°C)`, 'good');
    showToast('🚨 베스트 글 등극! 안목 +1, 매너 +1.2°C', 'good');
  }

  checkMilestonesAndContacts();
  saveState();
  renderAll();
}

function createBuyerOffer(item, myAskPrice = null, opts = {}) {
  const buyer = pick(PERSONAS);
  const buyerTemp = Number(rand(buyer.tempRange[0], buyer.tempRange[1]).toFixed(1));
  const hood = getCurrentNeighborhood();
  const baseVal = getItemCurrentValue(item);
  const ask = myAskPrice || Math.max(100, roundPrice(baseVal * 1.05));
  const askRatio = ask / Math.max(100, baseVal);
  const copyLv = state.stats.copy || 1;
  const style = opts.style || 'aesthetic';
  const allowNego = opts.allowNego !== false;
  const allowBarter = opts.allowBarter !== false;

  // 🔥 채팅 99+ 입찰 전쟁: 10만원 이상 인기 실물 매물 + (품귀/떡상 시세 중이거나 급처가로 던졌을 때만 희소하게 발동!)
  const trendMult = getTrendMultiplier(item.cat);
  const isHotShortage = trendMult >= 1.35; // 품절 대란 / 바이럴 떡상 등 매물 품귀 상태!
  const isEligibleForBid = baseVal >= 100000 && !(item.cat === 'food' && baseVal < 1000000);

  let bidChance = 0;
  if (isEligibleForBid) {
    if (isHotShortage) {
      // 품귀 대란 중이면 높은 확률로 입찰 전쟁!
      const styleBoost = style === 'viral' ? 0.12 : style === 'aesthetic' ? 0.05 : 0;
      bidChance = clamp(0.32 + styleBoost + copyLv * 0.02 + state.stats.luck * 0.015, 0.25, 0.62);
    } else if (askRatio <= 0.88) {
      // 평상시엔 10만원+ 매물을 급처가로 싸게 던졌을 때만 아주 가끔!
      bidChance = clamp(0.08 + (style === 'viral' ? 0.06 : 0) + copyLv * 0.01, 0.05, 0.2);
    }
  }

  if (bidChance > 0 && Math.random() < bidChance) {
    const startBid = Math.max(ask, roundPrice(baseVal * hood.richBonus * (1 + copyLv * 0.03) * rand(1.28, 1.55)));
    return {
      buyer: { name: '🔥 동근 채팅방 (99+명 경쟁 중)', avatar: '🔥', tempRange: [45, 70] },
      buyerTemp: 55.5,
      offerType: 'cash',
      isBiddingWar: true,
      whaleHit: false,
      bidRound: 0,
      bidBusted: false,
      swapTemplate: null,
      cashOffer: startBid,
      offerSummary: `🔥 경매 최고가 ${formatWon(startBid)}`,
      openingLine: isHotShortage
        ? `⚡ 지금 매물 씨가 말라서 채팅이 폭주합니다!! "저요! ${formatWon(startBid)} 드릴게요! 제발 저한테 파세요!!"`
        : `⚡ 초급처 매물에 채팅이 몰렸습니다!! "제가 ${formatWon(startBid)} 더 드릴게요! 지금 바로 갑니다!!"`,
    };
  }

  // 물물교환 가능 옵션을 켠 경우에만 역제안 등장!
  const wantsBarter = allowBarter && Math.random() < (baseVal <= 5000 ? 0.44 : 0.26);
  if (wantsBarter) {
    const candidates = ITEMS_DB.filter(
      (x) => !x.craftedOnly && x.id !== item.id && x.baseValue >= Math.max(200, baseVal * 1.2) && x.baseValue <= Math.max(6000, baseVal * 4.5)
    );
    if (candidates.length > 0) {
      const swapTemplate = pick(candidates);
      return {
        buyer,
        buyerTemp,
        offerType: 'barter',
        isBiddingWar: false,
        whaleHit: false,
        swapTemplate,
        cashOffer: 0,
        offerSummary: `🔄 [${swapTemplate.emoji} ${swapTemplate.name}]과 맞교환`,
        openingLine: `안녕하세요! 물물교환 가능 보고 연락드려요~ [${swapTemplate.emoji} ${swapTemplate.name}]이랑 교환 어떠세요?`,
      };
    }
  }

  // 자연광 감성컷 + 글빨 스탯 + 매너온도 70°C+ 동네 전설 보너스!
  const vvipBonus = (hasContact('vvip_broker') ? 1.12 : 1.0) * (state.temp >= 70 ? 1.08 : 1.0);
  const aestheticBoost = style === 'aesthetic' ? 0.14 : 0;
  const whaleChance = clamp(0.26 + aestheticBoost + copyLv * 0.04 + state.stats.luck * 0.025, 0.25, 0.72);
  const whaleHit = !allowNego || (askRatio >= 1.15 && Math.random() < whaleChance);

  let cashOffer;
  let openingLine;
  if (whaleHit) {
    cashOffer = roundPrice(ask * vvipBonus);
    openingLine = !allowNego
      ? `에눌 불가 확인했습니다! 사진 너무 깔끔하네요. ${formatWon(cashOffer)} 바로 입금할게요!`
      : `사진 보고 반했네요! ${formatWon(cashOffer)} 그대로 쿨거래할게요! 계좌 주세요 😎`;
  } else {
    const statBonus = 1 + state.stats.nego * 0.025 + copyLv * 0.02;
    const moodMult = buyer.id === 'stingy' ? rand(0.76, 0.9) : rand(0.86, 1.04);
    cashOffer = Math.max(100, roundPrice(Math.min(ask, baseVal * hood.richBonus * 1.25) * vvipBonus * statBonus * moodMult));
    openingLine =
      cashOffer < ask
        ? `안녕하세요! 가격 제안 받기 보고 연락드렸어요. 혹시 ${formatWon(cashOffer)} 가능할까요? 바로 갈게요!`
        : `안녕하세요! 올리신 ${formatWon(cashOffer)}에 바로 구매하고 싶습니다.`;
  }

  return {
    buyer,
    buyerTemp,
    offerType: 'cash',
    isBiddingWar: false,
    whaleHit,
    swapTemplate: null,
    cashOffer,
    offerSummary: `💵 현금 ${formatWon(cashOffer)}`,
    openingLine,
  };
}

// 🔥 입찰 전쟁 Push-Your-Luck!
function pushBiddingWar() {
  if (!activeChat || !activeChat.isBiddingWar || activeChat.bidBusted) return;
  const successChance = clamp(
    0.68 - activeChat.bidRound * 0.16 + state.stats.nego * 0.03 + state.stats.luck * 0.02,
    0.2,
    0.85
  );

  activeChat.messages.push({
    who: 'me',
    text: `지금 연락이 너무 많아서요! 혹시 더 높게 부르실 분 계신가요?! 🔥`,
  });

  if (Math.random() < successChance) {
    activeChat.bidRound += 1;
    const newBid = roundPrice(activeChat.cashOffer * rand(1.38, 1.58));
    activeChat.cashOffer = newBid;
    activeChat.offerSummary = `🔥 경매 최고가 ${formatWon(newBid)}`;
    activeChat.messages.push({
      who: 'other',
      text: pick([
        `잠깐만요!! 제가 ${formatWon(newBid)} 부릅니다!! 지금 당장 계좌 쏘겠습니다!!`,
        `아 저 진짜 꼭 필요해요! ${formatWon(newBid)}에 바로 데려갈게요!!`,
        `큰손 등장: ${formatWon(newBid)} 콜! 더 부를 사람 있나요? 😎`,
      ]),
    });
    triggerFxBanner(`🔥 입찰 폭등!! ${formatWon(newBid)}!`, 'jackpot');
  } else {
    // 💥 욕심 부리다 구매자들 전부 이탈! 반값 폭락!
    activeChat.bidBusted = true;
    activeChat.isBiddingWar = false;
    state.streak = 0;
    const crashOffer = Math.max(100, roundPrice(getItemCurrentValue(activeChat.invItem) * 0.55));
    activeChat.cashOffer = crashOffer;
    activeChat.offerSummary = `💀 이탈 후 잔여 제안 ${formatWon(crashOffer)}`;
    activeChat.messages.push({
      who: 'system',
      text: `💥 너무 비싸다며 구매자들이 전부 채팅방을 나갔습니다!! 남은 짠돌이 1명이 ${formatWon(crashOffer)}만 제시합니다...`,
    });
    triggerFxBanner(`💥 입찰 붕괴!! 구매자 이탈!`, 'disaster');
  }

  renderChatModal();
}

function counterSellOffer() {
  if (activeChat.countered) return;
  activeChat.countered = true;

  if (activeChat.offerType === 'barter') {
    const bonusCash = roundPrice(Math.max(500, getItemCurrentValue(activeChat.invItem) * 0.2));
    activeChat.messages.push({ who: 'me', text: `교환 좋은데, 현금 ${formatWon(bonusCash)}만 조금 더 보태주실 수 있나요?` });
    if (Math.random() < clamp(0.45 + state.stats.nego * 0.06, 0.25, 0.85)) {
      activeChat.cashOffer = bonusCash;
      activeChat.offerSummary = `🔄 [${activeChat.swapTemplate.emoji} ${activeChat.swapTemplate.name}] + 💵 ${formatWon(bonusCash)}`;
      activeChat.messages.push({ who: 'other', text: `좋아요! ${formatWon(bonusCash)} 같이 드릴게요!` });
    } else {
      activeChat.messages.push({ who: 'other', text: `현금 추가는 어렵고, 그냥 맞교환만 가능해요 ㅠㅠ` });
    }
  } else {
    const target = roundPrice(activeChat.cashOffer * 1.16);
    activeChat.messages.push({ who: 'me', text: `상태가 정말 좋아서요! ${formatWon(target)}에 맞춰주시면 바로 넘겨드릴게요 😊` });
    if (Math.random() < clamp(0.42 + state.stats.nego * 0.07 + (state.temp - 36.5) * 0.005, 0.2, 0.88)) {
      activeChat.cashOffer = target;
      activeChat.offerSummary = `💵 현금 ${formatWon(target)}`;
      activeChat.messages.push({ who: 'other', text: `알겠습니다! 물건 좋아 보이니 ${formatWon(target)}에 살게요.` });
    } else {
      activeChat.messages.push({ who: 'other', text: `예산 초과라 원래 말씀드린 ${formatWon(activeChat.cashOffer)}까지만 가능해요.` });
    }
  }
  renderChatModal();
}

function nextBuyerOffer() {
  if (!consumeEnergy(1)) return;
  const offer = createBuyerOffer(activeChat.invItem, activeChat.myAskPrice, activeChat.sellOpts || {});
  Object.assign(activeChat, offer, {
    countered: false,
    messages: [
      { who: 'system', text: `글을 끌올했습니다! 새로운 구매자가 연락 왔어요. (⚡-1)` },
      { who: 'other', text: offer.openingLine },
    ],
  });
  saveState();
  renderChatModal();
  renderAll();
}

function acceptSellOffer() {
  if (!consumeEnergy(1)) return;
  const item = activeChat.invItem;
  state.inventory = state.inventory.filter((i) => i.uid !== item.uid);
  state.tradesCount += 1;
  state.sellCount = (state.sellCount || 0) + 1;
  state.temp = Number(clamp(state.temp + 0.2 * getDifficulty().tempGainMult, 15, 99).toFixed(1));

  if (activeChat.offerType === 'barter' && activeChat.swapTemplate) {
    const tpl = activeChat.swapTemplate;
    const newItem = {
      uid: uid(),
      id: tpl.id,
      name: tpl.name,
      emoji: tpl.emoji,
      tier: tpl.tier,
      cat: tpl.cat,
      realValue: Math.round(tpl.baseValue * rand(0.95, 1.12)),
      boughtPrice: item.boughtPrice,
      polished: true,
      needsAppraisal: false,
      isScam: false,
      note: '🔄 역제안 교환',
    };
    state.inventory.push(newItem);
    state.cash += activeChat.cashOffer;
    state.bartersCount += 1;
    if (!state.discoveredIds.includes(newItem.id)) state.discoveredIds.push(newItem.id);

    const profit = getItemCurrentValue(newItem) + activeChat.cashOffer - getItemCurrentValue(item);
    if (profit > state.bestProfit) state.bestProfit = profit;
    if (profit > 0) state.streak = (state.streak || 0) + 1;
    pushFeed(`🔄 역제안 물물교환! [${item.name}] ➔ [${newItem.emoji} ${newItem.name}]`, 'good', profit);
    showToast(`🔄 물물교환 완료! ${newItem.emoji} ${newItem.name}`, 'good');
    pulseNetWorth();
  } else {
    state.cash += activeChat.cashOffer;
    const profit = activeChat.cashOffer - item.boughtPrice;
    if (profit > state.bestProfit) state.bestProfit = profit;
    if (profit > 0) {
      state.streak = (state.streak || 0) + 1;
      if (activeChat.isBiddingWar || profit >= Math.max(10000, item.boughtPrice * 0.8)) {
        triggerFxBanner(`💰 대박 판매!! +${formatWon(profit)}!`, 'jackpot');
        addChronicle(`💰 대박 판매 성사!`, `[${item.emoji} ${item.name}]을 ${formatWon(activeChat.cashOffer)}에 팔아 +${formatWon(profit)} 순수익!`, 'good');
      }
    } else {
      state.streak = 0;
    }
    pushFeed(`💰 [${item.emoji} ${item.name}] ${formatWon(activeChat.cashOffer)}에 판매 완료!`, profit >= 0 ? 'good' : 'normal', profit, profit >= 10000);
    showToast(`💰 ${formatWon(activeChat.cashOffer)} 입금 완료!`, 'good');
    pulseNetWorth();
  }

  activeChat.messages.push({ who: 'me', text: `거래 감사해요~ 매너 평가 남길게요!` });
  activeChat.messages.push({ who: 'system', text: `✅ 거래 완료! (매너온도 +0.5°C)` });
  activeChat.closed = true;
  activeChat.completedContext = 'sell';

  checkMilestonesAndContacts();
  saveState();
  renderChatModal();
  renderAll();
}

// =========================================
// 돌발 이벤트 & 매너온도 복구
// =========================================
function triggerRandomEvent() {
  const pool = RANDOM_EVENTS.filter((ev) => {
    if (ev.requiresItem && state.inventory.length === 0) return false;
    if (ev.requiresJob && state.job !== ev.requiresJob) return false;
    return true;
  });
  const ev = pick(pool);

  document.getElementById('event-badge').textContent = '⚡ 동네 돌발 이벤트';
  document.getElementById('event-title').textContent = ev.title;
  document.getElementById('event-desc').textContent = ev.desc;
  const choicesEl = document.getElementById('event-choices');
  choicesEl.innerHTML = '';

  ev.choices.forEach((ch) => {
    const btn = document.createElement('button');
    btn.className = 'btn btn-outline btn-full';
    btn.textContent = ch.label;
    btn.onclick = () => resolveEvent(ch.effect);
    choicesEl.appendChild(btn);
  });

  document.getElementById('event-modal').classList.remove('hidden');
}

function resolveEvent(effect) {
  document.getElementById('event-modal').classList.add('hidden');
  const hood = getCurrentNeighborhood();

  switch (effect) {
    case 'free_item': {
      if (state.inventory.length >= MAX_INVENTORY) {
        showToast('창고가 가득 차서 무료나눔을 못 챙겼어요!', 'bad');
        break;
      }
      state.energy = Math.max(0, state.energy - 1);
      const gift = pick(ITEMS_DB.filter((i) => !i.craftedOnly && i.tier <= Math.min(3, hood.maxTier)));
      state.inventory.push({
        uid: uid(),
        id: gift.id,
        name: gift.name,
        emoji: gift.emoji,
        tier: gift.tier,
        cat: gift.cat,
        realValue: gift.baseValue,
        boughtPrice: 0,
        polished: true,
        needsAppraisal: false,
        isScam: false,
        note: '🎁 무료나눔',
      });
      if (!state.discoveredIds.includes(gift.id)) state.discoveredIds.push(gift.id);
      pushFeed(`🎁 선착순 무료나눔 대성공! [${gift.emoji} ${gift.name}] 공짜 득템!`, 'good', gift.baseValue);
      showToast(`🎁 무료나눔 득템! ${gift.emoji} ${gift.name}`, 'good');
      break;
    }
    case 'free_chat': {
      if (Math.random() < 0.45 && state.inventory.length < MAX_INVENTORY) {
        const gift = pick(ITEMS_DB.filter((i) => i.tier === 1));
        state.inventory.push({
          uid: uid(),
          id: gift.id,
          name: gift.name,
          emoji: gift.emoji,
          tier: gift.tier,
          cat: gift.cat,
          realValue: gift.baseValue,
          boughtPrice: 0,
          polished: true,
          needsAppraisal: false,
          isScam: false,
          note: '🎁 무료나눔',
        });
        pushFeed(`🎁 예약 성공으로 [${gift.emoji} ${gift.name}] 나눔 받았습니다!`, 'good', gift.baseValue);
      } else {
        pushFeed(`🎁 무료나눔 예약이 1초 차이로 마감되었습니다.`, 'normal');
      }
      break;
    }
    case 'youtuber_swap': {
      const lowest = [...state.inventory].sort((a, b) => a.realValue - b.realValue)[0];
      state.inventory = state.inventory.filter((i) => i.uid !== lowest.uid);
      const jackpot = Math.random() < clamp(0.62 + state.stats.luck * 0.04, 0.5, 0.9);
      let newTpl;
      if (jackpot) {
        const higher = ITEMS_DB.filter(
          (i) => !i.craftedOnly && i.baseValue >= Math.max(4000, lowest.realValue * 2) && i.baseValue <= Math.max(80000, lowest.realValue * 10)
        );
        newTpl = higher.length > 0 ? pick(higher) : ITEMS_DB[6];
      } else {
        newTpl = ITEMS_DB[1];
      }
      state.inventory.push({
        uid: uid(),
        id: newTpl.id,
        name: newTpl.name,
        emoji: newTpl.emoji,
        tier: newTpl.tier,
        cat: newTpl.cat,
        realValue: newTpl.baseValue,
        boughtPrice: lowest.boughtPrice,
        polished: true,
        needsAppraisal: false,
        isScam: false,
        note: '🎥 유튜버 박스',
      });
      state.bartersCount += 1;
      if (!state.discoveredIds.includes(newTpl.id)) state.discoveredIds.push(newTpl.id);
      pushFeed(`🎥 유튜버 교환! [${lowest.name}] ➔ [${newTpl.emoji} ${newTpl.name}]`, jackpot ? 'good' : 'bad', newTpl.baseValue - lowest.realValue);
      break;
    }
    case 'youtuber_tip':
      state.stats.nego += 1;
      pushFeed('🎥 유튜버에게 물물교환 화술을 배웠습니다. (협상력 +1)', 'event');
      break;
    case 'acq_cool':
      state.temp = Number(clamp(state.temp + 1.2, 15, 99).toFixed(1));
      state.stats.nego += 1;
      pushFeed('😳 전 직장 팀장님과 쿨하게 동근 거래! (매너 +1.2°C, 협상 +1)', 'good');
      break;
    case 'acq_run':
      state.energy = Math.max(0, state.energy - 1);
      pushFeed('😳 아는 사람 눈을 피해 빛의 속도로 도망쳤습니다. (체력 -1)', 'normal');
      break;
    case 'secret_deal': {
      state.energy = Math.max(0, state.energy - 1);
      const pool = ITEMS_DB.filter((i) => !i.craftedOnly && i.tier >= hood.minTier && i.tier <= hood.maxTier);
      const item = pick(pool);
      const halfPrice = roundPrice(item.baseValue * 0.5);
      if (state.cash >= halfPrice && state.inventory.length < MAX_INVENTORY) {
        state.cash -= halfPrice;
        state.inventory.push({
          uid: uid(),
          id: item.id,
          name: item.name,
          emoji: item.emoji,
          tier: item.tier,
          cat: item.cat,
          realValue: item.baseValue,
          boughtPrice: halfPrice,
          polished: true,
          needsAppraisal: false,
          isScam: false,
          note: '🤫 비밀 반값 득템',
        });
        pushFeed(`🤫 "와이프 몰래 급처" [${item.emoji} ${item.name}] 반값(${formatWon(halfPrice)})에 낚아챘습니다!`, 'good', item.baseValue - halfPrice);
      } else {
        pushFeed(`🤫 비밀 반값 급매였지만 현금이나 창고가 부족해 놓쳤습니다!`, 'normal');
      }
      break;
    }
    case 'secret_skip':
      state.stats.eye += 1;
      pushFeed('🤫 수상한 제안을 거절하고 신중함을 길렀습니다. (안목 +1)', 'event');
      break;
    case 'noshow_report':
      state.temp = Number(clamp(state.temp + 0.8, 15, 99).toFixed(1));
      pushFeed('😤 노쇼 빌런을 침착하게 신고했습니다. (매너온도 +0.8°C)', 'event');
      break;
    case 'noshow_scan':
      state.energy = Math.max(0, state.energy - 1);
      state.stats.eye += 1;
      pushFeed('👁️ 기다리며 주변 매물을 스캔해 안목이 올랐습니다. (안목 +1)', 'event');
      break;
    case 'gift_coffee': {
      state.temp = Number(clamp(state.temp + 1.0, 15, 99).toFixed(1));
      const coffee = ITEMS_DB.find((i) => i.id === 'coffee');
      if (state.inventory.length < MAX_INVENTORY) {
        state.inventory.push({
          uid: uid(),
          id: coffee.id,
          name: coffee.name,
          emoji: coffee.emoji,
          tier: coffee.tier,
          cat: coffee.cat,
          realValue: coffee.baseValue,
          boughtPrice: 0,
          polished: true,
          needsAppraisal: false,
          isScam: false,
          note: '🧡 이웃 선물',
        });
      } else {
        state.cash += 4500;
      }
      pushFeed('🧡 따뜻한 동네 이웃에게 스벅 아아 기프티콘을 선물받았습니다!', 'good', 4500);
      break;
    }
    case 'refuse_kindly':
      state.temp = Number(clamp(state.temp + 2.5, 15, 99).toFixed(1));
      pushFeed('🧡 따뜻한 사양으로 동네 미담의 주인공이 되었습니다! (매너 +2.5°C)', 'good');
      break;
    case 'flea_search': {
      state.stats.eye += 1;
      const bonus = roundPrice(Math.max(2000, getNetWorth() * 0.08));
      state.cash += bonus;
      pushFeed(`🎪 동네 플리마켓 보물찾기! 안목 +1 & ${formatWon(bonus)} 획득`, 'good', bonus);
      break;
    }
    case 'flea_talk':
      state.stats.nego += 1;
      state.stats.luck += 1;
      pushFeed('🎪 플리마켓 상인들과 노하우를 교류했습니다. (협상 +1, 운 +1)', 'good');
      break;
    case 'study_scam':
      state.stats.eye += 2;
      pushFeed('🚨 사기 수법을 완벽히 숙지했습니다. (안목 +2)', 'good');
      break;
    case 'warn_neighbors':
      state.temp = Number(clamp(state.temp + 1.5, 15, 99).toFixed(1));
      pushFeed('🚨 동네생활에 사기 주의보를 공유했습니다. (매너온도 +1.5°C)', 'good');
      break;
    // 🏢 직장 · 🚚 이사 랜덤 인생 이벤트 처리
    case 'work_gift_take': {
      const pool = ITEMS_DB.filter((i) => !i.craftedOnly && i.tier >= 2 && i.tier <= 3);
      const gift = pick(pool);
      if (state.inventory.length < MAX_INVENTORY) {
        state.inventory.push({
          uid: uid(),
          id: gift.id,
          name: `${gift.name} (미개봉)`,
          emoji: gift.emoji,
          tier: gift.tier,
          cat: gift.cat,
          realValue: Math.round(gift.baseValue * 1.15),
          boughtPrice: 0,
          polished: true,
          needsAppraisal: false,
          isScam: false,
          note: '🏢 회사 창립기념품',
        });
        if (!state.discoveredIds.includes(gift.id)) state.discoveredIds.push(gift.id);
        pushFeed(`🏢 회사 창립기념품 [${gift.emoji} ${gift.name}] 공짜 득템! 바로 동근 각!`, 'good', gift.baseValue);
        triggerFxBanner(`🏢 회사 선물 득템!! ${gift.emoji}`, 'jackpot');
      } else {
        state.cash += gift.baseValue;
        pushFeed(`🏢 창고가 가득 차서 회사 선물을 동료에게 ${formatWon(gift.baseValue)}에 넘겼습니다!`, 'good', gift.baseValue);
      }
      break;
    }
    case 'work_gift_cash': {
      const cash = roundPrice(Math.max(50000, getNetWorth() * 0.15));
      state.cash += cash;
      pushFeed(`🏢 회사 창립기념품을 동기에게 쿨거래 처분! (+${formatWon(cash)})`, 'good', cash);
      pulseNetWorth();
      break;
    }
    case 'work_overtime_yes': {
      state.energy = Math.max(0, state.energy - 1);
      const bonus = roundPrice(Math.max(40000, getNetWorth() * 0.12));
      state.cash += bonus;
      pushFeed(`💻 야근 투혼으로 특별 수당 ${formatWon(bonus)} 입금! (체력 -1)`, 'good', bonus);
      pulseNetWorth();
      break;
    }
    case 'work_overtime_no':
      state.stats.nego += 1;
      pushFeed('💻 정시 칼퇴 사수! 동근 거래에 집중하며 협상력이 올랐습니다. (협상 +1)', 'event');
      break;
    case 'go_fulltime':
      state.job = '전업 동근러';
      state.maxEnergy += 1;
      state.energy = state.maxEnergy;
      pushFeed('🔥 사표 제출! [🧡 전업 동근러]로 전향했습니다! 매일 최대 체력 +1 영구 증가!', 'event', null, true);
      addChronicle('🔥 전업 동근러 선언!', '직장에 사표를 던지고 중고거래 전업의 길로 들어섰다 (최대 체력 +1).', 'event');
      triggerFxBanner('🔥 전업 동근러 선언!! (체력 +1)', 'jackpot');
      break;
    case 'keep_job': {
      state.stats.eye += 1;
      const salary = 80000;
      state.cash += salary;
      pushFeed(`🏢 직장 병행을 선택했습니다. 소소한 월급 보너스 +${formatWon(salary)} & 안목 +1`, 'good', salary);
      break;
    }
    case 'move_upgrade': {
      const curIdx = NEIGHBORHOODS.findIndex((h) => h.id === state.neighborhoodId);
      const nextHood = NEIGHBORHOODS[Math.min(NEIGHBORHOODS.length - 1, curIdx + 1)];
      if (nextHood && nextHood.id !== state.neighborhoodId) {
        state.neighborhoodId = nextHood.id;
        generateListings();
        pushFeed(`🚚 룸메이트 찬스로 [${nextHood.badge} ${nextHood.name}]에 조기 입성했습니다!!`, 'event');
        triggerFxBanner(`🚚 ${nextHood.name} 깜짝 이사!!`, 'jackpot');
      } else {
        const bonus = 100000;
        state.cash += bonus;
        pushFeed(`🚚 이미 최고급 동네라 이사 지원금 ${formatWon(bonus)}을 챙겼습니다!`, 'good', bonus);
      }
      break;
    }
    case 'move_stay': {
      const bonus = roundPrice(Math.max(30000, getNetWorth() * 0.08));
      state.cash += bonus;
      pushFeed(`🚚 현재 동네에 남기로 하고 친구에게 축하금 ${formatWon(bonus)}을 받았습니다!`, 'good', bonus);
      break;
    }
    // 🔔 턴 도중 돌발 푸시 이벤트 처리
    case 'mid_return_cash': {
      state.temp = Number(clamp(state.temp + 4.0, 15, 99).toFixed(1));
      if (Math.random() < 0.65) {
        const thanks = 100000;
        state.cash += thanks;
        pushFeed(`😇 비상금 5만원을 돌려줬더니 감동한 판매자가 사례금 ${formatWon(thanks)}을 보냈습니다! (매너 +4.0°C)`, 'good', thanks);
        triggerFxBanner(`😇 천사 등극!! 사례금 +${formatWon(thanks)}!`, 'jackpot');
      } else {
        pushFeed(`😇 비상금 5만원을 정직하게 돌려줬습니다. 동네에 미담이 퍼집니다! (매너 +4.0°C)`, 'good');
        showToast('😇 매너온도 +4.0°C 대폭 상승!', 'good');
      }
      break;
    }
    case 'mid_keep_cash': {
      state.cash += 50000;
      state.temp = Number(clamp(state.temp - 5.0, 15, 99).toFixed(1));
      pushFeed(`😈 비상금 50,000원을 모른 척 챙겼습니다... 찝찝한 소문이 돌며 매너온도 -5.0°C!`, 'bad', 50000);
      triggerFxBanner(`😈 양심 팔고 +50,000원 (-5.0°C)`, 'disaster');
      break;
    }
    case 'mid_ex_cool': {
      state.stats.nego += 1;
      state.temp = Number(clamp(state.temp + 1.0, 15, 99).toFixed(1));
      pushFeed(`😎 전 애인에게 쿨하게 대처해 멘탈 승리! (협상 +1, 매너 +1.0°C)`, 'event');
      break;
    }
    case 'mid_ex_bold': {
      if (Math.random() < 0.5) {
        const cash = roundPrice(Math.max(40000, getNetWorth() * 0.2));
        state.cash += cash;
        pushFeed(`💸 전 애인이 자존심 상한다며 진짜로 ${formatWon(cash)}을 입금하고 사갔습니다!! ㅋㅋㅋ`, 'good', cash);
        triggerFxBanner(`💸 전 애인 쿨거래!! +${formatWon(cash)}!`, 'jackpot');
      } else {
        state.temp = Number(clamp(state.temp - 1.5, 15, 99).toFixed(1));
        pushFeed(`💔 전 애인이 욕을 한 바가지 남기고 차단했습니다... (매너 -1.5°C)`, 'bad');
        triggerFxBanner(`💔 전 애인에게 차단당함 (-1.5°C)`, 'disaster');
      }
      break;
    }
    case 'mid_viral_thanks': {
      state.temp = Number(clamp(state.temp + 2.5, 15, 99).toFixed(1));
      state.stats.luck += 1;
      pushFeed(`📸 동네생활 인기글 등극! 정중한 감사 댓글로 매너 +2.5°C, 운 +1`, 'good');
      break;
    }
    case 'mid_viral_promo': {
      const tip = roundPrice(Math.max(30000, getNetWorth() * 0.1));
      state.cash += tip;
      state.stats.nego += 1;
      pushFeed(`📢 인기글 화력으로 동네 단골들이 몰려 ${formatWon(tip)} 보너스 수익 & 협상 +1!`, 'good', tip);
      break;
    }
    default:
      pushFeed('조용히 지나갔습니다.', 'normal');
  }

  checkMilestonesAndContacts();
  saveState();
  renderAll();
}

function recoverMannerTemp() {
  if (!consumeEnergy(2)) return;
  state.temp = Number(clamp(state.temp + 4.5, 15, 99).toFixed(1));
  pushFeed('🧹 동네 청소 봉사와 정중한 사과로 매너온도를 회복했습니다! (+4.5°C)', 'good');
  showToast('😊 매너온도 복구 완료! 다시 거래할 수 있습니다.', 'good');
  saveState();
  renderAll();
}

function trainStat(statKey) {
  if (!consumeEnergy(1)) return;
  state.stats[statKey] = (state.stats[statKey] || 1) + 1;
  state.trainCount = (state.trainCount || 0) + 1;
  const names = { eye: '👁️ 안목', nego: '🗣️ 협상력', copy: '📸 촬영·글빨', luck: '🍀 운' };
  pushFeed(`📚 훈련 완료! ${names[statKey]} Lv.${state.stats[statKey]} 달성`, 'event');
  showToast(`${names[statKey]} Lv.${state.stats[statKey]}!`, 'good');
  checkMilestonesAndContacts();
  saveState();
  renderAll();
}

function getVehicleCost(v) {
  return v.price === 0 ? 0 : roundPrice(v.price * getDifficulty().vehicleCostMult);
}

function buyVehicle(vid) {
  const v = VEHICLES_DB.find((x) => x.id === vid);
  if (!v) return;
  const cur = getCurrentVehicle();
  if (v.maxEnergy <= cur.maxEnergy) return;
  const cost = getVehicleCost(v);
  if (state.cash < cost) {
    showToast(`현금 ${formatWon(cost)}이 필요합니다!`, 'bad');
    return;
  }
  state.cash -= cost;
  state.vehicleId = v.id;
  const jobBonus = state.job === '전업 동근러' ? 1 : 0;
  const easyBonus = getDifficulty().id === 'easy' ? 1 : 0;
  state.maxEnergy = v.maxEnergy + jobBonus + easyBonus;
  state.energy = Math.min(state.maxEnergy, state.energy + 1);
  pushFeed(`🚲 [${v.emoji} ${v.name}] 구매! 하루 최대 체력이 ⚡${state.maxEnergy}칸으로 늘어났습니다!`, 'good', -cost, true);
  addChronicle(`🚲 ${v.name} 장만!`, `하루 최대 행동력이 ⚡${state.maxEnergy}칸으로 확장되었다.`, 'good');
  triggerFxBanner(`🚲 ${v.name} 구매! 체력 ⚡${state.maxEnergy}!`, 'jackpot');
  saveState();
  renderAll();
}

function moveNeighborhood(hoodId) {
  const hood = NEIGHBORHOODS.find((h) => h.id === hoodId);
  if (!hood || getNetWorth() < hood.unlockNetWorth) return;
  state.neighborhoodId = hood.id;
  generateListings();
  pushFeed(`🚚 [${hood.name}]으로 활동 동네를 옮겼습니다! 더 큰 매물이 올라옵니다.`, 'event', null, true);
  addChronicle(`🚚 ${hood.name} 이사`, `더 큰 매물이 거래되는 [${hood.badge} ${hood.name}]으로 활동 무대를 넓혔다.`, 'event');
  showToast(`🚚 ${hood.name} 도착!`, 'good');
  saveState();
  renderAll();
}

// 챌린지 종료 리포트 (완주 시 명예의 전당 자동 스냅샷 저장 + 캐릭터 슬롯 유지!)
function openEndChallengeModal(isPeriodEnd = false) {
  const nw = getNetWorth();
  const rankObj = FINAL_RANKS.find((r) => nw >= r.min) || FINAL_RANKS[FINAL_RANKS.length - 1];
  const mult = (nw / state.startBase).toFixed(1);
  const { year, season, seasonDay } = getSeasonInfo(state.day);

  // 기간 완주 시 자동으로 명예의 전당에 공식 스냅샷 저장 (슬롯은 지우지 않음!)
  if (isPeriodEnd) {
    saveHof(nw, rankObj.rank, state.maxTurns || state.day);
  }

  document.getElementById('summary-rank-badge').textContent = rankObj.rank;
  document.getElementById('summary-title').textContent = isPeriodEnd
    ? `🎉 ${state.maxTurns}턴 완주! — ${rankObj.title}`
    : `동근마켓 결산 — ${rankObj.title}`;
  document.getElementById('summary-desc').textContent = isPeriodEnd
    ? `${rankObj.desc} (공식 기록이 명예의 전당에 저장되었으며, 이 캐릭터로 계속 플레이할 수 있습니다!)`
    : rankObj.desc;
  document.getElementById('sum-networth').textContent = formatWon(nw);
  document.getElementById('sum-mult').textContent = `×${Number(mult).toLocaleString()}`;
  document.getElementById('sum-days').textContent = `${Math.min(state.day, state.maxTurns || state.day)}턴 (${year}년차 ${season.name} ${seasonDay}일)`;
  document.getElementById('sum-temp').textContent = `${state.temp.toFixed(1)}°C`;
  document.getElementById('sum-trades').textContent = `${state.tradesCount} / ${state.bartersCount} / ${state.craftsCount}`;
  document.getElementById('sum-scam').textContent = `${state.scamCount}회 / ${state.recoveredCount}회`;
  document.getElementById('sum-collection').textContent = `${state.discoveredIds.length} / ${ITEMS_DB.length}`;

  const recapBox = document.getElementById('summary-recap');
  const chList = (state.chronicle || []).slice(0, 6);
  recapBox.innerHTML =
    chList.length > 0
      ? `<strong>📜 이번 일지 연대기 하이라이트</strong>` +
        chList.map((c) => `<div>• <b>${c.label}</b> — ${c.title}: ${c.detail}</div>`).join('')
      : '<strong>📜 연대기 기록 없음</strong>';

  const cancelBtn = document.getElementById('btn-cancel-end');
  cancelBtn.textContent = isPeriodEnd ? '🔥 기간 연장해서 계속하기' : '계속 거래하기';
  cancelBtn.dataset.periodEnd = isPeriodEnd ? '1' : '0';

  document.getElementById('summary-modal').classList.remove('hidden');
}

// =========================================
// UI 렌더링
// =========================================
function getTempFace(temp) {
  if (temp >= 65) return '🔥';
  if (temp >= 50) return '🤩';
  if (temp >= 40) return '😄';
  if (temp >= 35) return '😊';
  if (temp >= 30) return '😐';
  return '🥶';
}

function renderAll() {
  if (!state) return;

  const hood = getCurrentNeighborhood();
  const nw = getNetWorth();
  const invTotal = state.inventory.reduce((s, it) => s + getItemCurrentValue(it), 0);
  const mult = nw / state.startBase;
  const phase = getCurrentPhase(nw);
  const { year, season } = getSeasonInfo(state.day);
  const peak = Math.max(nw, state.peakNetWorth || nw);

  // 상단 2줄 헤더
  document.getElementById('hdr-turn').textContent =
    state.maxTurns && !state.extended ? `Turn ${state.day} / ${state.maxTurns}` : `Turn ${state.day}`;
  document.getElementById('hdr-hood-badge').textContent = hood.badge;
  document.getElementById('hdr-hood-name').textContent = hood.name;
  document.getElementById('hdr-energy').textContent = `${state.energy}/${state.maxEnergy}`;
  document.getElementById('hdr-temp').textContent = `${state.temp.toFixed(1)}°C`;
  document.getElementById('hdr-temp-face').textContent = getTempFace(state.temp);
  document.getElementById('hdr-temp-pill').classList.toggle('danger', isSuspended());

  document.getElementById('stat-networth').textContent = formatWon(nw);
  document.getElementById('hud-mult').textContent = `×${mult >= 100 ? Math.round(mult).toLocaleString() : mult.toFixed(1)}`;
  document.getElementById('stat-cash').textContent = formatWon(state.cash);
  document.getElementById('stat-inv-val').textContent = formatWon(invTotal);
  document.getElementById('inv-count-head').textContent = state.inventory.length;
  document.getElementById('suspend-banner').classList.toggle('hidden', !isSuspended());

  // 홈 시세 배너
  document.getElementById('trend-badge').textContent = state.trend.badge;
  document.getElementById('trend-title').textContent = state.trend.title;
  document.getElementById('season-hint').textContent = `${year}년차 ${season.icon}${season.name} · ${season.desc}`;

  // 나의 동근 프로필 & KPI
  document.getElementById('hud-phase').textContent = phase.name;
  document.getElementById('hud-job').textContent = state.job === '전업 동근러' ? '🧡 전업 동근러' : '🏢 직장인';
  document.getElementById('hud-diff').textContent = getDifficulty().label;
  document.getElementById('my-date-label').textContent = `${year}년차 ${season.icon}${season.name} · ${hood.name}`;
  document.getElementById('my-peak-label').textContent = `최고 ${formatWon(peak)}`;
  document.getElementById('kpi-best-profit').textContent = `+${formatWon(state.bestProfit || 0)}`;
  document.getElementById('kpi-trades').textContent = `${state.tradesCount}회`;
  document.getElementById('kpi-barters').textContent = `${state.bartersCount}회`;
  document.getElementById('kpi-collection').textContent = `${state.discoveredIds.length} / ${ITEMS_DB.length}`;

  // 매너온도 티어 & 이동수단 렌더링
  const mTier = getMannerTier(state.temp);
  const nextTier = getNextMannerTier(state.temp);
  document.getElementById('manner-tier-name').textContent = `${mTier.face} ${mTier.name} (${state.temp.toFixed(1)}°C)`;
  document.getElementById('manner-next-hint').textContent = nextTier ? `다음 등급: ${nextTier.min}°C (${nextTier.name})` : '최고 등급 달성!';
  document.getElementById('manner-tier-perk').textContent = mTier.perk;

  const curVeh = getCurrentVehicle();
  document.getElementById('vehicle-list').innerHTML = VEHICLES_DB.map((v) => {
    const owned = curVeh.maxEnergy >= v.maxEnergy;
    const isCurrent = curVeh.id === v.id;
    const cost = getVehicleCost(v);
    const canBuy = !owned && state.cash >= cost;
    return `
      <div class="hood-card ${isCurrent ? 'active' : ''}">
        <div class="hood-info">
          <strong>${v.emoji} ${v.name} ${isCurrent ? '(사용 중)' : ''}</strong>
          <p>${v.desc}</p>
        </div>
        <div>
          ${
            owned
              ? `<span class="trait-chip good">${isCurrent ? '장착 중' : '보유'}</span>`
              : `<button class="btn btn-sm ${canBuy ? 'btn-primary' : 'btn-secondary'}" ${!canBuy ? 'disabled' : ''} onclick="buyVehicle('${v.id}')">${formatWon(cost)}</button>`
          }
        </div>
      </div>
    `;
  }).join('');

  // 스탯 & 경찰서
  const copyLv = state.stats.copy || 1;
  document.getElementById('train-eye-lv').textContent = `Lv.${state.stats.eye}`;
  document.getElementById('train-nego-lv').textContent = `Lv.${state.stats.nego}`;
  document.getElementById('train-copy-lv').textContent = `Lv.${copyLv}`;
  document.getElementById('train-luck-lv').textContent = `Lv.${state.stats.luck}`;

  const policeWrap = document.getElementById('pill-police-wrap');
  policeWrap.classList.toggle('hidden', state.policeCases.length === 0);
  document.getElementById('pill-police').textContent = state.policeCases.length;

  // 하단 5탭 뱃지
  const unread = state.unreadNotifs || 0;
  const chatBadge = document.getElementById('badge-chat');
  chatBadge.textContent = unread > 99 ? '99+' : unread;
  chatBadge.classList.toggle('hidden', unread === 0 || activeView === 'chat');

  const invBadge = document.getElementById('badge-inv');
  invBadge.textContent = state.inventory.length;
  invBadge.classList.toggle('hidden', state.inventory.length === 0);

  const hasReadyQuest = QUESTS_DB.filter((q) => !(state.claimedQuests || []).includes(q.id))
    .slice(0, 2)
    .some((q) => q.progress(state, nw) >= q.goal);
  document.getElementById('badge-quest-dot').classList.toggle('hidden', !hasReadyQuest);

  renderSparkline();
  renderQuests();
  renderChatRoomList();
  renderMarketList();
  renderInventoryAndCrafts();
  renderAlbaAndCommunity();
  renderContactsAndHoods();
  renderTutorialBanner();
}

// 🎓 행동 유도형 4단계 온보딩 튜토리얼 (완료마다 초기 자본 지원 + 버튼 펄스 하이라이트!)
function checkTutorialProgress() {
  if (!state || state.tutorialDismissed || (state.tutStep || 5) >= 5) return;

  if (state.tutStep === 1 && state.tradesCount >= 1) {
    state.tutStep = 2;
    state.cash += 5000;
    pushFeed('🎓 [튜토리얼 STEP 1 완료] 첫 거래 축하금 +5,000원 지급! 이제 창고에서 물건을 팔아보세요.', 'good', 5000);
    triggerFxBanner('🎓 STEP 1 완료! +5,000원!', 'jackpot');
    saveState();
  } else if (state.tutStep === 2 && (state.sellCount || 0) >= 1) {
    state.tutStep = 3;
    state.cash += 10000;
    state.stats.copy = (state.stats.copy || 1) + 1;
    pushFeed('🎓 [튜토리얼 STEP 2 완료] 첫 판매 축하금 +10,000원 & 촬영·글빨 +1! 이제 동네 알바를 뛰어보세요.', 'good', 10000);
    triggerFxBanner('🎓 STEP 2 완료! +10,000원!', 'jackpot');
    saveState();
  } else if (state.tutStep === 3 && (state.albaCount || 0) >= 1) {
    state.tutStep = 4;
    state.cash += 10000;
    state.stats.eye += 1;
    pushFeed('🎓 [튜토리얼 STEP 3 완료] 첫 알바 축하금 +10,000원 & 안목 +1! 마지막으로 능력치 훈련을 해보세요.', 'good', 10000);
    triggerFxBanner('🎓 STEP 3 완료! +10,000원!', 'jackpot');
    saveState();
  } else if (state.tutStep === 4 && (state.trainCount || 0) >= 1) {
    state.tutStep = 5;
    state.cash += 20000;
    pushFeed('🎓 [튜토리얼 졸업!!] 초기 종잣돈 +20,000원 지급! 이제 중고 자전거를 사거나 자유롭게 자산을 불려보세요!', 'good', 20000, true);
    addChronicle('🎓 동근마켓 온보딩 졸업!', '초기 종잣돈을 마련하고 본격적인 거래의 세계로 뛰어들었다.', 'good');
    triggerFxBanner('🎓 튜토리얼 졸업!! +20,000원!', 'jackpot');
    saveState();
  }
}

function renderTutorialBanner() {
  checkTutorialProgress();
  const banner = document.getElementById('tutorial-banner');
  if (!banner || !state) return;

  // 기존 하이라이트 초기화
  document.querySelectorAll('.tut-highlight').forEach((el) => el.classList.remove('tut-highlight'));

  const step = state.tutStep || 5;
  if (state.tutorialDismissed || step >= 5) {
    banner.classList.add('hidden');
    return;
  }

  const steps = {
    1: {
      pill: '🎓 튜토리얼 STEP 1 / 4',
      title: '첫 채팅 & 물물교환으로 업그레이드!',
      desc: '홈 맨 위 [🎓 첫 거래 추천] 매물을 눌러 인사한 뒤, 아래 [🔄 교환 (100%)] 또는 구매로 첫 거래를 완료해 보세요!',
      reward: '🎁 완료 보상: +5,000원',
      targetView: 'home',
      btnLabel: '👉 홈으로 이동',
    },
    2: {
      pill: '🎓 튜토리얼 STEP 2 / 4',
      title: '내 창고에서 첫 판매글 올리기!',
      desc: '[📦 내 창고]에서 방금 얻은 물건을 팔아보세요! 사진 스타일·희망 판매가·가격 제안 옵션을 직접 정할 수 있습니다.',
      reward: '🎁 완료 보상: +10,000원 & 글빨 +1',
      targetView: 'inventory',
      btnLabel: '👉 내 창고 가기',
    },
    3: {
      pill: '🎓 튜토리얼 STEP 3 / 4',
      title: '동네 알바로 종잣돈 모으기!',
      desc: '[🏘️ 동네생활]에서 알바를 1회 뛰어 초기 자본을 불려보세요! 체력이 부족하면 상단 [🌙 다음 날]을 눌러 휴식하세요.',
      reward: '🎁 완료 보상: +10,000원 & 안목 +1',
      targetView: 'life',
      btnLabel: '👉 동네생활 가기',
    },
    4: {
      pill: '🎓 튜토리얼 STEP 4 / 4 (마지막!)',
      title: '능력치 투자하고 온보딩 졸업하기!',
      desc: '[👤 나의 동근]에서 [시세 공부(안목)] 등 능력치 훈련을 1회 완료하면 졸업 축하금을 받고 자유롭게 시작합니다!',
      reward: '🎁 졸업 보상: +20,000원',
      targetView: 'my',
      btnLabel: '👉 나의 동근 가기',
    },
  };

  const cur = steps[step];
  banner.classList.remove('hidden');
  document.getElementById('tut-step-label').textContent = cur.pill;
  document.getElementById('tut-title-text').textContent = cur.title;
  document.getElementById('tut-desc-text').textContent = cur.desc;
  document.getElementById('tut-reward-text').textContent = cur.reward;
  document.getElementById('tut-dots').innerHTML = [1, 2, 3, 4]
    .map((n) => `<div class="tut-dot-bar ${n < step ? 'done' : n === step ? 'active' : ''}"></div>`)
    .join('');

  const goBtn = document.getElementById('btn-tut-go');
  goBtn.textContent = cur.btnLabel;
  goBtn.classList.toggle('hidden', activeView === cur.targetView);
  goBtn.onclick = () => switchView(cur.targetView);

  // 현재 단계에 맞는 하단 탭 또는 화면 내 버튼에 반짝이는 펄스 하이라이트!
  if (state.energy === 0) {
    const nextBtn = document.getElementById('btn-next-day');
    if (nextBtn) nextBtn.classList.add('tut-highlight');
  } else if (activeView !== cur.targetView) {
    const tabBtn = document.querySelector(`.bnav-btn[data-view="${cur.targetView}"]`);
    if (tabBtn) tabBtn.classList.add('tut-highlight');
  } else if (step === 1) {
    const firstChatBtn = document.querySelector('#market-list .item-card .btn-primary');
    if (firstChatBtn) firstChatBtn.classList.add('tut-highlight');
  } else if (step === 2) {
    const firstSellBtn = document.querySelector('#inventory-list .item-card .btn-primary');
    if (firstSellBtn) firstSellBtn.classList.add('tut-highlight');
  } else if (step === 3) {
    const firstAlbaBtn = document.querySelector('#alba-list .contact-card .btn-primary:not(:disabled)');
    if (firstAlbaBtn) firstAlbaBtn.classList.add('tut-highlight');
  } else if (step === 4) {
    const eyeTrainBtn = document.querySelector('[data-train="eye"]');
    if (eyeTrainBtn) eyeTrainBtn.classList.add('tut-highlight');
  }
}

// 📈 실시간 자산 추이 스파크라인 SVG 렌더링 (나의 동근 탭)
function renderSparkline() {
  const svg = document.getElementById('sparkline-svg');
  if (!svg || !state) return;
  const hist = [...(state.netWorthHistory || [state.startBase || 100]), getNetWorth()];
  const minVal = Math.min(...hist);
  const maxVal = Math.max(...hist);
  const range = Math.max(1, maxVal - minVal);
  const w = 320;
  const h = 68;
  const pad = 6;

  const pts = hist.map((v, idx) => {
    const x = hist.length === 1 ? w / 2 : (idx / (hist.length - 1)) * (w - pad * 2) + pad;
    const y = h - pad - ((v - minVal) / range) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const lastPt = pts[pts.length - 1].split(',');
  const areaPts = `${pad},${h - pad} ${pts.join(' ')} ${lastPt[0]},${h - pad}`;

  svg.innerHTML = `
    <defs>
      <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ff6f0f" stop-opacity="0.45" />
        <stop offset="100%" stop-color="#ff6f0f" stop-opacity="0.0" />
      </linearGradient>
    </defs>
    <polygon points="${areaPts}" fill="url(#sparkGrad)" />
    <polyline points="${pts.join(' ')}" fill="none" stroke="#ff6f0f" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="${lastPt[0]}" cy="${lastPt[1]}" r="4" fill="#ff922b" />
  `;
}

// 🎯 진행형 퀘스트 렌더링 & 보상 수령
function renderQuests() {
  const container = document.getElementById('quest-strip');
  if (!container || !state) return;
  const claimed = state.claimedQuests || [];
  const nw = getNetWorth();
  const active = QUESTS_DB.filter((q) => !claimed.includes(q.id)).slice(0, 2);

  if (active.length === 0) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = active
    .map((q) => {
      const cur = q.progress(state, nw);
      const pct = clamp(Math.round((cur / q.goal) * 100), 0, 100);
      const ready = cur >= q.goal;
      const progText = q.goal >= 10000 ? `${formatWon(Math.min(cur, q.goal))} / ${formatWon(q.goal)}` : `${Math.min(cur, q.goal)} / ${q.goal}`;
      return `
      <div class="quest-card ${ready ? 'ready' : ''}">
        <div class="quest-info">
          <div class="quest-title">🎯 ${q.title} <span style="font-size:11px;color:var(--carrot);">${progText}</span></div>
          <div class="quest-sub">${q.desc} · 보상: <strong>${q.rewardText}</strong></div>
          <div class="quest-bar"><div class="quest-bar-fill" style="width:${pct}%;"></div></div>
        </div>
        ${
          ready
            ? `<button class="btn btn-primary btn-xs" onclick="claimQuest('${q.id}')">🎁 보상 받기</button>`
            : `<span style="font-size:11px;font-weight:800;color:var(--text-muted);">${pct}%</span>`
        }
      </div>
    `;
    })
    .join('');
}

function claimQuest(questId) {
  const q = QUESTS_DB.find((x) => x.id === questId);
  if (!q) return;
  if (!state.claimedQuests) state.claimedQuests = [];
  if (state.claimedQuests.includes(q.id)) return;
  if (q.progress(state, getNetWorth()) < q.goal) return;

  state.claimedQuests.push(q.id);
  q.applyReward(state);
  pushFeed(`🎯 퀘스트 완료! [${q.title}] 보상 수령 (${q.rewardText})`, 'good');
  triggerFxBanner(`🎯 퀘스트 완료! ${q.rewardText}`, 'jackpot');
  pulseNetWorth();
  checkMilestonesAndContacts();
  saveState();
  renderAll();
}

// 📋 커뮤니티·방송 공유용 결과 영수증 복사
function copySummaryToClipboard() {
  const nw = getNetWorth();
  const rankObj = FINAL_RANKS.find((r) => nw >= r.min) || FINAL_RANKS[FINAL_RANKS.length - 1];
  const mult = (nw / state.startBase).toFixed(1);
  const text = [
    `🧡 [동근마켓: 100원에서 어디까지?] 최종 결산 영수증`,
    `━━━━━━━━━━━━━━━━━━`,
    `🏆 등급: ${rankObj.rank} (${rankObj.title})`,
    `💰 최종 자산: ${formatWon(nw)} (×${Number(mult).toLocaleString()}배)`,
    `📅 진행 기간: ${state.day}턴 · ${getCurrentNeighborhood().name} · ${state.job}`,
    `🌡️ 최종 매너온도: ${state.temp.toFixed(1)}°C`,
    `🔄 총 거래 ${state.tradesCount}회 (물물교환 ${state.bartersCount}회 / 조합 ${state.craftsCount}회)`,
    `🚨 사기 피해 ${state.scamCount}회 / 경찰 검거 회수 ${state.recoveredCount}회`,
    `━━━━━━━━━━━━━━━━━━`,
  ].join('\n');

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast('📋 결과 영수증이 복사되었습니다! 침하하/커뮤니티에 붙여넣기 하세요!', 'good'),
      () => showToast('복사에 실패했습니다.', 'bad')
    );
  } else {
    showToast('클립보드 복사를 지원하지 않는 환경입니다.', 'bad');
  }
}

// 💬 채팅 탭 렌더링 (📌 동근알림 연대기 공식방 + 거래 채팅방 목록!)
function renderChatRoomList() {
  const el = document.getElementById('chat-room-list');
  if (!el || !state) return;

  const latestFeed = state.feed && state.feed.length > 0 ? state.feed[0] : null;
  const unread = state.unreadNotifs || 0;

  const pinnedRoom = `
    <div class="chat-room-row pinned" onclick="openOfficialAlertRoom()">
      <div class="cr-avatar">🧡</div>
      <div class="cr-body">
        <div class="cr-top">
          <div class="cr-name">
            📌 동근알림 <span class="trait-chip hot">공식 연대기</span>
            ${unread > 0 ? `<span class="cr-unread">${unread}</span>` : ''}
          </div>
          <span class="cr-time">${latestFeed ? latestFeed.dayLabel : 'Turn 1'}</span>
        </div>
        <div class="cr-msg">${latestFeed ? latestFeed.text : '동근마켓 공식 알림과 내 연대기가 여기에 쌓입니다.'}</div>
      </div>
      <div class="cr-thumb">📜</div>
    </div>
  `;

  const history = state.chatHistory || [];
  const pastRooms =
    history.length === 0
      ? `<div class="empty-state" style="margin-top:8px;">아직 이웃과 나눈 거래 채팅방이 없어요.<br/>홈에서 매물을 눌러 첫 채팅을 시작해 보세요!</div>`
      : history
          .map(
            (r) => `
          <div class="chat-room-row" onclick="openPastChatRoom('${r.id}')">
            <div class="cr-avatar">${r.partnerAvatar}</div>
            <div class="cr-body">
              <div class="cr-top">
                <div class="cr-name">${r.partnerName} <span class="trait-chip">${r.statusTag}</span></div>
                <span class="cr-time">${r.turnLabel}</span>
              </div>
              <div class="cr-msg">${r.lastMsg}</div>
            </div>
            <div class="cr-thumb" title="${r.itemName}">${r.itemEmoji}</div>
          </div>
        `
          )
          .join('');

  el.innerHTML = pinnedRoom + pastRooms;
}

function switchView(viewName) {
  activeView = viewName;
  document.querySelectorAll('.bnav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
  document.querySelectorAll('.app-view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewName}`));
  if (viewName === 'chat' && state) {
    document.getElementById('badge-chat').classList.add('hidden');
  }
  renderTutorialBanner();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderMarketList() {
  const container = document.getElementById('market-list');
  const active = state.listings.filter((l) => !l.sold && !l.blocked);
  if (active.length === 0) {
    container.innerHTML = `<div class="empty-state">오늘 매물이 모두 거래되었어요! [새로고침]하거나 [다음 날]로 넘어가 보세요 🧡</div>`;
    return;
  }

  container.innerHTML = active
    .map((l) => {
      const hint = getAppraisalHint(l);
      let chipCls = '';
      if (l.isFlashDeal || l.trait.id === 'urgent_gem' || l.trait.id === 'mint' || l.trait.scamType === 'brick') chipCls = 'hot';
      else if (l.trait.needsAppraisal) chipCls = 'mystery';

      const catInfo = CATEGORIES[l.cat] || { name: '기타' };
      const partTag = l.isPart ? `<span class="trait-chip part">🧩 조합 부품</span>` : '';
      const flashCls = l.isFlashDeal ? 'mystery-box-card' : '';

      return `
      <div class="item-card ${flashCls}">
        <div class="item-thumb">
          <span>${l.emoji}</span>
          <span class="tier-tag">T${l.tier}</span>
        </div>
        <div class="item-body">
          <div class="item-top-row">
            <span class="item-title">${l.name}</span>
            <div style="display:flex;gap:4px;">
              ${partTag}
              <span class="trait-chip ${chipCls}">${l.trait.label}</span>
            </div>
          </div>
          <div class="item-meta">${catInfo.name} · ${l.minutesAgo}분 전 · ${l.persona.avatar} ${l.persona.name} (${l.sellerTemp}°C)</div>
          <div class="item-clue">"${l.trait.clue}"</div>
          <div class="item-price-row">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="item-price">${l.askPrice === 0 ? '🎁 무료나눔 (0원)' : formatWon(l.askPrice)}</span>
              ${hint.badge ? `<span class="deal-pill ${hint.badgeCls}">${hint.badge}</span>` : ''}
            </div>
            <span class="est-hint" style="${hint.cls === 'warn' ? 'color:var(--red);' : ''}">${hint.text}</span>
          </div>
          <div class="item-actions">
            <button class="btn btn-primary btn-sm" onclick="openBuyChat('${l.uid}')">
              ${l.askPrice === 0 ? '🏃 선착순 나눔 신청하기' : '💬 채팅 · 네고 / 물물교환'}
            </button>
          </div>
        </div>
      </div>
    `;
    })
    .join('');
}

function renderAlbaAndCommunity() {
  const curPhase = getCurrentPhase().id;
  const doneToday = state.doneToday || [];
  document.getElementById('alba-list').innerHTML = ALBA_JOBS.map((j) => {
    const locked = curPhase < j.minPhase;
    const done = doneToday.includes(`alba_${j.id}`);
    return `
      <div class="contact-card ${locked || done ? 'locked' : ''}">
        <div class="contact-info">
          <strong>${j.title}</strong>
          <p>${j.desc}</p>
          <p style="color:var(--carrot);font-weight:700;margin-top:2px;">
            일당 ${formatWon(j.pay)} (+랜덤 팁) · 체력 ⚡${j.energy} · 1일 1회
          </p>
        </div>
        <button class="btn ${done ? 'btn-secondary' : 'btn-primary'} btn-sm" ${locked || done ? 'disabled' : ''} onclick="doAlbaJob('${j.id}')">
          ${locked ? `${j.minPhase}단계 해금` : done ? '오늘 완료' : '지원하기'}
        </button>
      </div>
    `;
  }).join('');

  document.getElementById('community-list').innerHTML = COMMUNITY_ACTIONS.map((a) => {
    const done = doneToday.includes(`comm_${a.id}`);
    return `
    <div class="contact-card ${done ? 'locked' : ''}">
      <div class="contact-info">
        <strong>${a.title}</strong>
        <p>${a.desc}</p>
      </div>
      <button class="btn ${done ? 'btn-secondary' : 'btn-outline'} btn-sm" ${done ? 'disabled' : ''} onclick="doCommunityAction('${a.id}')">
        ${done ? '오늘 완료' : `참여 (⚡${a.energy})`}
      </button>
    </div>
  `;
  }).join('');
}

function renderInventoryAndCrafts() {
  // 조합 가능 체크
  const crafts = getAvailableCrafts();
  const craftSection = document.getElementById('craft-section');
  craftSection.classList.toggle('hidden', crafts.length === 0);
  if (crafts.length > 0) {
    document.getElementById('craft-list').innerHTML = crafts
      .map((rec) => {
        const res = ITEMS_DB.find((x) => x.id === rec.resultId);
        return `
        <div class="craft-row">
          <div>
            <strong>${res.emoji} ${rec.name} (추정 ${formatWon(res.baseValue)})</strong>
            <span>${rec.desc}</span>
          </div>
          <button class="btn btn-primary btn-sm" onclick="executeCraft('${rec.id}')">조합하기</button>
        </div>
      `;
      })
      .join('');
  }

  const container = document.getElementById('inventory-list');
  if (state.inventory.length === 0) {
    container.innerHTML = `<div class="empty-state">창고가 비어 있습니다. [동네 매물]에서 꿀매물을 찾아보세요!</div>`;
    return;
  }

  container.innerHTML = state.inventory
    .map((it) => {
      const curVal = getItemCurrentValue(it);
      const trendMult = getTrendMultiplier(it.cat);
      const trendTag =
        trendMult > 1.05
          ? `<span class="trait-chip good">📈 +${Math.round((trendMult - 1) * 100)}%</span>`
          : trendMult < 0.95
          ? `<span class="trait-chip warn">📉 ${Math.round((trendMult - 1) * 100)}%</span>`
          : '';

      return `
      <div class="item-card">
        <div class="item-thumb">
          <span>${it.emoji}</span>
          <span class="tier-tag">T${it.tier}</span>
        </div>
        <div class="item-body">
          <div class="item-top-row">
            <span class="item-title">${it.name}</span>
            <div style="display:flex;gap:4px;">
              <span class="trait-chip">${it.note}</span>
              ${trendTag}
            </div>
          </div>
          <div class="item-meta">매입 기준가: ${formatWon(it.boughtPrice)}</div>
          <div class="item-price-row" style="margin-top:4px;">
            <div>
              <span class="item-price">${it.needsAppraisal ? '감정 필요 🔍' : `추정가 ${formatWon(curVal)}`}</span>
              ${
                !it.needsAppraisal
                  ? (() => {
                      const diff = curVal - it.boughtPrice;
                      const cls = diff >= 0 ? 'pos' : 'neg';
                      const sign = diff >= 0 ? '+' : '';
                      return `<span class="profit-tag ${cls}">예상 ${sign}${formatWon(diff)}</span>`;
                    })()
                  : ''
              }
            </div>
          </div>
          <div class="item-actions">
            <button class="btn btn-primary btn-sm" onclick="openSellChat('${it.uid}')">🧡 판매 / 교환받기</button>
            ${!it.polished ? `<button class="btn btn-outline btn-sm" onclick="polishItem('${it.uid}')">✨ 광택·손질 (⚡1)</button>` : ''}
            ${it.needsAppraisal ? `<button class="btn btn-outline btn-sm" onclick="appraiseItem('${it.uid}')">🔍 진품 감정 (⚡1)</button>` : ''}
          </div>
        </div>
      </div>
    `;
    })
    .join('');
}

function renderContactsAndHoods() {
  const nw = getNetWorth();
  document.getElementById('contacts-list').innerHTML = CONTACTS_DB.map((c) => {
    const unlocked = hasContact(c.id);
    return `
      <div class="contact-card ${unlocked ? 'unlocked' : 'locked'}">
        <div class="contact-info">
          <strong>${c.emoji} ${c.name} ${unlocked ? '✅' : '🔒'}</strong>
          <p>${unlocked ? c.perk : `해금 조건: ${c.unlockDesc}`}</p>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('neighborhood-list').innerHTML = NEIGHBORHOODS.map((h) => {
    const isCurrent = h.id === state.neighborhoodId;
    const unlocked = nw >= h.unlockNetWorth;
    return `
      <div class="hood-card ${isCurrent ? 'active' : ''} ${!unlocked ? 'locked' : ''}">
        <div class="hood-info">
          <strong>${h.badge} ${h.name} ${isCurrent ? '(활동 중)' : ''}</strong>
          <p>${h.desc}</p>
          <p style="color:var(--carrot);font-weight:700;margin-top:2px;">
            ${h.unlockNetWorth === 0 ? '기본 동네' : `필요 자산 ${formatWon(h.unlockNetWorth)}`} · 판매 보너스 +${Math.round((h.richBonus - 1) * 100)}%
          </p>
        </div>
        <div>
          ${
            isCurrent
              ? `<span class="trait-chip hot">거주 중</span>`
              : `<button class="btn btn-sm ${unlocked ? 'btn-primary' : 'btn-secondary'}" ${!unlocked ? 'disabled' : ''} onclick="moveNeighborhood('${h.id}')">${unlocked ? '이사' : '잠김'}</button>`
          }
        </div>
      </div>
    `;
  }).join('');
}

// 멀티 세이브 슬롯 관리

function renderSaveSlots() {
  const container = document.getElementById('save-slots-list');
  if (!container) return;
  let html = '';
  for (let s = 1; s <= SLOT_COUNT; s++) {
    const saved = loadSlotState(s);
    const isSel = s === activeSlot;
    if (saved) {
      const nw = saved.cash + (saved.inventory || []).reduce((sum, i) => sum + i.realValue, 0);
      const hood = NEIGHBORHOODS.find((h) => h.id === saved.neighborhoodId) || NEIGHBORHOODS[0];
      const maxT = saved.maxTurns ? ` / ${saved.maxTurns}` : '';
      html += `
        <div class="save-slot-card ${isSel ? 'selected' : ''}" onclick="selectSaveSlot(${s})">
          <div class="slot-info">
            <div class="slot-title">💾 슬롯 ${s} · Turn ${saved.day}${maxT} (${hood.name})</div>
            <div class="slot-sub">자산 ${formatWon(nw)} · 매너 ${Number(saved.temp || 36.5).toFixed(1)}°C · ${saved.job || '직장인'}</div>
          </div>
          <div class="slot-actions">
            <button class="btn btn-primary btn-xs" onclick="event.stopPropagation(); playSavedSlot(${s})">▶ 이어하기</button>
            <button class="btn btn-ghost btn-xs" onclick="event.stopPropagation(); removeSavedSlot(${s})" title="슬롯 삭제">✕</button>
          </div>
        </div>
      `;
    } else {
      html += `
        <div class="save-slot-card ${isSel ? 'selected' : ''}" onclick="selectSaveSlot(${s})">
          <div class="slot-info">
            <div class="slot-title">📂 슬롯 ${s} · 비어 있음</div>
            <div class="slot-sub">새 일지를 시작할 수 있습니다</div>
          </div>
        </div>
      `;
    }
  }
  container.innerHTML = html;

  const startBtn = document.getElementById('btn-start-game');
  if (startBtn) {
    const occupied = !!loadSlotState(activeSlot);
    startBtn.textContent = occupied
      ? `슬롯 ${activeSlot} 덮어쓰고 새 일지 시작`
      : `슬롯 ${activeSlot}에 새 동근마켓 시작하기`;
  }
}

function selectSaveSlot(slotNum) {
  activeSlot = slotNum;
  renderSaveSlots();
}

function playSavedSlot(slotNum) {
  activeSlot = slotNum;
  startGame(true);
}

function removeSavedSlot(slotNum) {
  if (!confirm(`슬롯 ${slotNum}의 저장 기록을 삭제할까요?`)) return;
  deleteSlotState(slotNum);
  renderSaveSlots();
}

function returnToLobby() {
  saveState();
  state = null;
  document.getElementById('app').classList.add('hidden');
  document.getElementById('start-screen').classList.remove('hidden');
  renderSaveSlots();
}

function startGame(useSaved = false) {
  if (useSaved) state = loadSlotState(activeSlot);
  if (!state) {
    state = createNewState(selectedStartMode);
    generateListings();
    saveState();
  }
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  renderAll();
}

function init() {
  // 📱 PWA 서비스 워커 등록 (홈 화면 앱 설치 지원)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const hof = loadHof();
  if (hof) {
    document.getElementById('hof-banner').classList.remove('hidden');
    document.getElementById('hof-best-val').textContent = formatWon(hof.netWorth);
    document.getElementById('hof-best-rank').textContent = `${hof.rank} · ${hof.days}턴`;
  }

  // 비어있는 첫 슬롯 자동 선택 (모두 차 있으면 1번)
  for (let s = 1; s <= SLOT_COUNT; s++) {
    if (!loadSlotState(s)) {
      activeSlot = s;
      break;
    }
  }
  renderSaveSlots();

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedDifficulty = btn.dataset.diff || 'normal';
    });
  });

  document.querySelectorAll('.dur-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.dur-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMaxTurns = Number(btn.dataset.turns) || 30;
    });
  });

  document.querySelectorAll('.pick-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.pick-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedStartMode = btn.dataset.start;
    });
  });

  document.getElementById('btn-start-game').addEventListener('click', () => {
    state = null;
    startGame(false);
  });

  document.getElementById('btn-to-lobby').addEventListener('click', returnToLobby);

  document.querySelectorAll('.bnav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.getElementById('btn-neighborhood').addEventListener('click', () => {
    switchView('my');
  });

  document.getElementById('btn-refresh-market').addEventListener('click', () => {
    if (!consumeEnergy(1)) return;
    generateListings();
    pushFeed('🔄 동네 매물을 새로고침했습니다.', 'normal');
    saveState();
    renderAll();
  });

  document.getElementById('btn-next-day').addEventListener('click', nextDay);
  document.getElementById('btn-recover-temp').addEventListener('click', recoverMannerTemp);
  document.getElementById('btn-close-chat').addEventListener('click', closeChatModal);
  document.getElementById('btn-tut-skip').addEventListener('click', () => {
    if (!state) return;
    state.tutorialDismissed = true;
    saveState();
    renderTutorialBanner();
  });

  document.querySelectorAll('[data-train]').forEach((btn) => {
    btn.addEventListener('click', () => trainStat(btn.dataset.train));
  });

  // 챌린지 종료하기
  document.getElementById('btn-end-challenge').addEventListener('click', () => openEndChallengeModal(false));
  document.getElementById('btn-copy-summary').addEventListener('click', copySummaryToClipboard);
  document.getElementById('btn-cancel-end').addEventListener('click', (e) => {
    if (e.currentTarget.dataset.periodEnd === '1') {
      state.extended = true;
      showToast('🔥 기간 연장 모드 돌입! 원하는 만큼 계속 이어가세요!', 'good');
      saveState();
      renderAll();
    }
    document.getElementById('summary-modal').classList.add('hidden');
  });
  document.getElementById('btn-confirm-end').addEventListener('click', () => {
    const nw = getNetWorth();
    const rankObj = FINAL_RANKS.find((r) => nw >= r.min) || FINAL_RANKS[FINAL_RANKS.length - 1];
    saveHof(nw, rankObj.rank, state.day);
    deleteSlotState(activeSlot);
    state = null;
    document.getElementById('summary-modal').classList.add('hidden');
    document.getElementById('app').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
    renderSaveSlots();
    const updatedHof = loadHof();
    if (updatedHof) {
      document.getElementById('hof-banner').classList.remove('hidden');
      document.getElementById('hof-best-val').textContent = formatWon(updatedHof.netWorth);
      document.getElementById('hof-best-rank').textContent = `${updatedHof.rank} · ${updatedHof.days}턴`;
    }
  });
}

window.addEventListener('DOMContentLoaded', init);
