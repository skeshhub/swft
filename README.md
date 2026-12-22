# Swft

Buy, Sell and Connect instantly. A React + Vite marketplace app for finding original vendors, viewing products and reviews, chatting, following vendor statuses, and reaching sellers by call or WhatsApp.

## Getting Started

```bash
npm install
npm run dev       # local dev server
npm run build     # production build in dist/
npm run preview   # preview production build
```

## Single-File Build

```bash
node build-single.mjs   # outputs dist-single/swft.html
```

## Configuration

Without the Claude artifact runtime, the app stores data locally in the browser (`localStorage`).
You can adjust `COUNTRY` (WhatsApp country code), `POST_COST`, `MAX_PRODUCTS`, and `DEMO_TOPUP` in `src/util.js`.
