const SERVER_INFO = {
  name: 'rmk-tech-public',
  version: '1.0.0'
};

const services = [
  {
    name: 'Website Development',
    description: 'Responsive business websites and landing pages.'
  },
  {
    name: 'Full-Stack Applications',
    description: 'Custom web applications, APIs, authentication, and database-backed systems.'
  },
  {
    name: 'Data Cleaning and ETL',
    description: 'Data cleaning, transformation, and ETL processes.'
  },
  {
    name: 'Power BI Dashboards',
    description: 'Interactive dashboards and decision-ready reporting.'
  },
  {
    name: 'SQL and Database Services',
    description: 'SQL queries and database services.'
  },
  {
    name: 'Azure Cloud Deployment',
    description: 'Deployment and maintenance of applications on Microsoft Azure.'
  }
];

function textResult(value) {
  return {
    content: [{ type: 'text', text: JSON.stringify(value, null, 2) }]
  };
}

async function createMcpServer(store) {
  const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js');
  const server = new McpServer(SERVER_INFO, { capabilities: { tools: {} } });
  const readOnlyAnnotations = {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false
  };

  server.registerTool('list_services', {
    title: 'List RMK Tech services',
    description: 'List the public software, data, and cloud services offered by RMK Tech.',
    annotations: readOnlyAnnotations
  }, async () => textResult(services));

  server.registerTool('list_public_projects', {
    title: 'List public portfolio projects',
    description: 'List projects that RMK Tech has marked as published on its public portfolio.',
    annotations: readOnlyAnnotations
  }, async () => {
    const projects = (await store.list('projects'))
      .filter(project => project.published)
      .map(({ title, category, description, link }) => ({ title, category, description, link }));
    return textResult(projects);
  });

  server.registerTool('get_contact_information', {
    title: 'Get RMK Tech contact information',
    description: 'Return public contact details and the project inquiry form URL.',
    annotations: readOnlyAnnotations
  }, async () => textResult({
    location: 'Moloto, South Africa',
    phone: '+27614893124',
    whatsapp: 'https://wa.me/27614893124',
    email: 'reuben534@gmail.com',
    contactForm: 'https://rmktech.co.za/contact.html'
  }));

  return server;
}

async function handleMcpRequest(store, req, res) {
  const { StreamableHTTPServerTransport } = await import('@modelcontextprotocol/sdk/server/streamableHttp.js');
  const server = await createMcpServer(store);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });

  await server.connect(transport);
  res.on('close', () => {
    Promise.all([transport.close(), server.close()])
      .catch(error => console.error('Failed to close the MCP request:', error));
  });
  await transport.handleRequest(req, res, req.body);
}

module.exports = { handleMcpRequest };
