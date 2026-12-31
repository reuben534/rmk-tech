# RMK Tech

Full-stack business website with customer inquiries, admin inquiry status management, and a publishable portfolio.

## Run locally (Node.js 20+)

1. In this folder run `npm install`.
2. Copy `.env.example` to `.env` and replace `ADMIN_PASSWORD` with a long unique secret.
3. Run `npm start`.
4. Open `http://localhost:3000` for the website and `http://localhost:3000/admin.html` for the admin dashboard.

Customer inquiries are stored in `data/inquiries.json`; projects are stored in `data/projects.json`. These are local files, not a production-grade database. Back them up. Never commit `.env` or the `data` directory.

## Deployment note

The website can run on a Node.js host such as Azure App Service, but **this version is not production-ready for Azure**: local JSON files may be lost on redeploy or when using multiple instances. Before real deployment, replace the file store with Azure SQL or another persistent managed database, implement proper session-based administrator authentication and authorization, add monitoring, backup, privacy notice and email notification delivery. Set the `ADMIN_PASSWORD` as a secret in host settings, never in source control. HTTPS is required.

## Tech

Express API, HTML/CSS/vanilla JS frontend, no frontend build step. React and Tailwind CSS are listed as RMK Tech service capabilities; this starter site itself uses plain JavaScript and CSS to simplify setup.
