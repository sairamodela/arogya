# NutriTrack

NutriTrack is a browser-based macro and calorie tracker with dashboard insights, diary logging, water intake, steps, progress charts, profile goals, and printable reports.

## Features

- Email/password authentication with Supabase support and local mock mode fallback
- Daily dashboard with calorie ring, macro bars, water tracker, and step tracker
- Meal diary with quick-add meals and a built-in food list
- Progress charts for weight, weekly calories, and macro balance
- Profile setup with body metrics, activity level, goals, and unit conversion
- Auto-calculated nutrition recommendations using BMR, TDEE, and macro targets
- Printable daily, weekly, and monthly reports

## Tech Stack

- HTML, CSS, and vanilla JavaScript
- Vite for local development and production builds
- Chart.js for visualizations
- Supabase for optional cloud authentication and data storage
- LocalStorage for offline/local fallback persistence

## Getting Started

### Prerequisites

- Node.js 18 or newer
- npm

### Install

```bash
npm install
```

### Run locally

```bash
npm run dev
```

The app runs on `http://localhost:3000`.

### Build for production

```bash
npm run build
```

### Preview the production build

```bash
npm run preview
```

## Configuration

The app loads Supabase settings from [js/config.js](js/config.js).

If Supabase credentials are present, the app syncs user data to the `user_data` table. If not, it runs in local mock mode using browser storage.

## How Data Is Stored

User data is stored per user in localStorage under keys like:

- `nutritrack_session`
- `nutritrack_data_<user-id>`
- `nutritrack_mock_users`

Tracked data includes:

- Daily food entries
- Goals and recommended macros
- Profile details
- Weight history
- Water intake
- Step tracking data

## Project Structure

```text
index.html
css/
  styles.css
js/
  app.js
  auth.js
  charts.js
  config.js
  data.js
  nutritionCalculator.js
package.json
vercel.json
```

## Deployment

The project is set up as a static site and can be deployed to Vercel or any static hosting provider.

## Notes

- Chart.js and Supabase JS are loaded from CDNs in [index.html](index.html).
- The app is designed as a single-page experience with most UI actions handled through global JavaScript functions.
- Printable reports are generated in the browser as HTML and sent to the print dialog.

## License

No license file is included in this repository.
