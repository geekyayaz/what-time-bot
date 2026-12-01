# Use each sender's device timezone

This update removes the automatic India default. It uses a timezone preference stored separately for each Telegram user.

## Apply the update

1. Extract `system-time-update.zip`.
2. Upload all extracted files and folders to your existing GitHub repository, preserving their paths. This update needs more than `lib/bot.mjs`.
3. Commit to the branch Netlify deploys and wait for a successful deployment. The build command stays `npm test && npm run build`.
4. In a private chat with @WhatTimeChatBot, send `/timezone`.
5. Tap the **Use my device timezone** keyboard button.
6. The small Telegram page displays the timezone your device/browser reports. Tap **Save my timezone**.
7. Wait for the bot's **Saved your device timezone** confirmation.
8. Try `@WhatTimeChatBot tomorrow 9 PM` in another chat. It uses your saved device timezone.

Keep your existing bot username, webhook secret and webhook URL. You do not need to run the webhook setup script again. The old `DEFAULT_TIMEZONE` environment variable is ignored by the updated webhook; it can be removed from Netlify.

## What changes

- Bare times such as `9 PM` use that sender's saved device timezone.
- If the timezone hasn't been saved, the bot offers setup instead of guessing India, UTC, a country from language, or the server's timezone.
- Explicit zones override the preference: `9 PM ET` means US Eastern for that query.
- `now` represents the current instant and works without timezone setup.
- Dates such as `today` and `tomorrow` use the timezone that interprets the input.
- Native timestamps still display in each reader's own timezone.
- Daylight-saving transitions use the selected IANA timezone's rules.

Telegram's ordinary bot updates do not carry the user's device timezone. A keyboard-launched Mini App detects it using the browser's `Intl.DateTimeFormat().resolvedOptions().timeZone`, then sends the preference back through Telegram's service message. The server validates the zone and uses Telegram's authenticated sender ID to save it; browser-supplied user IDs are ignored.

## Changing devices or travelling

The bot remembers the last saved timezone for your Telegram account. It cannot silently inspect changes to a device after the Mini App closes. Use `/timezone` and sync again after travelling or changing the system timezone. Daylight-saving offset changes within the same timezone happen automatically.

Manual fallback:

```text
/timezone Europe/London
/timezone America/New_York
/timezone Asia/Kolkata
```

The same Telegram account on multiple devices shares one saved timezone. Sync from whichever device should define your input times.

## Storage and hosting

This adds the official `@netlify/blobs` dependency, pinned in `package.json` and `package-lock.json`. Netlify installs it during the Git build. The store `telegram-user-timezones` persists records across deployments. Each record contains a validated IANA timezone and update time, keyed by the authenticated Telegram sender ID. Strong reads make a newly saved setting immediately usable by another function invocation.

No new bot token or personal Netlify token is needed. Netlify Functions supplies the site's Blobs context. If storage is temporarily unavailable, the bot asks users to retry rather than silently changing the timezone; explicit timezone queries continue to work.

The `/timezone` page is intended to open from the bot's **reply-keyboard** button. Opening its public URL directly in a browser does not associate a Telegram account or save a preference.

## Changed files

- `package.json` and `package-lock.json`
- `lib/time.mjs`
- `lib/bot.mjs`
- `lib/timezone-preferences.mjs` (new)
- `lib/preference-store.mjs` (new)
- `netlify/functions/telegram.mjs`
- `public/timezone.html` (new)
- `test/bot.test.mjs`
- `test/timezone-preferences.test.mjs` (new)

## Verification

Run `npm test` and `npm run build`. Tests cover different users with different saved zones, explicit overrides, missing preferences, device synchronization, forged IDs, invalid data, storage failures, and the actual Mini App client script with a mocked Telegram bridge. Existing date/time and webhook checks remain included.

Live detection and persistence require deploying this update and completing the Telegram test above. This source update has not been deployed to your Netlify account from this chat.

Sources:
- https://core.telegram.org/bots/webapps#keyboard-button-mini-apps
- https://core.telegram.org/bots/api#webappdata
- https://core.telegram.org/bots/api#inlinequeryresultsbutton
- https://docs.netlify.com/build/data-and-storage/netlify-blobs/
