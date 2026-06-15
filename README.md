# Stock Broker Client Dashboard

A static stock broker client dashboard built with plain HTML, CSS, and JavaScript.

## What It Does

- Logs a user in with an email address.
- Lets each user subscribe to supported stock tickers: `GOOG`, `TSLA`, `AMZN`, `META`, `NVDA`.
- Saves each user's subscriptions separately in `localStorage`.
- Keeps the active login separate per browser tab with `sessionStorage`, so two tabs can represent two different users.
- Simulates a live market every second with random-walk price movement.
- Updates the dashboard without refreshing the page.
- Shows price movement, daily change, high, low, sector, mini charts, summary metrics, and an activity feed.

## How To Run

Open `index.html` directly in a browser.

## Interview Demo Flow

1. Open `index.html`.
2. Log in as `alice@example.com`.
3. Subscribe to `GOOG` and `TSLA`.
4. Watch prices, mini charts, summary metrics, and the activity feed update.
5. Open the same file in a second tab.
6. Log in as `bob@example.com`.
7. Subscribe to `AMZN` and `NVDA`.
8. Show that Alice and Bob have separate watchlists.
9. Refresh a tab and show that the user's subscriptions are still saved.
10. Try subscribing to the same ticker twice from the input to show duplicate prevention.

## Technical Notes

- No external stock API is used because the requirement allows random generated prices.
- The market simulation is stored under one shared localStorage key, so multiple tabs can observe the same simulated market data.
- User watchlists are stored under email-specific keys.
- The app uses no backend and no build tools, making it simple to review and run.
