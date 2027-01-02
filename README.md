# RMK Tech

Full-stack business website with customer inquiries, admin inquiry status management, and a publishable portfolio.

## Run locally (Node.js 20+)

1. In this folder run `npm install`.
2. Create a local `.env` file with `PORT=3000`, `ADMIN_PASSWORD`, `SMTP_USER`, `SMTP_APP_PASSWORD`, and `NODE_ENV=development`.
3. Run `npm start`.
4. Open `http://localhost:3000` for the website and `http://localhost:3000/admin.html` for the admin dashboard.

Local development uses JSON files in `data/` by default. Never commit `.env` or the `data` directory.

## Deploy to Hostinger

This project runs as a Node.js application and requires Node.js 20 or later. In Hostinger hPanel, deploy the repository as a Node.js app, use `npm start` as the start command, and make sure the application serves the `public` directory.

Set these environment variables in the Hostinger app configuration:

- `ADMIN_PASSWORD`: a long, unique administrator password.
- `SMTP_USER`: `reuben534@gmail.com`.
- `SMTP_APP_PASSWORD`: a Google App Password. Enable Google 2-Step Verification to create one; do not use your regular Google password.
- `NODE_ENV`: `production`.
- `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`: the Hostinger MySQL connection details.
- `DB_PORT`: the MySQL port, usually `3306`.
- `STORAGE_BACKEND`: set to `mysql` only after importing existing JSON records.

Keep credentials in Hostinger's environment settings, not in the repository or `.env.example`. The app creates its MySQL tables on startup. Back up the current `data/` files, then run `npm run migrate:json-to-mysql` from the Hostinger app environment where those files are available. The migration refuses to import into non-empty MySQL tables and leaves the JSON files untouched. After a successful import, set `STORAGE_BACKEND=mysql` and restart the Node.js app. Until then, the app continues using JSON-file storage.

New inquiries are stored first, then emailed with the name, email address, service, budget and project details to `reuben534@gmail.com`. If email delivery fails or SMTP is not configured, the inquiry remains saved and the form reports that the email notification failed.

## MCP endpoint

The public, read-only Streamable HTTP MCP endpoint is `/mcp`. It exposes tools to list RMK Tech services, list published portfolio projects, and retrieve public contact information. Its SEP-1649 Server Card is available at `/.well-known/mcp/server-card.json` and `/mcp/server-card`; it advertises the Streamable HTTP endpoint and dynamic tools.

The homepage advertises `/llms.txt` with a `Link` header. Requests that explicitly prefer `text/markdown` receive a Markdown representation from `public/index.md`; `/llms.txt` summarizes the public site and links to its key pages.

The shared-password admin authentication and in-memory rate limit are basic protections. Review the included privacy notice and terms, use HTTPS, and add stronger session-based authentication, monitoring, and backups before handling sensitive or high-volume production traffic.

## Tech

Express API, HTML/CSS/vanilla JS frontend, no frontend build step. React and Tailwind CSS are listed as RMK Tech service capabilities; this starter site itself uses plain JavaScript and CSS to simplify setup.
