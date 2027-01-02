const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { sendInquiryNotification } = require('./email');
const { handleMcpRequest } = require('./mcp-server');

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function createApp(store, { serveStatic = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'"],
    imgSrc: ["'self'", 'data:'],
    connectSrc: ["'self'"],
    objectSrc: ["'none'"],
    upgradeInsecureRequests: null
  } } }));
  app.use(express.json({ limit: '15kb' }));
  const serverCardPath = path.join(__dirname, 'public', '.well-known', 'mcp', 'server-card.json');
  const setDiscoveryCors = (req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    next();
  };
  app.options('/.well-known/mcp/server-card.json', setDiscoveryCors, (req, res) => res.sendStatus(204));
  app.get(['/.well-known/mcp/server-card.json', '/mcp/server-card'], setDiscoveryCors, asyncRoute(async (req, res) => {
    const serverCard = await fs.readFile(serverCardPath, 'utf8');
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('application/json').send(serverCard);
  }));
  const setMcpCors = (req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-Id',
      'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version'
    });
    next();
  };
  app.options('/mcp', setMcpCors, (req, res) => res.sendStatus(204));
  app.post('/mcp', setMcpCors, asyncRoute(async (req, res) => handleMcpRequest(store, req, res)));
  app.get('/mcp', setMcpCors, (req, res) => res.status(405).json({
    jsonrpc: '2.0',
    error: { code: -32000, message: 'Method not allowed.' },
    id: null
  }));
  app.delete('/mcp', setMcpCors, (req, res) => res.status(405).json({
    jsonrpc: '2.0',
    error: { code: -32000, message: 'Method not allowed.' },
    id: null
  }));
  if (serveStatic) {
    const publicPath = path.join(__dirname, 'public');
    const homepageMarkdownPath = path.join(publicPath, 'index.md');
    const sendHomepageMarkdown = async (req, res) => {
      const markdown = await fs.readFile(homepageMarkdownPath, 'utf8');
      res.type('text/markdown').send(markdown);
    };
    app.get('/index.md', asyncRoute(sendHomepageMarkdown));
    app.get(['/', '/index.html'], asyncRoute(async (req, res, next) => {
      res.set('Link', [
        '<https://rmktech.co.za/index.md>; rel="alternate"; type="text/markdown"',
        '<https://rmktech.co.za/llms.txt>; rel="describedby"; type="text/plain"'
      ].join(', '));
      res.vary('Accept');

      if (req.accepts('text/html', 'text/markdown') !== 'text/markdown') {
        return next();
      }

      await sendHomepageMarkdown(req, res);
    }));
    app.use(express.static(publicPath));
  }

  const clean = (value, max = 1000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const auth = (req, res, next) => {
    const secret = process.env.ADMIN_PASSWORD;
    if (!secret || secret === 'replace-with-a-long-unique-secret') {
      return res.status(503).json({ error: 'Admin password not configured' });
    }
    const provided = req.get('x-admin-password') || '';
    const expectedBuffer = Buffer.from(secret);
    const providedBuffer = Buffer.from(provided);
    if (expectedBuffer.length !== providedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, providedBuffer)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
  };

  const api = express.Router();
  api.post('/inquiries', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    standardHeaders: 'draft-7',
    legacyHeaders: false
  }), asyncRoute(async (req, res) => {
    const { name, email, service, budget, details } = req.body || {};
    const item = {
      name: clean(name, 100),
      email: clean(email, 150),
      service: clean(service, 100),
      budget: clean(budget, 80),
      details: clean(details, 3000)
    };
    if (item.name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email) || !item.service || item.details.length < 10) {
      return res.status(400).json({ error: 'Enter a valid name, email, service and project description (10+ characters).' });
    }
    const record = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: 'new', ...item };
    await store.put('inquiries', record);
    try {
      await sendInquiryNotification(record);
      res.status(201).json({ message: 'Inquiry received successfully.', emailSent: true });
    } catch (error) {
      console.error('Inquiry was saved, but its email notification failed:', error instanceof Error ? error.message : error);
      res.status(201).json({
        message: 'Your inquiry was saved, but an email notification could not be sent. Please contact RMK Tech directly if this is urgent.',
        emailSent: false
      });
    }
  }));

  api.get('/projects', asyncRoute(async (req, res) => {
    res.json((await store.list('projects')).filter(project => project.published));
  }));
  api.get('/admin/inquiries', auth, asyncRoute(async (req, res) => {
    res.json(await store.list('inquiries'));
  }));
  api.patch('/admin/inquiries/:id', auth, asyncRoute(async (req, res) => {
    const item = await store.get('inquiries', req.params.id);
    if (!item) return res.status(404).json({ error: 'Not found' });
    if (!['new', 'contacted', 'closed'].includes(req.body?.status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    item.status = req.body.status;
    await store.put('inquiries', item);
    res.json(item);
  }));
  api.get('/admin/projects', auth, asyncRoute(async (req, res) => {
    res.json(await store.list('projects'));
  }));
  api.post('/admin/projects', auth, asyncRoute(async (req, res) => {
    const title = clean(req.body?.title, 100);
    const description = clean(req.body?.description, 500);
    const category = clean(req.body?.category, 80);
    const link = clean(req.body?.link, 300);
    if (!title || !description) return res.status(400).json({ error: 'Title and description required' });
    if (link && !/^https:\/\//i.test(link)) return res.status(400).json({ error: 'Use an HTTPS project link' });
    const item = {
      id: crypto.randomUUID(),
      title,
      description,
      category,
      link,
      published: !!req.body?.published
    };
    await store.put('projects', item);
    res.status(201).json(item);
  }));
  api.delete('/admin/projects/:id', auth, asyncRoute(async (req, res) => {
    if (!await store.delete('projects', req.params.id)) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Deleted' });
  }));

  app.use('/api', api);
  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.use((error, req, res, next) => {
    console.error(error);
    if (res.headersSent) return next(error);
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}

module.exports = { createApp };
