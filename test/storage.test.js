const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createMySqlPoolFromEnv, createMySqlStore } = require('../storage');

function createFakePool({
  counts = { inquiries: 0, projects: 0 },
  inquiryRows = [],
  projectRows = []
} = {}) {
  const executions = [];
  const queries = [];
  let committed = false;
  let rolledBack = false;

  async function execute(sql, params = []) {
    executions.push({ sql, params });
    if (sql.startsWith('SELECT') && sql.includes('FROM inquiries')) return [inquiryRows, []];
    if (sql.startsWith('SELECT') && sql.includes('FROM projects')) return [projectRows, []];
    return [{ affectedRows: 1 }, []];
  }

  const pool = {
    async query(sql) {
      queries.push(sql);
      return [[], []];
    },
    execute,
    async getConnection() {
      return {
        async beginTransaction() {},
        async query(sql) {
          queries.push(sql);
          return [[{
            inquiry_count: counts.inquiries,
            project_count: counts.projects
          }], []];
        },
        execute,
        async commit() {
          committed = true;
        },
        async rollback() {
          rolledBack = true;
        },
        release() {}
      };
    },
    async end() {}
  };

  return {
    pool,
    executions,
    queries,
    wasCommitted: () => committed,
    wasRolledBack: () => rolledBack
  };
}

test('MySQL settings are required and the port is validated', async () => {
  assert.throws(
    () => createMySqlPoolFromEnv({}),
    /DB_HOST, DB_NAME, DB_USER, DB_PASSWORD/
  );
  assert.throws(
    () => createMySqlPoolFromEnv({
      DB_HOST: 'localhost',
      DB_NAME: 'rmktech',
      DB_USER: 'rmktech',
      DB_PASSWORD: 'test',
      DB_PORT: '70000'
    }),
    /DB_PORT/
  );

  const pool = createMySqlPoolFromEnv({
    DB_HOST: 'localhost',
    DB_NAME: 'rmktech',
    DB_USER: 'rmktech',
    DB_PASSWORD: 'test'
  });
  await pool.end();
});

test('MySQL store maps database rows into the existing app storage format', async () => {
  const fake = createFakePool({
    inquiryRows: [{
      id: 'inquiry-1',
      name: 'Example',
      email: 'example@example.com',
      service: 'Website',
      budget: '',
      details: 'Build a website.',
      status: 'new',
      created_at: '2027-01-02 01:00:00.000'
    }],
    projectRows: [{
      id: 'project-1',
      title: 'Portfolio',
      category: 'Website',
      description: 'A public project.',
      link: 'https://example.com',
      published: 1
    }]
  });
  const store = await createMySqlStore(fake.pool);
  const inquiry = {
    id: 'inquiry-1',
    name: 'Example',
    email: 'example@example.com',
    service: 'Website',
    budget: '',
    details: 'Build a website.',
    status: 'new',
    createdAt: '2027-01-02T01:00:00.000Z'
  };
  const project = {
    id: 'project-1',
    title: 'Portfolio',
    category: 'Website',
    description: 'A public project.',
    link: 'https://example.com',
    published: true
  };

  assert.deepEqual(await store.list('inquiries'), [inquiry]);
  assert.deepEqual(await store.get('inquiries', inquiry.id), inquiry);
  assert.deepEqual(await store.list('projects'), [project]);
  assert.deepEqual(await store.get('projects', project.id), project);
  await store.put('inquiries', inquiry);
  await store.put('projects', project);
  assert.equal(await store.delete('projects', project.id), true);
  assert.equal(fake.queries.filter(sql => sql.startsWith('CREATE TABLE')).length, 2);
  assert.equal(fake.executions.filter(({ sql }) => sql.startsWith('INSERT INTO')).length, 2);
  await store.close();
});

test('JSON import preserves list order and refuses a non-empty database', async () => {
  const fake = createFakePool();
  const store = await createMySqlStore(fake.pool);
  const fileStore = {
    async list(collection) {
      if (collection === 'inquiries') {
        return [
          { id: 'inquiry-new', name: 'New', email: 'new@example.com', service: 'Website', budget: '', details: 'New inquiry details', status: 'new', createdAt: '2027-01-02T02:00:00.000Z' },
          { id: 'inquiry-old', name: 'Old', email: 'old@example.com', service: 'Website', budget: '', details: 'Old inquiry details', status: 'closed', createdAt: '2027-01-01T02:00:00.000Z' }
        ];
      }
      return [
        { id: 'project-new', title: 'New project', category: 'Website', description: 'New project description', link: '', published: true },
        { id: 'project-old', title: 'Old project', category: 'Website', description: 'Old project description', link: '', published: false }
      ];
    }
  };

  const counts = await store.importFromJsonStore(fileStore);
  assert.deepEqual(counts, { inquiries: 2, projects: 2 });
  assert.deepEqual(
    fake.executions.filter(({ sql }) => sql.startsWith('INSERT INTO')).map(({ params }) => params[0]),
    ['inquiry-old', 'inquiry-new', 'project-old', 'project-new']
  );
  assert.equal(fake.wasCommitted(), true);
  await store.close();

  const nonEmpty = createFakePool({ counts: { inquiries: 1, projects: 0 } });
  const nonEmptyStore = await createMySqlStore(nonEmpty.pool);
  await assert.rejects(
    nonEmptyStore.importFromJsonStore(fileStore),
    /already contains records/
  );
  assert.equal(nonEmpty.executions.some(({ sql }) => sql.startsWith('INSERT INTO')), false);
  assert.equal(nonEmpty.wasRolledBack(), true);
  await nonEmptyStore.close();
});
