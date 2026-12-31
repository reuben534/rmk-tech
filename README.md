# RMK Tech

Full-stack business website with customer inquiries, admin inquiry status management, and a publishable portfolio.

## Run locally (Node.js 20+)

1. In this folder run `npm install`.
2. Copy `.env.example` to `.env` and replace `ADMIN_PASSWORD` with a long unique secret.
3. Run `npm start`.
4. Open `http://localhost:3000` for the website and `http://localhost:3000/admin.html` for the admin dashboard.

Customer inquiries are stored in `data/inquiries.json`; projects are stored in `data/projects.json`. These are local files, not a production-grade database. Back them up. Never commit `.env` or the `data` directory.

## Deployment note

The current server uses local JSON files and requires a persistent Node.js host. It is not configured for serverless hosting such as Netlify, where local files are not durable. Before production deployment, move inquiry and project storage to a persistent managed database, implement session-based administrator authentication, and add monitoring, backups, a privacy notice and email notifications. Configure `ADMIN_PASSWORD` as a host secret, never in source control. HTTPS is required.

## Tech

Express API, HTML/CSS/vanilla JS frontend, no frontend build step. React and Tailwind CSS are listed as RMK Tech service capabilities; this starter site itself uses plain JavaScript and CSS to simplify setup.
