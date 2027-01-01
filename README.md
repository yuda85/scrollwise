# ScrollWise

A personal, installable learning feed for the moment you reach for your phone. Swipe from one short video to the next, all from creators you chose. A side panel over the video holds an idea on the same topic, with its source. Hebrew, right to left, with an English interface option, and a choice between Hebrew videos only and every language.

There is no account, no server and no tracking. Everything you save stays in your browser.

## Run it

Needs Node 22 and, for the smoke test, Google Chrome.

```bash
npm install
npm start          # http://localhost:4200
npm test           # feed, review schedule, link parsing, backup files
npm run smoke      # builds like GitHub Pages, then one full pass in Chrome with a stand-in for YouTube
```

## Add a creator

Open **יוצרים** and paste a link to one video or to the creator's page. On Android, after installing, share straight from the other app to ScrollWise. iPhone does not support this, so paste the link.

| Platform | What the app finds from one video link | What appears in the feed |
| --- | --- | --- |
| YouTube | Title and creator | That video. All their Shorts when the channel id is known: the built-in creators, a `youtube.com/channel/UC…` link, or any link once you add a key |
| Facebook | Title and page | That video |
| Instagram | Nothing, so you type the username shown on the video | That reel |

Instagram and Facebook do not let an app without an approved account list a creator's reels. Most of the built-in Instagram and Facebook creators also post Shorts on their own YouTube channel, so the feed takes their videos from there. The creators screen says which ones only show videos you add by link.

### Optional YouTube key

With a key, a link to any single video is enough to load the whole channel. Create a YouTube Data API v3 key in the Google Cloud console, restrict it to that API and to your site's address, and paste it in **הגדרות**. It stays on the device and is left out of exported files. Nothing in this repository needs a secret.

## Edit the content

- Cards: `src/app/content/cards.ts`. `source-checked` means the cited page was opened and supports the text. Change it to `approved` after you have read the Hebrew. Until then the app labels the card.
- Creators: `src/app/content/presets.ts`.
- Icons: replace `brand/logo.webp` and run `python tools/make_icons.py` (needs Pillow).

## Publish to GitHub Pages

```bash
npm run deploy                      # or: npm run deploy "what changed"
```

Needs the [GitHub CLI](https://cli.github.com). The first run signs you in, creates a public repository called `scrollwise`, turns Pages on, publishes, and prints the address. Later runs send only what changed. Nothing is published unless you run it.

- On a free plan GitHub Pages needs a public repository, so anyone can read the code and the card texts. What you save in the app stays on your device and is never part of it.
- Commits use GitHub's private address for your account, not your email.
- It stops if a file seems to hold a secret key, or if you already have another repository with that name.

## Good to know

- Install the app to your home screen. Safari can erase the data of a site that was not opened for 7 days, but not of an installed app. The installed app starts empty, so export first if you already saved things.
- Browsers block sound until you touch the page. The first video may start silent, with the sound button lit. One tap turns sound on for the videos that follow.
- The buttons are below the video and not on it because YouTube does not allow anything in front of its player.
- Only YouTube videos start by themselves. A video you added from Instagram or Facebook needs a tap.
- Offline, or with **טקסט בלבד** on, the feed shows the cards themselves. You also get saved ideas, the bookshelf and review. Videos need a connection and are never stored.
- Channel lists come from YouTube's official embedded player, using a playlist prefix (`UUSH`) that YouTube does not document. If it stops working, the creators screen says so and everything else carries on.
