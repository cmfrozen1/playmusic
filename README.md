# PLAYMUSIC Station

Next.js + Tailwind CSS music search/player and Google Drive advertising slideshow.

## Setup
1. Paste `google-apps-script/Code.gs` into a Google Apps Script project. It targets Drive folder `1p0lkus6PRQfHurta1n37LTVhEVceVUhs`.
2. Deploy Apps Script as a Web app, execute as **Me**, access **Anyone**. Authorize Drive access and copy the `/exec` URL into `GAS_WEB_APP_URL` if you need to override the configured default.
3. Copy `.env.example` to `.env.local`. No YouTube API key is required.
4. Run `npm install` and `npm run dev`, or deploy the Next.js app.

## Features
- Searches YouTube directly without a YouTube Data API key. Search results are read from YouTube's public results page, so this method may stop working if YouTube changes its page structure or blocks automated requests.
- YouTube search in Thai/English with on-screen Thai/English keyboard and embedded player.
- Google Drive image upload, slideshow, manual next/previous, fullscreen.
- Upload is restricted to image files up to 10 MB. The script sets files to Anyone with link / Viewer so the public slideshow can display them. Do not upload confidential images.
- Images are served using `https://lh5.googleusercontent.com/d/FILE_ID`. Google Drive policy or caching can affect image availability.
- YouTube controls autoplay, playback, and actual volume. Browser autoplay policies may require a user click; volume slider in this starter is visual only.
- Display only content you have permission to use.
