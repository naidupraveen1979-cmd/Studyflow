# StudyFlow v3 — Live Gemini AI + Telugu / Hindi / English Voice Tutor

## What's New in v3
- **Live Gemini Backend (`api/study.js`):** Secure Vercel serverless function calling the Gemini API (`generateContent`). Never exposes your API key in the browser!
- **Telugu, Hindi & English Support:** When Telugu or Hindi is selected, the AI explains naturally in **Telugu** or **Hindi** while keeping all **scientific terms, formulas, and SI units in English**.
- **Female & Male Voice Options:** Choose between **Female** and **Male** teacher voices with automatic device voice matching and pitch tuning.
- **Expanded Multi-Source Links:** Direct links to **Google, YouTube, Brainly, Wikipedia, Google Scholar, Gemini, and Claude**.
- **Smart Local Fallback:** If `GEMINI_API_KEY` isn't set yet, StudyFlow still works smoothly offline using bilingual templates.

## How to Run Locally
```bash
npm install
npm run build
npm run dev
```

## How to Deploy Live AI on Vercel
1. Push this folder to GitHub.
2. Import the repo in Vercel.
3. In Vercel → **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` = your key from Google AI Studio (`https://aistudio.google.com/`)
   - `GEMINI_MODEL` = `gemini-3.8-flash` (optional)
4. Redeploy! Your sister can open the Vercel link on her phone, tablet, laptop, or TV and install it as an app ("Add to Home Screen").
