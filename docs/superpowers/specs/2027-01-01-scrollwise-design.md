# ScrollWise design

Approved 2027-01-01. Changed the same day at the owner's request: endless feed, browser-only storage, far fewer tests, creators added from a single link, recommendations, and 60 starting creators. Changed again that day after the first version was tried: the feed became continuous video in the style of Reels, and all text moved to a side panel.

## Goal

A personal learning feed for the moment you reach for your phone. Each swipe gives a short video from a chosen creator, and next to it an idea with a source you can inspect and a way to remember or apply it. Success is what you can recall tomorrow. Watch time, likes, outrage and follower counts are never ranking inputs.

## Decisions

| Topic | Decision | Reason |
| --- | --- | --- |
| Framework | Angular 22, standalone, zoneless, signals, OnPush, strict TypeScript | Angular 21 support ends June 2027; 22 runs to June 2028 |
| Backend | None | The core needs no secrets and no shared state |
| Firebase | Not in v1 | One user, one browser. JSON export/import covers moving data |
| Hosting | GitHub Pages, published by `npm run deploy` | One command creates the repository and publishes; nothing deploys on push |
| Language | Hebrew RTL by default; English toggle changes the interface only. A separate choice shows videos in Hebrew only or in every language | Cards are Hebrew in v1. Creators in other languages are hidden, not removed |
| Launch content | 36 cards, 4 in each of 9 topics; 60 creators, 20 per platform | AI was added as a topic; self-help sits under habits |
| Styling | SCSS with CSS custom properties and logical properties | One stylesheet serves RTL and LTR |
| Storage | IndexedDB through `idb` | Small, typed, no extra runtime |
| Tests | Vitest for feed, review, links and backup; one Playwright smoke test | Personal app |

## Structure

```
src/app/
  domain/     pure TypeScript: feed, review schedule, link parser, backup
  core/       storage, state, YouTube lists and player, link lookup, feed session, text in both languages
  content/    cards and starting creators
  features/   feed, creators, library, settings (lazy routes)
  ui/         icon, embed, idea, recall question
tools/        publishing, icon generator, 404.html copy
```

`domain/` imports nothing from Angular or the browser, and takes time and randomness as arguments.

## Content

Each card has: id, type, topics, language, title, body, application, source (title, author or institution, canonical URL), review status, recall question and recall answer.

Review status moves `draft`, `source-checked`, `approved`. `source-checked` means the cited page was opened and supports the claim. `approved` means the owner has also read the Hebrew. The app labels a card that is not approved.

No invented citations, copied passages or fabricated quotes. Cards that could not be verified were dropped or rewritten.

## Feed

The feed is videos and nothing else: swipe, and the next one plays. Everything to read is in a side panel.

- Each screen is one video with a slim bar below it: creator and title, sound, save, panel. Nothing is drawn over the player, which YouTube forbids.
- One YouTube player stays alive for the whole visit and changes video. That keeps the sound on between videos. The still picture of the next video shows while it loads.
- Sound is on by default. When the browser blocks it, the video plays silently and the sound button lights up until the reader taps it.
- A finished video starts over. A removed or blocked video is skipped.
- Instagram and Facebook videos added by link use their own embed, loaded when reached. Both need a tap to play: Instagram has no autoplay, and Facebook's autoplay setting did not start videos in testing.
- The side panel pauses the video and resumes it on closing. It holds the title, a link to the original, an idea on the same topic with its source, feedback, the reason the video appeared, and pausing the creator. Feedback that rejects a video moves on to the next one.
- The idea is a card whose main topic is one of the video's topics, least used first. It is presented as related, not as a summary of the video.
- Without a connection, or in text-only mode, the feed shows the cards themselves.

Order:

- Endless. New items first; when they run out, the ones shown longest ago return, labelled as seen.
- At most two videos per creator in any 15, never consecutive, and a turn penalty so a channel with 200 videos does not crowd out one with 12.
- Excluded: blocked topics, paused or unapproved creators, items marked not relevant or not reliable. These apply at once.
- Topic preferences learned from feedback apply from the next sitting.

## Review schedule

Up to five due questions a day. Missed: tomorrow. Remembered: 1, 3, 7, then 21 days. Dates use the local calendar day, supplied by an injected clock.

## Creators and video

- Pasted links are parsed locally against exact HTTPS hostnames and supported paths. Pasted HTML is never executed.
- Lookups go only to the official oEmbed endpoints of YouTube and Facebook. Instagram's does not name the creator, so the reader types the username shown on the embed.
- A link whose length is unknown needs confirmation that it is a short video.
- YouTube: the official embedded player lists a channel's Shorts (`UUSH` playlist, up to 200, undocumented prefix). Cached for 24 hours on the device. Needs the channel id.
- Instagram and Facebook: no listing without an approved account. Creators who also have a YouTube channel with Shorts are listed from there, and a channel followed on several platforms is listed once. The others contribute only clips added by link, and the creators screen says so.
- Recommendations come only from a reviewed list in the app, ranked by topics followed and liked. Nothing is added without a tap.
- One player at a time. It is destroyed when the reader leaves the feed, and paused when the app is in the background.
- YouTube embeds must send a Referer, so the page must not suppress it.

## Platform limits

- Safari has no share target; paste is the path on iPhone.
- Safari can delete an uninstalled site's storage after 7 days without interaction. Installed home screen apps are exempt but have separate storage, so the app suggests installing early.
- GitHub Pages cannot set response headers. Content Security Policy is delivered in a meta tag.
- GitHub Pages has no route fallback. The build copies `index.html` to `404.html`.

## Later

More cards, Ollama summaries, topic map, sync between devices.

## Not in scope for v1

Sign-in, cross-device sync, server code, scraping, downloading or rehosting media, streaks, ads.
