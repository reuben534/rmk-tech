# RMK Tech

Full-stack business website with customer inquiries, admin inquiry status management, and a publishable portfolio.

## Run locally (Node.js 20+)

1. In this folder run `npm install`.
2. Copy `.env.example` to `.env` and replace `ADMIN_PASSWORD` with a long unique secret.
3. Run `npm start`.
4. Open `http://localhost:3000` for the website and `http://localhost:3000/admin.html` for the admin dashboard.

Customer inquiries are stored in `data/inquiries.json`; projects are stored in `data/projects.json`. These are local files, not a production-grade database. Back them up. Never commit `.env` or the `data` directory.

## Deploy to Netlify

1. Push this repository to GitHub and import it from the Netlify dashboard.
2. Keep the publish directory set to `public`. The included `netlify.toml` configures the API function and `/api/*` redirect.
3. In the Netlify site environment variables, set `ADMIN_PASSWORD` to a long, unique secret. Never commit it to the repository.
4. Deploy the site. Netlify Blobs stores inquiries and projects persistently across deploys; the local JSON files are used only when running `npm start`.
5. Open `/admin.html` on the deployed site and use the configured admin password.

To test the function setup locally, link the project to a Netlify site and run `npx netlify-cli dev`. The standard `npm start` command continues to run the local Express server and JSON-file store.

Netlify Blobs is suited to this small site's simple record storage. It is not a substitute for a full database where relational queries, high write concurrency, or transactional updates are required. The existing shared-password admin authentication and in-memory rate limit are basic protections; consider stronger session-based authentication and monitoring before handling sensitive or high-volume production traffic.

## Tech

Express API, HTML/CSS/vanilla JS frontend, no frontend build step. React and Tailwind CSS are listed as RMK Tech service capabilities; this starter site itself uses plain JavaScript and CSS to simplify setup.
