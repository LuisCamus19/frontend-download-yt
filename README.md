# 🎨 Media Converter (YouTube & X) - Frontend Client

This repository contains the web client for the YouTube & X Multimedia Converter platform. Built with **Angular 20** and **Tailwind CSS v4**, it provides a fast, minimalist, ad-free interface with **Light / Dark mode** support to convert and download audio (MP3) and video (MP4) directly from the companion NestJS backend.

---

## ⚡ Key Features

- **Modern Minimalist UI (Light & Dark Mode):** Built with Tailwind CSS v4, featuring a persistent light/dark theme toggle (respecting system preferences on first load without flicker).
- **YouTube & X Support:** Automatically validates and detects YouTube (`watch`, `shorts`, `live`, `embed`, `youtu.be`) and X/Twitter (`status`) links aligned with the backend rules.
- **Instant YouTube Preview:** Displays video thumbnail, title, and channel via YouTube's public `oEmbed` endpoint (zero backend load or cookies).
- **Granular State Control:** Powered by **Angular Signals** (`signal`, `computed`) and modern Angular control flow (`@if`, `@for`).
- **Download Progress & Cancellation:** Tracks binary transfer progress via `HttpClient` events (`reportProgress: true`) and lets users cancel an active download immediately.
- **Clear Toast Feedback:** Parses backend error payloads (including `Blob` error responses) and displays styled floating toast notifications.

---

## 🛠️ Tech Stack

- **Framework:** Angular 20 (Standalone Components + Signals)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`)
- **HTTP Client:** Angular `HttpClient` (`withFetch()`)
- **Deployment:** Vercel (`vercel.json` SPA rewrite)

---

## 🚀 Getting Started

### Installation

```bash
npm ci
```

### Development Server (Local Backend)

Running `npm start` automatically uses `src/environments/environment.development.ts`, which points to `http://localhost:3000`:

```bash
npm start
```

Open `http://localhost:4200/` in your browser.

### Production Build

Compiles the SPA using `src/environments/environment.ts` (production API URL):

```bash
npm run build
```

### Unit Tests

```bash
npm test
```

For headless execution (CI / Linux with Chrome installed):

```bash
CHROME_BIN=/usr/bin/google-chrome-stable npx ng test --watch=false --browsers=ChromeHeadless
```

---

## 🔌 API Integration

- **Development:** `src/environments/environment.development.ts` → `http://localhost:3000`
- **Production:** `src/environments/environment.ts` → deployed NestJS backend URL
