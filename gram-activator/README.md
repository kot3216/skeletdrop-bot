# 💎 Gram Активатор

Telegram bot that accepts a 75 Telegram Stars (XTR) payment, collects the buyer's @username, and notifies the administrator for manual fulfillment.

## Environment variables

- `BOT_TOKEN` — bot token from @BotFather. Store as a private environment variable; never commit it.
- `ADMIN_ID` — administrator Telegram numeric ID (default: `6006668545`).

## Run locally

```bash
npm install
BOT_TOKEN=your_new_token ADMIN_ID=6006668545 npm start
```

## Deploy on Render

Create a **Background Worker** from this repository:
- Root Directory: `gram-activator`
- Build Command: `npm install`
- Start Command: `npm start`
- Add environment variables `BOT_TOKEN` and `ADMIN_ID`.

Attach a persistent disk mounted at `/opt/render/project/src` or change DB_FILE to a path on a persistent disk. Without persistent storage, order records can be lost on redeploy/restart.

## Important

The bot confirms payment only after Telegram sends a successful payment update. Gram delivery is manual and is not performed by this bot. Tell buyers clearly about fulfillment timing and refund/support terms before accepting payment. Never ask for Telegram passwords or login codes.
