const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { createApp } = require('../app');

const publicProject = {
  id: 'public-project',
  title: 'Public project',
  category: 'Website',
  description: 'A public portfolio item.',
  link: 'https://example.com',
  published: true
};

const store = {
  async list(collection) {
    if (collection === 'projects') {
      return [
        publicProject,
        { ...publicProject, id: 'private-project', title: 'Private project', published: false }
      ];
    }
    return [];
  },
  async get() {
    return null;
  },
  async put() {},
  async delete() {
    return false;
  }
};

test('publishes the server card and read-only MCP tools', async t => {
  const server = createApp(store, { serveStatic: true }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  }));

  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const cardResponse = await fetch(`${baseUrl}/.well-known/mcp/server-card.json`);
  assert.equal(cardResponse.status, 200);
  assert.match(cardResponse.headers.get('content-type'), /application\/json/);
  assert.equal(cardResponse.headers.get('access-control-allow-origin'), '*');
  assert.match(cardResponse.headers.get('access-control-allow-methods'), /GET/);
  const card = await cardResponse.json();
  assert.equal(card.serverInfo.name, 'rmk-tech-public');
  assert.equal(card.transport.endpoint, '/mcp');
  assert.deepEqual(card.capabilities, { tools: {} });

  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StreamableHTTPClientTransport } = await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const client = new Client({ name: 'rmk-tech-test', version: '1.0.0' });

  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`)));
    const { tools } = await client.listTools();
    assert.deepEqual(
      tools.map(tool => tool.name).sort(),
      ['get_contact_information', 'list_public_projects', 'list_services']
    );

    const result = await client.callTool({ name: 'list_public_projects', arguments: {} });
    const projects = JSON.parse(result.content[0].text);
    assert.deepEqual(projects, [{
      title: 'Public project',
      category: 'Website',
      description: 'A public portfolio item.',
      link: 'https://example.com'
    }]);
  } finally {
    await client.close();
  }
});
