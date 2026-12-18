const API_URL = "https://open.er-api.com/v6/latest/USD";
const REFRESH_MS = 10 * 60 * 1000;
const DEFAULT_FROM = "SGD";
const DEFAULT_TO = "USD";

const form = document.getElementById("converter-form");
const amountInput = document.getElementById("amount");
const fromSelect = document.getElementById("from");
const toSelect = document.getElementById("to");
const fromFlag = document.getElementById("from-flag");
const toFlag = document.getElementById("to-flag");
const resultEl = document.getElementById("result");
const rateInfoEl = document.getElementById("rate-info");
const errorEl = document.getElementById("error");
const swapBtn = document.getElementById("swap");

let rates = null;

// Встроенные SVG-флаги для нескольких валют (без сети)
const FLAG_SVG = {
  USD: () => {
    let s = "";
    for (let i = 0; i < 13; i++) {
      s += `<rect x="0" y="${i * (60 / 13)}" width="60" height="${60 / 13}" fill="${i % 2 ? "#fff" : "#b22234"}"/>`;
    }
    s += `<rect width="26" height="32" fill="#3c3b6e"/>`;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        s += `<circle cx="${3 + c * 6}" cy="${3 + r * 6.5}" r="1" fill="#fff"/>`;
      }
    }
    return s;
  },
  SGD: () =>
    `<rect width="60" height="30" fill="#ef3340"/>` +
    `<rect y="30" width="60" height="30" fill="#fff"/>` +
    `<circle cx="16" cy="15" r="8" fill="#fff"/>` +
    `<circle cx="19" cy="13" r="7" fill="#ef3340"/>` +
    [[32, 12], [37, 16], [35, 22], [29, 22], [27, 16]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#fff"/>`)
      .join(""),
  EUR: () => {
    let s = `<rect width="60" height="60" fill="#003399"/>`;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      s += `<circle cx="${30 + 18 * Math.cos(a)}" cy="${30 + 18 * Math.sin(a)}" r="2" fill="#ffcc00"/>`;
    }
    return s;
  },
  RUB: () =>
    `<rect width="60" height="20" fill="#fff"/>` +
    `<rect y="20" width="60" height="20" fill="#0039a6"/>` +
    `<rect y="40" width="60" height="20" fill="#d52b1e"/>`,
  KGS: () =>
    `<rect width="60" height="60" fill="#e8112d"/>` +
    `<circle cx="30" cy="30" r="11" fill="#ffef00"/>` +
    `<circle cx="30" cy="30" r="6" fill="#e8112d"/>`,
};

// Валюта -> код страны (ISO 3166-1 alpha-2) для загрузки флага с flagcdn.com
const CURRENCY_COUNTRY = {
  AED: "ae", AFN: "af", ALL: "al", AMD: "am", ANG: "cw", AOA: "ao", ARS: "ar",
  AUD: "au", AWG: "aw", AZN: "az", BAM: "ba", BBD: "bb", BDT: "bd", BGN: "bg",
  BHD: "bh", BIF: "bi", BMD: "bm", BND: "bn", BOB: "bo", BRL: "br", BSD: "bs",
  BTN: "bt", BWP: "bw", BYN: "by", BZD: "bz", CAD: "ca", CDF: "cd", CHF: "ch",
  CLP: "cl", CNY: "cn", COP: "co", CRC: "cr", CUP: "cu", CVE: "cv", CZK: "cz",
  DJF: "dj", DKK: "dk", DOP: "do", DZD: "dz", EGP: "eg", ERN: "er", ETB: "et",
  FJD: "fj", FKP: "fk", GBP: "gb", GEL: "ge", GGP: "gg", GHS: "gh", GIP: "gi",
  GMD: "gm", GNF: "gn", GTQ: "gt", GYD: "gy", HKD: "hk", HNL: "hn", HTG: "ht",
  HUF: "hu", IDR: "id", ILS: "il", IMP: "im", INR: "in", IQD: "iq", IRR: "ir",
  ISK: "is", JEP: "je", JMD: "jm", JOD: "jo", JPY: "jp", KES: "ke", KHR: "kh",
  KMF: "km", KPW: "kp", KRW: "kr", KWD: "kw", KYD: "ky", KZT: "kz", LAK: "la",
  LBP: "lb", LKR: "lk", LRD: "lr", LSL: "ls", LYD: "ly", MAD: "ma", MDL: "md",
  MGA: "mg", MKD: "mk", MMK: "mm", MNT: "mn", MOP: "mo", MRU: "mr", MUR: "mu",
  MVR: "mv", MWK: "mw", MXN: "mx", MYR: "my", MZN: "mz", NAD: "na", NGN: "ng",
  NIO: "ni", NOK: "no", NPR: "np", NZD: "nz", OMR: "om", PAB: "pa", PEN: "pe",
  PGK: "pg", PHP: "ph", PKR: "pk", PLN: "pl", PYG: "py", QAR: "qa", RON: "ro",
  RSD: "rs", RWF: "rw", SAR: "sa", SBD: "sb", SCR: "sc", SDG: "sd", SEK: "se",
  SHP: "sh", SLE: "sl", SLL: "sl", SOS: "so", SRD: "sr", SSP: "ss", STN: "st",
  SYP: "sy", SZL: "sz", THB: "th", TJS: "tj", TMT: "tm", TND: "tn", TOP: "to",
  TRY: "tr", TTD: "tt", TWD: "tw", TZS: "tz", UAH: "ua", UGX: "ug", USD: "us",
  UYU: "uy", UZS: "uz", VES: "ve", VND: "vn", VUV: "vu", WST: "ws", XAF: "cm",
  XCD: "ag", XOF: "sn", XPF: "pf", YER: "ye", ZAR: "za", ZMW: "zm", ZWL: "zw",
};

function showCodeFlag(el, code) {
  el.classList.add("code-only");
  el.textContent = code;
}

function renderFlag(el, code) {
  const draw = FLAG_SVG[code];
  if (draw) {
    el.classList.remove("code-only");
    el.innerHTML = `<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice">${draw()}</svg>`;
    return;
  }

  const country = CURRENCY_COUNTRY[code];
  if (country) {
    el.classList.remove("code-only");
    const img = document.createElement("img");
    img.src = `https://flagcdn.com/w80/${country}.png`;
    img.alt = `${code} flag`;
    img.style.cssText = "width:100%;height:100%;object-fit:cover;display:block;";
    // Если картинка не загрузилась (нет сети) — показываем код валюты
    img.onerror = () => {
      if (el.contains(img)) showCodeFlag(el, code);
    };
    el.replaceChildren(img);
    return;
  }

  showCodeFlag(el, code);
}

function updateFlags() {
  renderFlag(fromFlag, fromSelect.value);
  renderFlag(toFlag, toSelect.value);
}

function fillSelects(codes) {
  for (const select of [fromSelect, toSelect]) {
    select.innerHTML = "";
    for (const code of codes) {
      const opt = document.createElement("option");
      opt.value = code;
      opt.textContent = code;
      select.appendChild(opt);
    }
  }
  fromSelect.value = codes.includes(DEFAULT_FROM) ? DEFAULT_FROM : codes[0];
  toSelect.value = codes.includes(DEFAULT_TO) ? DEFAULT_TO : codes[1];
}

async function loadRates() {
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error("Network error");

    const data = await res.json();
    if (data.result !== "success") throw new Error("API error");

    rates = data.rates;

    if (!fromSelect.options.length) {
      fillSelects(Object.keys(rates).sort());
    }

    clearError();
    convert();
  } catch (e) {
    console.error(e);
    showError("Could not load exchange rates. Check your connection.");
  }
}

function convert() {
  updateFlags();

  if (!rates) {
    resultEl.value = "";
    rateInfoEl.textContent = "";
    return;
  }

  const amount = parseFloat(amountInput.value);
  const from = fromSelect.value;
  const to = toSelect.value;

  if (!amount || amount <= 0) {
    resultEl.value = "";
    rateInfoEl.textContent = "";
    return;
  }

  if (!rates[from] || !rates[to]) {
    resultEl.value = "";
    rateInfoEl.textContent = "";
    showError("Unknown currency");
    return;
  }

  clearError();

  // Конвертация через базовую валюту API (USD)
  const rate = rates[to] / rates[from];
  resultEl.value = (amount * rate).toFixed(2);
  rateInfoEl.textContent = `1 ${from} = ${rate.toFixed(4)} ${to}`;
}

function swapCurrencies() {
  const tmp = fromSelect.value;
  fromSelect.value = toSelect.value;
  toSelect.value = tmp;
  convert();
}

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.classList.remove("hidden");
}

function clearError() {
  errorEl.textContent = "";
  errorEl.classList.add("hidden");
}

amountInput.addEventListener("input", convert);
fromSelect.addEventListener("change", convert);
toSelect.addEventListener("change", convert);
swapBtn.addEventListener("click", swapCurrencies);
form.addEventListener("submit", (e) => {
  e.preventDefault();
  convert();
});

loadRates();
setInterval(loadRates, REFRESH_MS);
