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

// Упрощённые SVG-флаги (45px круги, как в макете)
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

function renderFlag(el, code) {
  const draw = FLAG_SVG[code];
  if (draw) {
    el.classList.remove("code-only");
    el.innerHTML = `<svg viewBox="0 0 60 60" preserveAspectRatio="xMidYMid slice">${draw()}</svg>`;
  } else {
    el.classList.add("code-only");
    el.textContent = code;
  }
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