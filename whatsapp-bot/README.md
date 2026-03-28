# HomeFix WhatsApp Bot

Sends booking notifications from YOUR WhatsApp number to any service provider dynamically.

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Start the bot
npm start

# 3. Scan the QR code in terminal with your WhatsApp
#    WhatsApp → Linked Devices → Link a Device

# 4. Bot is ready — leave this running
```

## How it works

- On first run, a QR code appears in the terminal
- Scan it once with your phone — session is saved forever in .wwebjs_auth/
- Bot stays connected and sends messages when called by the Next.js website
- Each message goes to a DIFFERENT provider number fetched from Firestore

## Check bot status

Visit: http://localhost:3001/health

## Running alongside Next.js

```bash
# Terminal 1 — WhatsApp bot
cd whatsapp-bot && npm start

# Terminal 2 — Next.js website
cd homefixfix && npm run dev
```
