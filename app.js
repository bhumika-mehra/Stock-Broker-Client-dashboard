const SUPPORTED_STOCKS = [
  { ticker: "GOOG", name: "Alphabet Inc.", sector: "Communication Services", basePrice: 178.84, volatility: 0.006 },
  { ticker: "TSLA", name: "Tesla Inc.", sector: "Consumer Discretionary", basePrice: 182.12, volatility: 0.012 },
  { ticker: "AMZN", name: "Amazon.com Inc.", sector: "Consumer Discretionary", basePrice: 184.59, volatility: 0.007 },
  { ticker: "META", name: "Meta Platforms Inc.", sector: "Communication Services", basePrice: 501.88, volatility: 0.009 },
  { ticker: "NVDA", name: "NVIDIA Corp.", sector: "Technology", basePrice: 121.55, volatility: 0.014 }
];

const MARKET_KEY = "stockBroker.marketSnapshot.v2";
const CURRENT_USER_KEY = "stockBroker.currentUser";
const MAX_HISTORY = 24;
const MAX_FEED_ITEMS = 8;

const elements = {
  loginView: document.querySelector("#loginView"),
  dashboardView: document.querySelector("#dashboardView"),
  loginForm: document.querySelector("#loginForm"),
  emailInput: document.querySelector("#emailInput"),
  loginError: document.querySelector("#loginError"),
  userEmail: document.querySelector("#userEmail"),
  marketStatus: document.querySelector("#marketStatus"),
  logoutButton: document.querySelector("#logoutButton"),
  subscribeForm: document.querySelector("#subscribeForm"),
  tickerInput: document.querySelector("#tickerInput"),
  stockButtons: document.querySelector("#stockButtons"),
  dashboardMessage: document.querySelector("#dashboardMessage"),
  subscriptionCount: document.querySelector("#subscriptionCount"),
  watchlistValue: document.querySelector("#watchlistValue"),
  bestMover: document.querySelector("#bestMover"),
  lastTick: document.querySelector("#lastTick"),
  emptyState: document.querySelector("#emptyState"),
  quotesGrid: document.querySelector("#quotesGrid"),
  sortButton: document.querySelector("#sortButton"),
  clearFeedButton: document.querySelector("#clearFeedButton"),
  activityFeed: document.querySelector("#activityFeed"),
  sampleUsers: document.querySelectorAll(".sample-user")
};

const state = {
  userEmail: sessionStorage.getItem(CURRENT_USER_KEY) || "",
  subscriptions: [],
  market: {},
  sortByPerformance: false,
  feed: [],
  timerId: null
};

function stockByTicker(ticker) {
  return SUPPORTED_STOCKS.find((stock) => stock.ticker === ticker);
}

function userStorageKey(email) {
  return `stockBroker.subscriptions.${email.toLowerCase()}`;
}

function loadSubscriptions(email) {
  try {
    const stored = JSON.parse(localStorage.getItem(userStorageKey(email)) || "[]");
    return stored.filter((ticker) => Boolean(stockByTicker(ticker)));
  } catch {
    return [];
  }
}

function saveSubscriptions() {
  localStorage.setItem(userStorageKey(state.userEmail), JSON.stringify(state.subscriptions));
}

function loadMarket() {
  try {
    const storedMarket = JSON.parse(localStorage.getItem(MARKET_KEY) || "{}");
    if (storedMarket && Object.keys(storedMarket).length > 0) {
      state.market = storedMarket;
      SUPPORTED_STOCKS.forEach((stock) => ensureMarketStock(stock.ticker));
      return;
    }
  } catch {
    state.market = {};
  }

  SUPPORTED_STOCKS.forEach((stock) => {
    const spread = stock.basePrice * 0.08;
    const firstPrice = stock.basePrice + Math.random() * spread - spread / 2;
    state.market[stock.ticker] = {
      price: roundMoney(firstPrice),
      previous: roundMoney(firstPrice),
      open: stock.basePrice,
      high: roundMoney(firstPrice),
      low: roundMoney(firstPrice),
      history: Array.from({ length: 12 }, () => roundMoney(firstPrice)),
      lastUpdated: Date.now()
    };
  });

  saveMarket();
}

function ensureMarketStock(ticker) {
  const stock = stockByTicker(ticker);
  if (!stock || state.market[ticker]) {
    return;
  }

  state.market[ticker] = {
    price: stock.basePrice,
    previous: stock.basePrice,
    open: stock.basePrice,
    high: stock.basePrice,
    low: stock.basePrice,
    history: Array.from({ length: 12 }, () => stock.basePrice),
    lastUpdated: Date.now()
  };
}

function saveMarket() {
  localStorage.setItem(MARKET_KEY, JSON.stringify(state.market));
}

function roundMoney(value) {
  return Number(value.toFixed(2));
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

function formatPercent(value) {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

function formatTime(timestamp = Date.now()) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function clearMessage() {
  elements.dashboardMessage.textContent = "";
  elements.dashboardMessage.classList.remove("success");
}

function showMessage(message, type = "error") {
  elements.dashboardMessage.textContent = message;
  elements.dashboardMessage.classList.toggle("success", type === "success");
}

function addFeed(message) {
  state.feed.unshift({
    message,
    time: Date.now()
  });
  state.feed = state.feed.slice(0, MAX_FEED_ITEMS);
  renderFeed();
}

function renderFeed() {
  elements.activityFeed.innerHTML = "";

  if (state.feed.length === 0) {
    const item = document.createElement("li");
    item.className = "empty-feed";
    item.textContent = "No activity yet.";
    elements.activityFeed.appendChild(item);
    return;
  }

  state.feed.forEach((entry) => {
    const item = document.createElement("li");
    item.innerHTML = `
      <span class="feed-dot"></span>
      <div>
        <span>${entry.message}</span>
        <time>${formatTime(entry.time)}</time>
      </div>
    `;
    elements.activityFeed.appendChild(item);
  });
}

function tickMarket() {
  const now = Date.now();

  SUPPORTED_STOCKS.forEach((stock) => {
    ensureMarketStock(stock.ticker);
    const quote = state.market[stock.ticker];
    const drift = quote.price < stock.basePrice ? 0.001 : -0.0006;
    const randomMove = Math.random() * stock.volatility * 2 - stock.volatility;
    const nextPrice = Math.max(1, quote.price * (1 + drift + randomMove));

    quote.previous = quote.price;
    quote.price = roundMoney(nextPrice);
    quote.high = Math.max(quote.high, quote.price);
    quote.low = Math.min(quote.low, quote.price);
    quote.lastUpdated = now;
    quote.history = [...quote.history, quote.price].slice(-MAX_HISTORY);
  });

  saveMarket();
  renderDashboard();
}

function startTicker() {
  stopTicker();
  loadMarket();
  tickMarket();
  state.timerId = window.setInterval(tickMarket, 1000);
  elements.marketStatus.textContent = "Live";
  elements.marketStatus.classList.add("live");
}

function stopTicker() {
  if (state.timerId) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function subscribe(tickerInput) {
  const ticker = tickerInput.trim().toUpperCase();
  const stock = stockByTicker(ticker);
  clearMessage();

  if (!stock) {
    showMessage(`${ticker || "That ticker"} is not supported. Try GOOG, TSLA, AMZN, META, or NVDA.`);
    return;
  }

  if (state.subscriptions.includes(ticker)) {
    showMessage(`${ticker} is already in this client's watchlist.`);
    return;
  }

  state.subscriptions.push(ticker);
  saveSubscriptions();
  showMessage(`${ticker} added to ${state.userEmail}.`, "success");
  addFeed(`Subscribed to ${ticker}`);
  elements.tickerInput.value = "";
  renderDashboard();
}

function unsubscribe(ticker) {
  state.subscriptions = state.subscriptions.filter((item) => item !== ticker);
  saveSubscriptions();
  showMessage(`${ticker} removed from this client.`, "success");
  addFeed(`Unsubscribed from ${ticker}`);
  renderDashboard();
}

function getSubscribedQuotes() {
  const quotes = state.subscriptions.map((ticker) => {
    const stock = stockByTicker(ticker);
    const quote = state.market[ticker];
    const change = quote.price - quote.previous;
    const dayChange = quote.price - quote.open;
    const dayChangePercent = (dayChange / quote.open) * 100;

    return {
      ...stock,
      ...quote,
      change,
      dayChange,
      dayChangePercent
    };
  });

  if (!state.sortByPerformance) {
    return quotes;
  }

  return quotes.sort((a, b) => b.dayChangePercent - a.dayChangePercent);
}

function renderStockButtons() {
  elements.stockButtons.innerHTML = "";

  SUPPORTED_STOCKS.forEach((stock) => {
    const isSubscribed = state.subscriptions.includes(stock.ticker);
    const quote = state.market[stock.ticker];
    const change = quote.price - quote.previous;
    const changeClass = change > 0 ? "up" : change < 0 ? "down" : "flat";
    const changeLabel = change > 0 ? `+${formatCurrency(change)}` : formatCurrency(change);
    const button = document.createElement("button");
    button.className = `stock-button ${changeClass}`;
    button.type = "button";
    button.disabled = isSubscribed;
    button.dataset.ticker = stock.ticker;
    button.innerHTML = `
      <span class="stock-button-head">
        <span class="stock-ticker">${stock.ticker}</span>
        <span class="stock-state">${isSubscribed ? "Active" : "Add"}</span>
      </span>
      <span class="stock-button-price">${formatCurrency(quote.price)}</span>
      <span class="stock-button-meta">${isSubscribed ? "Subscribed" : `${stock.sector} - ${changeLabel}`}</span>
    `;
    button.addEventListener("click", () => subscribe(stock.ticker));
    elements.stockButtons.appendChild(button);
  });
}

function renderSummary(quotes) {
  const watchlistValue = quotes.reduce((total, quote) => total + quote.price, 0);
  const best = quotes.reduce((winner, quote) => {
    if (!winner || quote.dayChangePercent > winner.dayChangePercent) {
      return quote;
    }
    return winner;
  }, null);
  const lastUpdated = quotes.reduce((latest, quote) => Math.max(latest, quote.lastUpdated), 0);

  elements.subscriptionCount.textContent = state.subscriptions.length;
  elements.watchlistValue.textContent = formatCurrency(watchlistValue);
  elements.bestMover.textContent = best ? `${best.ticker} ${formatPercent(best.dayChangePercent)}` : "--";
  elements.lastTick.textContent = lastUpdated ? formatTime(lastUpdated) : "--:--:--";
}

function renderQuotes() {
  const quotes = getSubscribedQuotes();
  renderSummary(quotes);

  elements.emptyState.classList.toggle("hidden", quotes.length > 0);
  elements.quotesGrid.innerHTML = "";

  quotes.forEach((quote) => {
    const movementClass = quote.change > 0 ? "up" : quote.change < 0 ? "down" : "flat";
    const changeLabel = quote.change > 0 ? `+${formatCurrency(quote.change)}` : formatCurrency(quote.change);
    const signalLabel = quote.dayChangePercent > 0.75 ? "Strong buy pressure" : quote.dayChangePercent < -0.75 ? "Sell pressure" : "Stable trading";
    const trendLabel = quote.dayChangePercent >= 0 ? "Positive day" : "Negative day";
    const card = document.createElement("article");
    card.className = `quote-card ${movementClass}`;
    card.innerHTML = `
      <div class="quote-header">
        <div>
          <div class="ticker-row">
            <div class="ticker">${quote.ticker}</div>
            <span class="trend-badge ${quote.dayChange >= 0 ? "positive" : "negative"}">${trendLabel}</span>
          </div>
          <div class="company-name">${quote.name}</div>
        </div>
        <button class="remove-button" type="button" data-remove="${quote.ticker}">Remove</button>
      </div>
      <div class="price-row">
        <div>
          <div class="price">${formatCurrency(quote.price)}</div>
          <div class="signal-text">${signalLabel}</div>
        </div>
        <div class="movement ${movementClass}">
          <span>${changeLabel}</span>
          <small>${formatPercent(quote.dayChangePercent)}</small>
        </div>
      </div>
      <div class="chart-shell">
        <canvas class="sparkline" width="360" height="96" aria-label="${quote.ticker} price history"></canvas>
      </div>
      <dl class="quote-stats">
        <div><dt>Day</dt><dd class="${quote.dayChange >= 0 ? "positive" : "negative"}">${formatPercent(quote.dayChangePercent)}</dd></div>
        <div><dt>High</dt><dd>${formatCurrency(quote.high)}</dd></div>
        <div><dt>Low</dt><dd>${formatCurrency(quote.low)}</dd></div>
        <div><dt>Sector</dt><dd>${quote.sector}</dd></div>
      </dl>
      <div class="card-footer">
        <span class="live-dot">Live</span>
        <span>Updated ${formatTime(quote.lastUpdated)}</span>
      </div>
    `;

    card.querySelector("[data-remove]").addEventListener("click", () => unsubscribe(quote.ticker));
    elements.quotesGrid.appendChild(card);
    drawSparkline(card.querySelector("canvas"), quote.history, movementClass);
  });
}

function drawSparkline(canvas, history, movementClass) {
  const context = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const padding = 8;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const range = max - min || 1;

  context.clearRect(0, 0, width, height);
  context.strokeStyle = "rgba(215, 221, 229, 0.8)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(padding, height - padding);
  context.lineTo(width - padding, height - padding);
  context.stroke();

  const lineColor = movementClass === "down" ? "#b42318" : movementClass === "up" ? "#0f7a4a" : "#5f6b7a";
  const fill = context.createLinearGradient(0, padding, 0, height);
  fill.addColorStop(0, movementClass === "down" ? "rgba(180, 35, 24, 0.2)" : movementClass === "up" ? "rgba(15, 122, 74, 0.2)" : "rgba(95, 107, 122, 0.14)");
  fill.addColorStop(1, "rgba(255, 255, 255, 0)");

  const points = history.map((price, index) => ({
    x: (index / Math.max(history.length - 1, 1)) * (width - padding * 2) + padding,
    y: height - padding - ((price - min) / range) * (height - padding * 2)
  }));

  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) {
      context.moveTo(point.x, point.y);
    } else {
      context.lineTo(point.x, point.y);
    }
  });
  context.lineTo(points[points.length - 1].x, height - padding);
  context.lineTo(points[0].x, height - padding);
  context.closePath();
  context.fillStyle = fill;
  context.fill();

  context.strokeStyle = lineColor;
  context.lineWidth = 3;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.beginPath();

  points.forEach((point, index) => {
    if (index === 0) {
      context.moveTo(point.x, point.y);
    } else {
      context.lineTo(point.x, point.y);
    }
  });

  context.stroke();

  const last = points[points.length - 1];
  context.beginPath();
  context.arc(last.x, last.y, 4, 0, Math.PI * 2);
  context.fillStyle = lineColor;
  context.fill();
}

function renderDashboard() {
  elements.userEmail.textContent = state.userEmail;
  SUPPORTED_STOCKS.forEach((stock) => ensureMarketStock(stock.ticker));
  renderStockButtons();
  renderQuotes();
}

function showDashboard(email) {
  state.userEmail = email.trim().toLowerCase();
  sessionStorage.setItem(CURRENT_USER_KEY, state.userEmail);
  state.subscriptions = loadSubscriptions(state.userEmail);
  state.feed = [];

  elements.loginView.classList.add("hidden");
  elements.dashboardView.classList.remove("hidden");
  elements.loginError.textContent = "";
  clearMessage();
  addFeed(`Logged in as ${state.userEmail}`);

  startTicker();
}

function showLogin() {
  stopTicker();
  state.userEmail = "";
  state.subscriptions = [];
  state.feed = [];
  sessionStorage.removeItem(CURRENT_USER_KEY);

  elements.dashboardView.classList.add("hidden");
  elements.loginView.classList.remove("hidden");
  elements.emailInput.focus();
}

elements.loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const email = elements.emailInput.value.trim();

  if (!email || !elements.emailInput.validity.valid) {
    elements.loginError.textContent = "Enter a valid email address to continue.";
    return;
  }

  showDashboard(email);
});

elements.subscribeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  subscribe(elements.tickerInput.value);
});

elements.tickerInput.addEventListener("input", () => {
  elements.tickerInput.value = elements.tickerInput.value.toUpperCase();
});

elements.sampleUsers.forEach((button) => {
  button.addEventListener("click", () => {
    elements.emailInput.value = button.dataset.email;
    elements.emailInput.focus();
  });
});

elements.logoutButton.addEventListener("click", showLogin);

elements.sortButton.addEventListener("click", () => {
  state.sortByPerformance = !state.sortByPerformance;
  elements.sortButton.textContent = state.sortByPerformance ? "Use subscription order" : "Sort by performance";
  addFeed(state.sortByPerformance ? "Sorted watchlist by performance" : "Restored subscription order");
  renderDashboard();
});

elements.clearFeedButton.addEventListener("click", () => {
  state.feed = [];
  renderFeed();
});

window.addEventListener("storage", (event) => {
  if (event.key === MARKET_KEY && event.newValue) {
    try {
      state.market = JSON.parse(event.newValue);
      renderDashboard();
    } catch {
      loadMarket();
    }
  }
});

loadMarket();
renderFeed();

if (state.userEmail) {
  showDashboard(state.userEmail);
} else {
  showLogin();
}
