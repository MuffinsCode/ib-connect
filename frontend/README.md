# IB Connect — Frontend rebuild starter

A Vite + Tailwind CSS v4 + vanilla JavaScript multi-page frontend for the IB Connect local professional directory.

## Requirements
- Node.js 20.19+ or 22.12+
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## Production build
```bash
npm run build
npm run preview
```
The production output is generated in `dist/`.

## Project structure
```text
IB Connect/
├── frontend/                 # All browser-facing pages and assets
│   ├── index.html
│   ├── pages/                 # Multi-page website and dashboard previews
│   └── assets/
│       ├── css/               # Existing project styles + Tailwind entry
│       └── js/                # Existing app scripts + shared UI scripts
├── backend/                  # Reserved for Firebase implementation
│   └── firebase/functions/
├── vite.config.js
├── package.json
└── README.md
```

## Included pages
- Home
- How it works
- Artisan directory and existing artisan profile
- Contact
- Support
- Privacy policy (starter text; legal review required)
- Professional registration and login
- Professional dashboard preview
- Founder login and dashboard preview

## Important implementation status
This package is a **frontend starter/rebuild**, not a production-ready marketplace backend. Forms currently show a demo message and do not save data or create accounts. Dashboard metrics are placeholders. Founder account approval, suspension, deletion and audit history must be implemented securely on the backend using Firebase Authentication, Firestore security rules and trusted server-side functions. Do not treat frontend-only controls as authorization.

Tailwind CSS v4 is compiled by Vite using `@tailwindcss/vite`. Existing project CSS and JavaScript have been retained as a starting point. External Google Fonts and Font Awesome references require an internet connection in the browser.
