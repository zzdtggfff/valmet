/* ============================================================
   Valmet — конвертер валют
   Логика: загрузка курсов, конвертация, дропдауны, анимации
   ============================================================ */

"use strict";

/* ---------- Данные валют ---------- */

const CURRENCIES = [
  { code: "USD", name: "Доллар США",      flag: "🇺🇸", symbol: "$" },
  { code: "EUR", name: "Евро",            flag: "🇪🇺", symbol: "€" },
  { code: "RUB", name: "Российский рубль",flag: "🇷🇺", symbol: "₽" },
  { code: "UAH", name: "Украинская гривна",flag: "🇺🇦", symbol: "₴" },
  { code: "GBP", name: "Фунт стерлингов", flag: "🇬🇧", symbol: "£" },
  { code: "BYN", name: "Белорусский рубль",flag: "🇧🇾", symbol: "Br" },
  { code: "KZT", name: "Казахстанский тенге",flag: "🇰🇿", symbol: "₸" },
  { code: "PLN", name: "Польский злотый", flag: "🇵🇱", symbol: "zł" },
  { code: "CNY", name: "Китайский юань",  flag: "🇨🇳", symbol: "¥" },
  { code: "JPY", name: "Японская иена",   flag: "🇯🇵", symbol: "¥" },
  { code: "CHF", name: "Швейцарский франк",flag: "🇨🇭", symbol: "Fr" },
  { code: "SEK", name: "Шведская крона",  flag: "🇸🇪", symbol: "kr" },
  { code: "NOK", name: "Норвежская крона", flag: "🇳🇴", symbol: "kr" },
  { code: "CZK", name: "Чешская крона",   flag: "🇨🇿", symbol: "Kč" },
  { code: "TRY", name: "Турецкая лира",   flag: "🇹🇷", symbol: "₺" },
  { code: "INR", name: "Индийская рупия", flag: "🇮🇳", symbol: "₹" },
  { code: "CAD", name: "Канадский доллар",flag: "🇨🇦", symbol: "$" },
  { code: "AUD", name: "Австралийский доллар",flag: "🇦🇺", symbol: "$" },
  { code: "AED", name: "Дирхам ОАЭ",      flag: "🇦🇪", symbol: "د.إ" },
  { code: "GEL", name: "Грузинский лари", flag: "🇬🇪", symbol: "₾" },
  { code: "AMD", name: "Армянский драм",  flag: "🇦🇲", symbol: "֏" },
  { code: "MDL", name: "Молдавский лей",  flag: "🇲🇩", symbol: "L" },
  { code: "AZN", name: "Азербайджанский манат",flag: "🇦🇿", symbol: "₼" },
  { code: "UZS", name: "Узбекский сум",   flag: "🇺🇿", symbol: "soʻm" },
  { code: "TJS", name: "Таджикский сомони",flag: "🇹🇯", symbol: "SM" },
  { code: "KGS", name: "Киргизский сом",  flag: "🇰🇬", symbol: "som" },
  { code: "BGN", name: "Болгарский лев",  flag: "🇧🇬", symbol: "лв" },
  { code: "HUF", name: "Венгерский форинт",flag: "🇭🇺", symbol: "Ft" },
  { code: "RON", name: "Румынский лей",   flag: "🇷🇴", symbol: "lei" },
];

const POPULAR = ["USD", "EUR", "RUB", "UAH", "GBP", "PLN", "KZT", "CNY"];
const RATES_KEY = "valmet-rates-v1";
const byCode = Object.fromEntries(CURRENCIES.map((c) => [c.code, c]));

/* ---------- Состояние ---------- */

const state = {
  rates: null,          // курсы относительно USD: { USD: 1, EUR: … }
  from: "USD",
  to: "EUR",
  updated: null,        // строка «когда обновлено»
  source: "",
  inverted: false,      // перевёрнутая строка курса
};

/* ---------- Элементы ---------- */

const $ = (id) => document.getElementById(id);
const amountEl = $("amount");
const resultEl = $("result");
const rateTextEl = $("rateText");
const errorBanner = $("errorBanner");
const updateText = $("updateText");
const ratesHeadBase = $("ratesHeadBase");

/* ---------- Форматирование чисел (ru-RU, запятая) ---------- */

const fmt = (n, max = 2, min = 2) =>
  n.toLocaleString("ru-RU", { minimumFractionDigits: min, maximumFractionDigits: max });

/** Количество знаков после запятой для показа курса */
function rateDecimals(v) {
  if (v >= 100) return 2;
  if (v >= 1) return 4;
  return 6;
}

/* ---------- Анимация числа (count-up) ---------- */

function animateNumber(el, to, formatter, dur = 450) {
  const from = parseFloat(el.dataset.val || "0") || 0;
  el.dataset.val = String(to);
  if (el._raf) cancelAnimationFrame(el._raf);
  if (el._timer) clearTimeout(el._timer);
  const t0 = performance.now();
  const step = (t) => {
    // p зажимаем в [0, 1]: таймстампы rAF могут вести себя неожиданно (фон, headless)
    const p = Math.max(0, Math.min((t - t0) / dur, 1));
    const e = 1 - Math.pow(1 - p, 3); // easeOutCubic
    el.textContent = formatter(from + (to - from) * e);
    if (p < 1) el._raf = requestAnimationFrame(step);
    else { el._raf = null; el._timer = null; }
  };
  el._raf = requestAnimationFrame(step);
  // гарантия финального значения, даже если rAF троттлится
  el._timer = setTimeout(() => {
    el.textContent = formatter(to);
    if (el._raf) { cancelAnimationFrame(el._raf); el._raf = null; }
    el._timer = null;
  }, dur + 50);
}

/* ---------- Парсинг суммы: «8», «8,30», «8.35», «1 000,50» ---------- */

function parseAmount(raw) {
  if (!raw) return 0;
  let s = String(raw).replace(/\s/g, "").replace(/,/g, ".");
  // оставляем только первую точку (дробный разделитель)
  const dot = s.indexOf(".");
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
  s = s.replace(/[^0-9.]/g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

/* ---------- Курсы ---------- */

async function fetchRates() {
  // 1) open.er-api.com — бесплатно, без ключа, CORS открыт
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (data.result !== "success" || !data.rates) throw new Error("bad payload");
    state.rates = data.rates;
    state.updated = formatDate(data.time_last_update_utc);
    state.source = "open.er-api.com";
    saveCache(state.rates, state.updated);
    hideError();
    renderAll();
    return;
  } catch (e) {
    console.warn("open.er-api.com недоступен:", e.message);
  }

  // 2) currency-api на CDN jsDelivr — бесплатно, без ключа
  try {
    const res = await fetch(
      "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@1/latest/currencies/usd.json",
      { cache: "no-store" }
    );
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (!data.usd) throw new Error("bad payload");
    const rates = {};
    for (const [k, v] of Object.entries(data.usd)) rates[k.toUpperCase()] = v;
    state.rates = rates;
    state.updated = data.date ? "за " + data.date : null;
    state.source = "currency-api (jsDelivr)";
    saveCache(rates, state.updated);
    hideError();
    renderAll();
    return;
  } catch (e) {
    console.warn("currency-api недоступен:", e.message);
  }

  // 3) последний шанс — локальный кеш
  const cached = loadCache();
  if (cached) {
    state.rates = cached.rates;
    state.updated = (cached.updated || "") + " · из кеша";
    state.source = "локальный кеш";
    renderAll();
    return;
  }

  showError();
}

function formatDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? (iso || "")
    : d.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 часа

function saveCache(rates, updated) {
  try {
    localStorage.setItem(RATES_KEY, JSON.stringify({ rates, updated, time: Date.now() }));
  } catch (e) { /* приватный режим — игнорируем */ }
}

function loadCache() {
  try {
    const raw = localStorage.getItem(RATES_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && data.rates ? data : null;
  } catch (e) {
    return null;
  }
}

/** Свежий ли кеш (для мгновенного стартового рендера) */
function cacheIsFresh(data) {
  return !!(data && data.time && Date.now() - data.time < CACHE_TTL);
}

/* ---------- Рендер ---------- */

function renderAll() {
  renderSelector("from");
  renderSelector("to");
  renderRateLine();
  renderRatesStrip();
  renderUpdateInfo();
  convert();
}

function renderSelector(which) {
  const c = byCode[state[which]];
  if (!c) return;
  $(which + "Flag").textContent = c.flag;
  $(which + "Code").textContent = c.code;
  $(which + "Name").textContent = c.name;
  $(which + "Symbol").textContent = c.symbol;
}

function ratePair() {
  if (!state.rates) return 0;
  const a = state.rates[state.to], b = state.rates[state.from];
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return 0;
  return a / b;
}

function renderRateLine() {
  if (!state.rates) {
    rateTextEl.textContent = "Загружаем курс…";
    return;
  }
  const r = ratePair();
  const dec = rateDecimals(r);
  rateTextEl.textContent = state.inverted
    ? `1 ${state.to} = ${fmt(1 / r, dec)} ${state.from}`
    : `1 ${state.from} = ${fmt(r, dec)} ${state.to}`;
}

function renderRatesStrip() {
  const strip = $("ratesStrip");
  ratesHeadBase.textContent = state.rates ? "к " + state.from : "";
  strip.innerHTML = "";
  if (!state.rates) return;

  for (const code of POPULAR) {
    const c = byCode[code];
    if (!c) continue;
    const v = state.rates[code] / state.rates[state.from];
    if (!Number.isFinite(v)) continue;
    const dec = rateDecimals(v);

    const card = document.createElement("button");
    card.className = "rate-card";
    card.type = "button";
    card.title = `Сконвертировать в ${c.name}`;
    card.innerHTML = `
      <span class="rc-top"><span class="flag">${c.flag}</span><span class="rc-code">${c.code}</span></span>
      <span class="rc-value" data-rate-val="${v}">${fmt(v, dec)}</span>
      <span class="rc-base">за 1 ${c.code} → ${state.from}</span>
    `;
    card.addEventListener("click", () => {
      state.to = code;
      renderSelector("to");
      updateDropdownSelection("to");
      renderAll();
    });
    strip.appendChild(card);
  }
}

function renderUpdateInfo() {
  updateText.textContent = state.updated ? `Обновлено: ${state.updated}` : "Загружаем курсы…";
}

/* ---------- Конвертация ---------- */

const liveEl = $("resultLive");
let liveTimer = null;

function convert() {
  if (!state.rates) return; // курсы ещё не загружены — скелетон

  resultEl.classList.remove("skeleton");
  const amount = parseAmount(amountEl.value);
  const result = amount * ratePair();
  animateNumber(resultEl, result, (n) => fmt(n, 2, 2), 400);

  // озвучить финальный результат (с задержкой, чтобы не спамить скринридер)
  if (liveEl) {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      const c = byCode[state.to];
      liveEl.textContent = `Результат: ${fmt(result, 2, 2)} ${c ? c.symbol : state.to}`;
    }, 550);
  }
}

/* ---------- Дропдауны ---------- */

function buildDropdown(which) {
  const btn = $(which + "Btn");
  const dd = $(which + "Dropdown");
  const list = $(which + "List");
  const search = $(which + "Search");
  let items = [];
  let activeIdx = 0;

  const render = () => {
    const q = search.value.trim().toLowerCase();
    const filtered = CURRENCIES.filter(
      (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    );
    list.innerHTML = "";

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "dropdown-empty";
      empty.textContent = "Ничего не найдено";
      list.appendChild(empty);
      items = [];
      return;
    }

    items = filtered.map((c) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "dropdown-item";
      el.setAttribute("role", "option");
      const isSelected = state[which] === c.code;
      el.setAttribute("aria-selected", String(isSelected));
      const v = state.rates ? state.rates[c.code] / state.rates[state.from] : null;
      el.innerHTML = `
        <span class="flag">${c.flag}</span>
        <span class="dd-info">
          <span class="dd-code">${c.code}</span>
          <span class="dd-name">${c.name}</span>
        </span>
        ${v != null ? `<span class="dd-rate">${fmt(v, rateDecimals(v), 0)}</span>` : ""}
        <svg class="dd-check${isSelected ? " show" : ""}" viewBox="0 0 24 24" fill="none">
          <path d="M5 13l4 4 10-10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
      el.addEventListener("click", () => {
        state[which] = c.code;
        closeAllDropdowns();
        renderSelector(which);
        renderAll();
      });
      list.appendChild(el);
      return { el, code: c.code };
    });

    const selected = items.findIndex((i) => i.code === state[which]);
    activeIdx = selected !== -1 ? selected : 0;
    highlight();
  };

  const highlight = () => {
    items.forEach((i, idx) => i.el.classList.toggle("active", idx === activeIdx));
    if (items[activeIdx]) items[activeIdx].el.scrollIntoView({ block: "nearest" });
  };

  const open = () => {
    search.value = "";
    render();
    closeAllDropdowns(which);
    dd.classList.add("open");
    btn.closest(".selector").classList.add("open");
    btn.setAttribute("aria-expanded", "true");
    search.focus({ preventScroll: true });
  };

  const close = () => {
    dd.classList.remove("open");
    btn.closest(".selector").classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
  };

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    dd.classList.contains("open") ? close() : open();
  });

  search.addEventListener("input", () => {
    activeIdx = 0;
    render();
  });

  search.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); activeIdx = Math.min(activeIdx + 1, items.length - 1); highlight(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); activeIdx = Math.max(activeIdx - 1, 0); highlight(); }
    else if (e.key === "Enter" && items[activeIdx]) {
      e.preventDefault();
      state[which] = items[activeIdx].code;
      closeAllDropdowns();
      renderSelector(which);
      renderAll();
    }
  });

  return { render, close };
}

function updateDropdownSelection(which) {
  const search = $(which + "Search");
  if (search) search.value = "";
  dropdowns[which].render(); // пересобрать список, чтобы «галочка» была верной
}

const dropdowns = { from: buildDropdown("from"), to: buildDropdown("to") };

function closeAllDropdowns(except) {
  for (const key of Object.keys(dropdowns)) {
    if (key !== except) dropdowns[key].close();
  }
}

/* ---------- События ---------- */

amountEl.addEventListener("input", convert);
amountEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") amountEl.blur();
});
amountEl.addEventListener("blur", () => {
  // нормализуем разделитель: «8.35» → «8,35», не трогаем «8»
  const raw = amountEl.value.trim();
  if (raw) amountEl.value = raw.replace(/\./g, ",").replace(/\s/g, "");
});

$("swapBtn").addEventListener("click", () => {
  const btn = $("swapBtn");
  btn.classList.remove("spin");
  void btn.offsetWidth; // перезапуск анимации
  btn.classList.add("spin");
  [state.from, state.to] = [state.to, state.from];
  updateDropdownSelection("from");
  updateDropdownSelection("to");
  renderAll();
});

$("rateLine").addEventListener("click", () => {
  state.inverted = !state.inverted;
  renderRateLine();
});

$("retryBtn").addEventListener("click", () => {
  hideError();
  resultEl.classList.add("skeleton");
  updateText.textContent = "Загружаем курсы…";
  fetchRates();
});

document.addEventListener("click", () => closeAllDropdowns());
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllDropdowns();
});

function showError() {
  errorBanner.hidden = false;
  updateText.textContent = "Курсы недоступны";
}
function hideError() {
  errorBanner.hidden = true;
}

/* ---------- Старт ---------- */

(function init() {
  // мгновенный рендер из СВЕЖЕГО кеша, чтобы не было пустого экрана
  const cached = loadCache();
  if (cached && cached.rates && cacheIsFresh(cached)) {
    state.rates = cached.rates;
    state.updated = (cached.updated || "") + " · из кеша";
    state.source = "локальный кеш";
    renderAll();
  } else {
    renderSelector("from");
    renderSelector("to");
    dropdowns.from.render();
    dropdowns.to.render();
  }
  fetchRates();
})();
