/* ============================================================
   Valmet — конвертер валют
   Логика: загрузка курсов, конвертация, дропдауны, анимации
   ============================================================ */

"use strict";

/* ---------- Язык и переводы ---------- */

const LANG_KEY = "valmet-lang";
let lang = "ru";
try { lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "ru"; } catch (e) {}

const I18N = {
  ru: {
    title: "Valmet — конвертер валют",
    desc: "Красивый и быстрый конвертер валют. Актуальные курсы 30+ валют мира и криптовалют: доллар, евро, рубль, биткоин, эфириум и другие.",
    logoAria: "Valmet — на главную",
    headerStatus: "Курсы валют и криптовалют",
    heroTitle: 'Конвертер <span class="grad">валют</span>',
    heroSub: "Мгновенный пересчёт сумм с учётом копеек и центов — 30+ валют мира и криптовалюты: биткоин, эфириум, Tether и другие.",
    amount: "Сумма",
    amountPh: "0,00",
    result: "Результат",
    searchPlaceholder: "Поиск валюты или криптовалюты…",
    hintFrom: 'Дробная часть через запятую или точку — например <b>8,50</b>',
    hintTo: "Пересчёт с копейками и центами · Криптовалюты — вверху списка",
    swapAria: "Поменять валюты местами",
    swapTitle: "Поменять местами",
    rateLineTitle: "Нажмите, чтобы перевернуть курс",
    popularRates: "Популярные курсы",
    cryptoTitle: "Криптовалюты",
    toBase: "к ",
    loading: "Загружаем курсы…",
    loadingRate: "Загружаем курс…",
    updated: "Обновлено: ",
    dateFor: "за ",
    fromCache: "из кеша",
    cryptoUnavailable: "криптокурсы недоступны",
    errorMsg: "Не удалось получить курсы валют. Проверьте подключение к интернету.",
    retry: "Повторить",
    ratesUnavailable: "Курсы недоступны",
    footer: "© 2026 Valmet · Конвертер валют",
    groupCrypto: "Криптовалюты",
    groupFiat: "Валюты",
    nothingFound: "Ничего не найдено",
    convertTo: "Сконвертировать в ",
    per1: "за 1 ",
    resultLive: "Результат: ",
    langAria: "Язык сайта",
  },
  en: {
    title: "Valmet — currency converter",
    desc: "A beautiful and fast currency converter. Live rates for 30+ world currencies and cryptocurrencies: dollar, euro, ruble, bitcoin, ethereum and more.",
    logoAria: "Valmet — home",
    headerStatus: "Currency & crypto rates",
    heroTitle: 'Currency <span class="grad">converter</span>',
    heroSub: "Instant conversion with cents and kopecks — 30+ world currencies and crypto: Bitcoin, Ethereum, Tether and more.",
    amount: "Amount",
    amountPh: "0.00",
    result: "Result",
    searchPlaceholder: "Search currency or crypto…",
    hintFrom: 'Use a comma or a dot for decimals — e.g. <b>8.50</b>',
    hintTo: "Converts cents & kopecks · Crypto is at the top of the list",
    swapAria: "Swap currencies",
    swapTitle: "Swap",
    rateLineTitle: "Click to flip the rate",
    popularRates: "Popular rates",
    cryptoTitle: "Cryptocurrencies",
    toBase: "to ",
    loading: "Loading rates…",
    loadingRate: "Loading rate…",
    updated: "Updated: ",
    dateFor: "for ",
    fromCache: "from cache",
    cryptoUnavailable: "crypto rates unavailable",
    errorMsg: "Failed to load currency rates. Check your internet connection.",
    retry: "Retry",
    ratesUnavailable: "Rates unavailable",
    footer: "© 2026 Valmet · Currency converter",
    groupCrypto: "Crypto",
    groupFiat: "Fiat",
    nothingFound: "Nothing found",
    convertTo: "Convert to ",
    per1: "per 1 ",
    resultLive: "Result: ",
    langAria: "Site language",
  },
};

const t = (key) => (I18N[lang] && I18N[lang][key]) || I18N.ru[key] || key;

/** Имя валюты на текущем языке */
const cName = (c) => (lang === "en" ? c.en || c.name : c.name);

/* ---------- Данные валют ---------- */

const CURRENCIES = [
  { code: "USD", name: "Доллар США",        en: "US Dollar",        flag: "🇺🇸", symbol: "$" },
  { code: "EUR", name: "Евро",              en: "Euro",             flag: "🇪🇺", symbol: "€" },
  { code: "RUB", name: "Российский рубль",  en: "Russian Ruble",    flag: "🇷🇺", symbol: "₽" },
  { code: "UAH", name: "Украинская гривна", en: "Ukrainian Hryvnia",flag: "🇺🇦", symbol: "₴" },
  { code: "GBP", name: "Фунт стерлингов",   en: "British Pound",    flag: "🇬🇧", symbol: "£" },
  { code: "BYN", name: "Белорусский рубль", en: "Belarusian Ruble", flag: "🇧🇾", symbol: "Br" },
  { code: "KZT", name: "Казахстанский тенге",en: "Kazakhstani Tenge",flag: "🇰🇿", symbol: "₸" },
  { code: "PLN", name: "Польский злотый",   en: "Polish Zloty",     flag: "🇵🇱", symbol: "zł" },
  { code: "CNY", name: "Китайский юань",    en: "Chinese Yuan",     flag: "🇨🇳", symbol: "¥" },
  { code: "JPY", name: "Японская иена",     en: "Japanese Yen",     flag: "🇯🇵", symbol: "¥" },
  { code: "CHF", name: "Швейцарский франк", en: "Swiss Franc",      flag: "🇨🇭", symbol: "Fr" },
  { code: "SEK", name: "Шведская крона",    en: "Swedish Krona",    flag: "🇸🇪", symbol: "kr" },
  { code: "NOK", name: "Норвежская крона",  en: "Norwegian Krone",  flag: "🇳🇴", symbol: "kr" },
  { code: "CZK", name: "Чешская крона",     en: "Czech Koruna",     flag: "🇨🇿", symbol: "Kč" },
  { code: "TRY", name: "Турецкая лира",     en: "Turkish Lira",     flag: "🇹🇷", symbol: "₺" },
  { code: "INR", name: "Индийская рупия",   en: "Indian Rupee",     flag: "🇮🇳", symbol: "₹" },
  { code: "CAD", name: "Канадский доллар",  en: "Canadian Dollar",  flag: "🇨🇦", symbol: "$" },
  { code: "AUD", name: "Австралийский доллар",en: "Australian Dollar",flag: "🇦🇺", symbol: "$" },
  { code: "AED", name: "Дирхам ОАЭ",        en: "UAE Dirham",       flag: "🇦🇪", symbol: "د.إ" },
  { code: "GEL", name: "Грузинский лари",   en: "Georgian Lari",    flag: "🇬🇪", symbol: "₾" },
  { code: "AMD", name: "Армянский драм",    en: "Armenian Dram",    flag: "🇦🇲", symbol: "֏" },
  { code: "MDL", name: "Молдавский лей",    en: "Moldovan Leu",     flag: "🇲🇩", symbol: "L" },
  { code: "AZN", name: "Азербайджанский манат",en: "Azerbaijani Manat",flag: "🇦🇿", symbol: "₼" },
  { code: "UZS", name: "Узбекский сум",     en: "Uzbekistani Som",  flag: "🇺🇿", symbol: "soʻm" },
  { code: "TJS", name: "Таджикский сомони", en: "Tajikistani Somoni",flag: "🇹🇯", symbol: "SM" },
  { code: "KGS", name: "Киргизский сом",    en: "Kyrgyzstani Som",  flag: "🇰🇬", symbol: "som" },
  { code: "BGN", name: "Болгарский лев",    en: "Bulgarian Lev",    flag: "🇧🇬", symbol: "лв" },
  { code: "HUF", name: "Венгерский форинт", en: "Hungarian Forint", flag: "🇭🇺", symbol: "Ft" },
  { code: "RON", name: "Румынский лей",     en: "Romanian Leu",     flag: "🇷🇴", symbol: "lei" },
];

const POPULAR = ["USD", "EUR", "RUB", "UAH", "GBP", "PLN", "KZT", "CNY"];

/* Криптовалюты: курс храним как «единиц монеты за 1 USD» (1 / цена в USD),
   чтобы работала та же формула конвертации, что и для обычных валют */
const CRYPTO = [
  { code: "BTC",  name: "Биткоин",             en: "Bitcoin",  sym: "₿", symbol: "₿", color: "#f7931a", cg: "bitcoin",            bin: "BTCUSDT" },
  { code: "ETH",  name: "Эфириум",             en: "Ethereum", sym: "Ξ", symbol: "Ξ", color: "#627eea", cg: "ethereum",           bin: "ETHUSDT" },
  { code: "USDT", name: "Tether",              sym: "₮", symbol: "₮", color: "#26a17b", cg: "tether",             bin: "USDTUSDT" },
  { code: "USDC", name: "USD Coin",            sym: "$", symbol: "$", color: "#2775ca", cg: "usd-coin",           bin: "USDCUSDT" },
  { code: "SOL",  name: "Solana",              sym: "◎", symbol: "◎", color: "#9945ff", cg: "solana",             bin: "SOLUSDT" },
  { code: "BNB",  name: "BNB (Binance Coin)",  sym: "B",  symbol: "B",  color: "#f0b90b", cg: "binancecoin",        bin: "BNBUSDT" },
  { code: "TON",  name: "Toncoin",             sym: "T",  symbol: "T",  color: "#0098ea", cg: "the-open-network",   bin: "TONUSDT" },
];

const ALL = [...CURRENCIES, ...CRYPTO];
const RATES_KEY = "valmet-rates-v1";
const byCode = Object.fromEntries(ALL.map((c) => [c.code, c]));

/** Иконка валюты: флаг или цветной кружок криптовалюты */
function iconHTML(c) {
  return c.flag
    ? `<span class="flag">${c.flag}</span>`
    : `<span class="crypto-badge" style="--cc:${c.color}">${c.sym}</span>`;
}

/* ---------- Состояние ---------- */

const state = {
  rates: null,          // курсы относительно USD: { USD: 1, EUR: …, BTC: … }
  from: "USD",
  to: "EUR",
  updatedRaw: null,     // ISO-метка обновления от API
  updatedDate: null,    // строка «дата» от currency-api
  updatedCached: null,  // строка обновления из локального кеша
  fromCache: false,     // курсы взяты из кеша
  source: "",
  cryptoSource: "",    // откуда взяты криптокурсы
  cryptoFailed: false,  // криптокурсы не удалось получить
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
  n.toLocaleString(lang === "en" ? "en-US" : "ru-RU", { minimumFractionDigits: min, maximumFractionDigits: max });

/** Количество знаков после запятой для показа курса */
function rateDecimals(v) {
  const a = Math.abs(v);
  if (a >= 100) return 2;
  if (a >= 1) return 4;
  if (a >= 0.0001) return 6;
  return 8; // мелкие криптокурсы (например, BTC за 1 рубль)
}

/** Формат результата: для мелких сумм показываем больше знаков */
function fmtResult(n) {
  if (!Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1) return fmt(n, 2, 2);
  if (a >= 0.01) return fmt(n, 4, 4);
  if (a >= 0.0001) return fmt(n, 6, 6);
  return fmt(n, 8, 8);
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
    state.updatedRaw = data.time_last_update_utc;
    state.updatedCached = null;
    state.fromCache = false;
    state.source = "open.er-api.com";
    saveCache();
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
    state.updatedDate = data.date || null;
    state.updatedCached = null;
    state.fromCache = false;
    state.source = "currency-api (jsDelivr)";
    saveCache();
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
    state.updatedCached = cached.updatedRaw || cached.updated || null;
    state.fromCache = true;
    state.source = "локальный кеш";
    renderAll();
    return;
  }

  showError();
}

/* ---------- Криптовалюты ---------- */

/** Доступные криптовалюты (для которых есть курс) */
function cryptoAvailable() {
  if (!state.rates) return [];
  return CRYPTO.filter((c) => Number.isFinite(state.rates[c.code]));
}

function mergeCrypto(units, source) {
  if (!Object.keys(units).length) return;
  state.rates = { ...(state.rates || {}), ...units };
  state.cryptoSource = source;
  state.cryptoFailed = false;
  saveCache();
  renderAll();
}

async function fetchCrypto() {
  // 1) CoinGecko — бесплатно, без ключа, CORS открыт
  try {
    const ids = CRYPTO.map((c) => c.cg).join(",");
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`,
      { cache: "no-store" }
    );
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const units = {};
    for (const c of CRYPTO) {
      const p = data[c.cg] && data[c.cg].usd;
      if (Number.isFinite(p) && p > 0) units[c.code] = 1 / p;
    }
    if (!Object.keys(units).length) throw new Error("empty payload");
    mergeCrypto(units, "CoinGecko");
    return;
  } catch (e) {
    console.warn("CoinGecko недоступен:", e.message);
  }

  // 2) Binance — бесплатно, без ключа, CORS открыт (цены в USDT ≈ USD).
  //    ВАЖНО: у Binance нет пары USDTUSDT, а запрос с невалидным символом
  //    отклоняется целиком (ошибка -1121), поэтому USDTUSDT исключаем и
  //    USDT считаем ≈ 1 USD (стейблкоин).
  try {
    const binSymbols = CRYPTO.filter((c) => c.bin !== "USDTUSDT").map((c) => `"${c.bin}"`).join(",");
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/price?symbols=[${binSymbols}]`,
      { cache: "no-store" }
    );
    if (!res.ok) throw new Error("HTTP " + res.status);
    const arr = await res.json();
    if (!Array.isArray(arr)) throw new Error("bad payload");
    const bySym = new Map(arr.map((x) => [x.symbol, parseFloat(x.price)]));
    const units = {};
    for (const c of CRYPTO) {
      const p = c.code === "USDT" ? 1 : bySym.get(c.bin);
      if (Number.isFinite(p) && p > 0) units[c.code] = 1 / p;
    }
    if (!Object.keys(units).length) throw new Error("empty payload");
    mergeCrypto(units, "Binance");
    return;
  } catch (e) {
    console.warn("Binance недоступен:", e.message);
  }

  // 3) последний шанс — локальный кеш
  const cached = loadCache();
  if (cached && cached.rates) {
    const units = {};
    for (const c of CRYPTO) {
      if (Number.isFinite(cached.rates[c.code])) units[c.code] = cached.rates[c.code];
    }
    if (Object.keys(units).length) {
      mergeCrypto(units, "локальный кеш");
      return;
    }
  }

  state.cryptoFailed = true;
  state.cryptoSource = "";
  renderAll(); // скрыть криптовалюты и обновить статус
}

function formatDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? (iso || "")
    : d.toLocaleString(lang === "en" ? "en-US" : "ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 часа

function saveCache() {
  try {
    localStorage.setItem(RATES_KEY, JSON.stringify({
      rates: state.rates,
      updatedRaw: state.updatedRaw,
      updatedDate: state.updatedDate,
      updatedCached: state.updatedCached,
      time: Date.now(),
    }));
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
  $(which + "Flag").innerHTML = iconHTML(c);
  $(which + "Code").textContent = c.code;
  $(which + "Name").textContent = cName(c);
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
    rateTextEl.textContent = t("loadingRate");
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
  ratesHeadBase.textContent = state.rates ? t("toBase") + state.from : "";
  strip.innerHTML = "";
  if (!state.rates) return;

  renderStripCards(strip, POPULAR.map((code) => byCode[code]).filter(Boolean));
  renderCryptoStrip();
}

function renderCryptoStrip() {
  const head = $("cryptoHead");
  const strip = $("cryptoStrip");
  if (!head || !strip) return;
  strip.innerHTML = "";
  const list = cryptoAvailable();
  if (!list.length) {
    head.hidden = true;
    return;
  }
  head.hidden = false;
  $("cryptoHeadBase").textContent = t("toBase") + state.from;
  renderStripCards(strip, list);
}

function renderStripCards(strip, list) {
  for (const c of list) {
    const v = state.rates[c.code] / state.rates[state.from];
    if (!Number.isFinite(v)) continue;
    const dec = rateDecimals(v);

    const card = document.createElement("button");
    card.className = "rate-card";
    card.type = "button";
    card.title = t("convertTo") + cName(c);
    card.innerHTML = `
      <span class="rc-top">${iconHTML(c)}<span class="rc-code">${c.code}</span></span>
      <span class="rc-value" data-rate-val="${v}">${fmt(v, dec)}</span>
      <span class="rc-base">${t("per1")}${state.from} → ${c.code}</span>
    `;
    card.addEventListener("click", () => {
      state.to = c.code;
      renderSelector("to");
      updateDropdownSelection("to");
      renderAll();
    });
    strip.appendChild(card);
  }
}

function renderUpdateInfo() {
  const parts = [];
  if (state.updatedRaw) parts.push(t("updated") + formatDate(state.updatedRaw));
  else if (state.updatedDate) parts.push(t("updated") + t("dateFor") + state.updatedDate);
  else if (state.updatedCached) parts.push(t("updated") + state.updatedCached);
  if (state.fromCache) parts.push(t("fromCache"));
  let txt = parts.length ? parts.join(" · ") : t("loading");
  if (state.cryptoFailed) txt += " · " + t("cryptoUnavailable");
  updateText.textContent = txt;
}

/* ---------- Конвертация ---------- */

const liveEl = $("resultLive");
let liveTimer = null;

function convert() {
  if (!state.rates) return; // курсы ещё не загружены — скелетон

  resultEl.classList.remove("skeleton");
  const amount = parseAmount(amountEl.value);
  const result = amount * ratePair();
  animateNumber(resultEl, result, fmtResult, 400);

  // озвучить финальный результат (с задержкой, чтобы не спамить скринридер)
  if (liveEl) {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      const c = byCode[state.to];
      liveEl.textContent = `${t("resultLive")}${fmt(result, 2, 2)} ${c ? c.symbol : state.to}`;
    }, 550);
  }
}

/* ---------- Дропдауны ---------- */

function buildDropdown(which) {
  const btn = $(which + "Btn");
  const dd = $(which + "Dropdown");
  const list = $(which + "List");
  const search = $(which + "Search");
  const chips = $(which + "Chips");
  let elements = [];   // все элементы списка: { el, code } — у заголовков code === null
  let selectable = []; // индексы в elements, которые можно выбрать
  let activeIdx = 0;

  /** Быстрые кнопки-чипы с криптовалютами (видны над списком) */
  const renderChips = (list) => {
    if (!chips) return;
    chips.innerHTML = "";
    if (!list.length) {
      chips.classList.add("hidden");
      return;
    }
    chips.classList.remove("hidden");
    for (const c of list) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.title = t("convertTo") + cName(c);
      b.innerHTML = `${iconHTML(c)}${c.code}`;
      b.addEventListener("click", () => {
        state[which] = c.code;
        closeAllDropdowns();
        renderSelector(which);
        renderAll();
      });
      chips.appendChild(b);
    }
  };

  const render = () => {
    const q = search.value.trim().toLowerCase();
    renderChips(q ? [] : cryptoAvailable()); // при поиске чипы скрываем
    list.innerHTML = "";
    elements = [];
    selectable = [];

    const groups = [
      { label: t("groupCrypto"), items: cryptoAvailable() },
      { label: t("groupFiat"), items: CURRENCIES },
    ];

    for (const g of groups) {
      const visible = g.items.filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          (c.name + " " + (c.en || "")).toLowerCase().includes(q)
      );
      if (!visible.length) continue;

      const head = document.createElement("div");
      head.className = "dropdown-group";
      head.textContent = g.label;
      head.setAttribute("role", "presentation");
      list.appendChild(head);
      elements.push({ el: head, code: null });

      for (const c of visible) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "dropdown-item";
        el.setAttribute("role", "option");
        const isSelected = state[which] === c.code;
        el.setAttribute("aria-selected", String(isSelected));
        const v = state.rates ? state.rates[c.code] / state.rates[state.from] : null;
        const rateTxt = Number.isFinite(v)
          ? `<span class="dd-rate">${fmt(v, rateDecimals(v), 0)}</span>`
          : "";
        el.innerHTML = `
          ${iconHTML(c)}
          <span class="dd-info">
            <span class="dd-code">${c.code}</span>
            <span class="dd-name">${cName(c)}</span>
          </span>
          ${rateTxt}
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
        elements.push({ el, code: c.code });
        selectable.push(elements.length - 1);
      }
    }

    if (!selectable.length) {
      const empty = document.createElement("div");
      empty.className = "dropdown-empty";
      empty.textContent = t("nothingFound");
      list.appendChild(empty);
      elements = [];
      selectable = [];
      return;
    }

    const selIdx = selectable.findIndex((i) => elements[i].code === state[which]);
    activeIdx = selIdx !== -1 ? selIdx : 0;
    highlight();
  };

  const highlight = () => {
    elements.forEach((e, i) => e.el.classList.toggle("active", selectable[activeIdx] === i));
    const cur = elements[selectable[activeIdx]];
    if (cur) cur.el.scrollIntoView({ block: "nearest" });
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
    if (e.key === "ArrowDown") { e.preventDefault(); activeIdx = Math.min(activeIdx + 1, selectable.length - 1); highlight(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); activeIdx = Math.max(activeIdx - 1, 0); highlight(); }
    else if (e.key === "Enter" && selectable[activeIdx] != null) {
      e.preventDefault();
      state[which] = elements[selectable[activeIdx]].code;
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
  // нормализуем разделитель по локали: ru «8.35» → «8,35», en «8,35» → «8.35»
  const raw = amountEl.value.trim();
  if (!raw) return;
  amountEl.value = lang === "en"
    ? raw.replace(/,/g, ".").replace(/\s/g, "")
    : raw.replace(/\./g, ",").replace(/\s/g, "");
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
  updateText.textContent = t("loading");
  fetchRates();
  fetchCrypto();
});

document.addEventListener("click", () => closeAllDropdowns());
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllDropdowns();
});

function showError() {
  errorBanner.hidden = false;
  updateText.textContent = t("ratesUnavailable");
}
function hideError() {
  errorBanner.hidden = true;
}

/* ---------- Язык интерфейса ---------- */

function applyLang() {
  document.documentElement.lang = lang;
  document.title = t("title");
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", t("desc"));

  // статичные тексты
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPh);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nAria));
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });

  // переключатель языка
  document.querySelectorAll(".lang-btn").forEach((b) => {
    const on = b.dataset.lang === lang;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
  });
  const group = document.querySelector(".lang-switch");
  if (group) group.setAttribute("aria-label", t("langAria"));

  // динамические тексты
  renderSelector("from");
  renderSelector("to");
  renderRateLine();
  renderRatesStrip();
  renderUpdateInfo();
  if (state.rates) convert();
  dropdowns.from.render();
  dropdowns.to.render();
  if (!state.rates) resultEl.textContent = fmt(0);
}

document.querySelectorAll(".lang-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.lang === lang) return;
    lang = btn.dataset.lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    applyLang();
  });
});

/* ---------- Старт ---------- */

(function init() {
  applyLang(); // статика + селекторы в сохранённом языке

  // мгновенный рендер из СВЕЖЕГО кеша, чтобы не было пустого экрана
  const cached = loadCache();
  if (cached && cached.rates && cacheIsFresh(cached)) {
    state.rates = cached.rates;
    state.updatedCached = cached.updatedRaw || cached.updated || null;
    state.fromCache = true;
    renderAll();
  } else {
    renderSelector("from");
    renderSelector("to");
    dropdowns.from.render();
    dropdowns.to.render();
  }
  fetchRates();
  fetchCrypto();
})();
