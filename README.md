# RMK Tech

Full-stack business website with customer inquiries, admin inquiry status management, and a publishable portfolio.

## Run locally (Node.js 20+)

1. In this folder run `npm install`.
2. Copy `.env.example` to `.env` and replace `ADMIN_PASSWORD` with a long unique secret.
3. Run `npm start`.
4. Open `http://localhost:3000` for the website and `http://localhost:3000/admin.html` for the admin dashboard.

Customer inquiries are stored in `data/inquiries.json`; projects are stored in `data/projects.json`. These are local files, not a production-grade database. Back them up. Never commit `.env` or the `data` directory.

## Deploy to Netlify

1. Import this GitHub repository from the Netlify dashboard.
2. The included `netlify.toml` sets `public` as the publish directory and routes `/api/*` to the Netlify Function.
3. In the Netlify site's environment variables, set `ADMIN_PASSWORD` to a long, unique secret. Never commit it to the repository.
4. Deploy the site. Netlify Blobs persists inquiries and projects across deploys; local JSON files are only used by `npm start`.
5. Open `/admin.html` on the deployed site and sign in with the configured administrator password.

To test locally, link this project to your Netlify site and run `npx netlify-cli dev`. The normal `npm start` command runs the local Express server and JSON-file store.

Netlify Blobs is intended here for simple record storage; it is not a substitute for a full database when relational queries, high write concurrency or transactional updates are required. The shared-password admin authentication and in-memory rate limit are basic protections. Add stronger session-based authentication, monitoring, backups, a privacy notice and email notifications before handling sensitive or high-volume production traffic. Use HTTPS.

## Tech

Express API, HTML/CSS/vanilla JS frontend, no frontend build step. React and Tailwind CSS are listed as RMK Tech service capabilities; this starter site itself uses plain JavaScript and CSS to simplify setup.
