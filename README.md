# Channel-Trained YouTube SEO Builder

This web app reverse-engineers the publishing signature from the following YouTube channels and reuses their playbook on any video you provide:

- [@Top5News4](https://www.youtube.com/@Top5News4)
- [@TazaHalaat](https://www.youtube.com/@TazaHalaat)

Paste a YouTube URL and the app will generate:

- An attention-grabbing, emoji-powered title inspired by both channels
- A multi-paragraph SEO description with hooks, bullet points, and call-to-action
- High-performing hashtags and upload tags tuned to the channels’ keyword patterns
- A quick view of the combined channel insights (power words, emojis, keyword clusters)

> **Note:** The app scrapes public YouTube pages at runtime (no API key required). Results are cached in-memory for 15 minutes to keep the UI fast.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the dashboard. The Vercel App Router refresh pipeline automatically reloads when you edit files in `src/`.

## Production Build

```bash
npm run build
npm run start
```

This runs the production-ready Next.js server. A Vercel deployment will run these commands automatically.

## Project Structure

- `src/app/page.tsx` – Client UI (React) that calls the API routes, renders insights, and provides copy-to-clipboard helpers.
- `src/app/api/analyze/route.ts` – Server route that profiles the target channels and aggregates keyword/emojis/tag trends.
- `src/app/api/generate/route.ts` – Server route that fuses channel insights with the supplied YouTube video to produce SEO deliverables.
- `src/lib/youtube.ts` – All scraping, parsing, caching, and SEO generation logic.

The project is ready to deploy on Vercel (`npm run build` + `vercel deploy --prod`).
