# 🍃 Arogya — Health & Food Tracker

**Track food, calories, macros, water, steps and weight — free, fast and private.**

Built with **Angular 20 + Supabase + PWA**. Works on any phone or desktop browser,
installable to the home screen, with offline support.

---

## ✨ Features

- 🔐 **Accounts** — email/password (Supabase, RLS-secured) with a local fallback mode and a one-tap **demo account**
- 🍛 **Food diary** — searchable 44+ food database (Indian + global), meal slots (breakfast/lunch/dinner/snacks), quantity stepper, custom foods saved to your pantry
- 🔥 **Calorie ring & macros** — real-time progress vs your personal targets (BMR/TDEE via Mifflin-St Jeor)
- 💧 **Water tracker** — glass-by-glass logging with goal + undo
- 🚶 **Steps & walking** — walking calculator using Compendium of Physical Activities MET values (distance, time, calories), workout shortcuts
- ⚖️ **Weight & BMI** — history, trend sparkline, BMI category
- 📊 **History** — 7-day calorie chart + day browser
- 👤 **Onboarding wizard** — body stats → goals → auto-computed targets
- 🎨 **Dark/light mode**, responsive (bottom nav on mobile, sidebar on desktop)
- 📱 **PWA** — installable, offline shell, branded icons

## 🧪 Tests

```bash
npm install
npm test          # 20 unit tests (nutrition engine + data math)
npm start         # dev server → http://localhost:4200
npm run build     # production build → dist/arogya/browser
```

## ☁️ Cloud setup (optional, free)

The app runs 100% locally out of the box. To enable real accounts + multi-device sync:
follow **`docs/SUPABASE_SETUP.md`** (5 minutes, free tier), then paste your keys into
`src/environments/environment.ts`.

## 🚀 Deployment

Free on Vercel: see **`docs/DEPLOY.md`**. Zero-cost stack: Vercel Hobby + Supabase Free + Open Food Facts.

## 📁 Structure

```
src/app/
├── core/          # services (auth, data, profile, food, storage, theme, toast), guards, models, nutrition engine
├── shared/        # reusable components (calorie ring, icons, modal, steppers, toasts…)
├── features/      # auth (login/register), onboarding, dashboard, diary, health, history, profile
supabase/          # schema.sql — one-click database setup
docs/              # plan, audit, setup & deploy guides
tests/             # unit tests (node:test + tsx)
```

## 🗺️ Roadmap

- Barcode scanner (Open Food Facts API)
- Meal presets (one-tap meals)
- Weekly/monthly reports + CSV export
- Streaks & badges
- Google sign-in
