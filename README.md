# Time for Bozos — Telegram timestamp bot

This inserts **native Telegram timestamps**. Everyone sees the same instant in their own timezone, like Discord timestamps. It does not send a fixed list of three local times.

**Status:** source code is ready and locally tested. A real Telegram bot has not been registered or deployed from this chat. BotFather setup and a deployed webhook are required before it works in Telegram.

## What using it looks like

In a Telegram chat, type your actual bot username, followed by:

```text
@YourBozoTimeBot tomorrow 6:30 PM IST
```

Tap one of the offered results:

- **Date & time:** date and time in each reader's timezone.
- **Time only:** local time for each reader.
- **Countdown / time ago:** a relative timestamp that Telegram updates.

The username above is a placeholder. Use the username you register with BotFather.

More inputs:

```text
2027-07-01 18:30 ET
14:00 Europe/London
2027-07-01 6:30 PM IST
now
```

With no timezone, the input defaults to **India**. With no date, it means **today in the input timezone**, even if the time has already passed. Use `tomorrow` or an explicit date when needed. `ET`, `EST`, and `EDT` all mean New York's timezone with automatic daylight saving; they are not fixed UTC offsets. Invalid spring-forward times are rejected. Repeated fall-back times offer both occurrences.

Telegram's native timestamp date range is from 1970 to roughly three years in the future. Use an updated Telegram client. A client that cannot render the entity may show the supplied UTC fallback.

## 1. Create the bot

1. Open the official [@BotFather](https://t.me/BotFather) in Telegram.
2. Send `/newbot`.
3. Choose a display name, for example **Time for Bozos**.
4. Choose an available username, for example a unique name ending in `bot`.
5. Keep the bot token private. You will enter it locally in the setup script; do not put it in GitHub, the HTML file, or a chat.
6. Send `/setinline`, choose your bot, and enter this placeholder: `tomorrow 6:30 PM IST`.

## 2. Deploy the code to Netlify

This package contains a **serverless bot function**, so use a Git-connected Netlify build or Netlify CLI. The drag-and-drop method used for the earlier static HTML page alone will not deploy this bot's source function.

1. Extract this ZIP.
2. Put the extracted contents in a GitHub repository, preserving the folders. `netlify.toml` should be at the repository root, alongside `package.json`.
3. In Netlify, import that repository as a project. Its checked-in configuration supplies:
   - Build command: `npm test && npm run build`
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
4. Generate a random webhook secret locally with Python:

   ```sh
   python -c "import secrets; print(secrets.token_urlsafe(32))"
   ```

   On Windows you can use `py` instead of `python`.
5. In Netlify's environment variables, set the following for **Functions** (or all scopes):

   | Variable | Value |
   | --- | --- |
   | `TELEGRAM_WEBHOOK_SECRET` | The random secret from the previous step. Keep it for setup. |
   | `DEFAULT_TIMEZONE` | `Asia/Kolkata` |
   | `BOT_USERNAME` | Your registered username, without `@` |

6. Deploy or redeploy after setting the variables. Wait for a successful build.
7. Keep the deployed site available to Telegram over public HTTPS. Use the production URL for the next step.

The bot token is **not needed in Netlify**. The webhook function checks Telegram's secret header and returns Bot API instructions directly in its response. The token is only used locally to register the webhook.

Your existing mobile time calculator is included at the site's home page in `public/index.html`.

## 3. Connect Telegram to the deployed function

Open a terminal in the extracted folder and run:

```sh
python scripts/setup.py
```

Or on Windows:

```powershell
py scripts/setup.py
```

The script asks for:

1. Your site's HTTPS URL, such as `https://your-site.netlify.app`.
2. The bot token from BotFather (hidden while typed).
3. The same webhook secret you added to Netlify (hidden while typed).

It registers bot commands and the webhook, then reads back the webhook URL. It does not write the token or secret to disk. Setting a webhook routes subsequent updates for this bot to the new URL, replacing any previous webhook; use the bot you intend to run here.

## 4. Test in Telegram

1. Open the bot's private chat and send `/start`.
2. Send `/time tomorrow 6:30 PM IST`.
3. In a chat, type `@YourActualBotUsername tomorrow 6:30 PM IST`.
4. Tap **Date & time** to send the native timestamp.
5. Ask a person in another timezone to view it: they should see that same instant in their own timezone.

The inline bot doesn't need to be added to the group to be invoked there. If no inline results appear, confirm `/setinline` is enabled and the webhook secret matches Netlify's environment variable.

## Checks and implementation

No runtime npm dependencies. Node 20+ is sufficient; Netlify is configured for Node 22. Python 3 is used only by the local setup script.

```sh
npm test
npm run build
```

The included 16 tests cover date/time parsing, cross-midnight input dates, UTC conversion, automatic Eastern daylight saving, skipped/repeated hours, Telegram entity offsets, inline replies, and webhook authentication.

These are local tests. Live Telegram delivery has not been tested without your bot registration and hosting. Returning an API method in a webhook response does not provide a separate API success result, so the final Telegram test is part of setup.

## Files

| Path | Purpose |
| --- | --- |
| `public/index.html` | Your mobile-friendly time calculator |
| `lib/time.mjs` | Parsing, timezone conversion and native entities |
| `lib/bot.mjs` | Inline results and private/group command handling |
| `netlify/functions/telegram.mjs` | Authenticated webhook |
| `scripts/setup.py` | Local webhook/command registration |
| `test/bot.test.mjs` | Behavior and authentication tests |

## Official references

- [Telegram inline bots](https://core.telegram.org/bots/inline)
- [Telegram native date/time formatting](https://core.telegram.org/bots/api#date-time-entity-formatting)
- [Date formatting announcement](https://telegram.org/blog/member-tags-disable-sharing-and-more)
- [Webhook registration](https://core.telegram.org/bots/api#setwebhook)
- [Replying through webhook responses](https://core.telegram.org/bots/api#making-requests-when-getting-updates)
- [Netlify Functions](https://docs.netlify.com/build/functions/get-started/)

The included web app's map uses Natural Earth geometry via world-atlas 2.0.2; its SVG is embedded and makes no external map requests.
