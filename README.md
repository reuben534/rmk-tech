# RMK Tech

Full-stack business website with customer inquiries, admin inquiry status management, and a publishable portfolio.

## Run locally (Node.js 20+)

1. In this folder run `npm install`.
2. Create a local `.env` file with `PORT=3000`, `ADMIN_PASSWORD`, `SMTP_USER`, `SMTP_APP_PASSWORD`, and `NODE_ENV=development`.
3. Run `npm start`.
4. Open `http://localhost:3000` for the website and `http://localhost:3000/admin.html` for the admin dashboard.

Customer inquiries are stored in `data/inquiries.json`; projects are stored in `data/projects.json`. These are local files, not a production-grade database. Back them up. Never commit `.env` or the `data` directory.

## Deploy to Netlify

1. Import this GitHub repository from the Netlify dashboard.
2. The included `netlify.toml` sets `public` as the publish directory and routes `/api/*` to the Netlify Function.
3. In the Netlify site's environment variables, set `ADMIN_PASSWORD` to a long, unique secret. Never commit it to the repository.
4. Set `SMTP_USER` to the Gmail address that sends and receives inquiry notifications and `SMTP_APP_PASSWORD` to a Google App Password. Enable Google 2-Step Verification to create an App Password; do not use your regular Google password. Add these values in Netlify's environment variables and in `.env` for local email delivery.
5. Deploy the site. Netlify Blobs persists inquiries and projects across deploys; local JSON files are only used by `npm start`.
6. Open `/admin.html` on the deployed site and sign in with the configured administrator password.

New inquiries are stored first, then emailed with the name, email address, service, budget and project details to the address configured in `SMTP_USER`. If email delivery fails or SMTP is not configured, the inquiry remains saved and the form reports that the email notification failed.

To test locally, link this project to your Netlify site and run `npx netlify-cli dev`. The normal `npm start` command runs the local Express server and JSON-file store.

Netlify Blobs is intended here for simple record storage; it is not a substitute for a full database when relational queries, high write concurrency or transactional updates are required. The shared-password admin authentication and in-memory rate limit are basic protections. Add stronger session-based authentication, monitoring, backups, a privacy notice and email notifications before handling sensitive or high-volume production traffic. Use HTTPS.

## Tech

Express API, HTML/CSS/vanilla JS frontend, no frontend build step. React and Tailwind CSS are listed as RMK Tech service capabilities; this starter site itself uses plain JavaScript and CSS to simplify setup.
