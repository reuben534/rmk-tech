const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

function createFileStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const files = {
    inquiries: path.join(dataDir, 'inquiries.json'),
    projects: path.join(dataDir, 'projects.json')
  };

  function read(collection) {
    try {
      return JSON.parse(fs.readFileSync(files[collection], 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  function write(collection, rows) {
    const file = files[collection];
    const temporaryFile = `${file}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(rows, null, 2), { mode: 0o600 });
    fs.renameSync(temporaryFile, file);
  }

  return {
    async list(collection) {
      return read(collection);
    },
    async get(collection, id) {
      return read(collection).find(item => item.id === id) || null;
    },
    async put(collection, item) {
      const rows = read(collection);
      const index = rows.findIndex(row => row.id === item.id);
      if (index === -1) rows.unshift(item);
      else rows[index] = item;
      write(collection, rows);
    },
    async delete(collection, id) {
      const rows = read(collection);
      const next = rows.filter(item => item.id !== id);
      if (rows.length === next.length) return false;
      write(collection, next);
      return true;
    }
  };
}

function createMySqlPoolFromEnv(env = process.env) {
  const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
  const missing = required.filter(name => !env[name]);
  if (missing.length) {
    throw new Error(`Missing MySQL environment variables: ${missing.join(', ')}`);
  }

  const port = env.DB_PORT ? Number(env.DB_PORT) : 3306;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535.');
  }

  return mysql.createPool({
    host: env.DB_HOST,
    port,
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    timezone: 'Z',
    dateStrings: true,
    charset: 'utf8mb4'
  });
}

function inquiryFromRow(row) {
  const createdAt = row.created_at instanceof Date
    ? row.created_at
    : new Date(`${String(row.created_at).replace(' ', 'T')}Z`);
  if (Number.isNaN(createdAt.getTime())) {
    throw new Error(`Invalid created_at value for inquiry ${row.id}.`);
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    service: row.service,
    budget: row.budget,
    details: row.details,
    status: row.status,
    createdAt: createdAt.toISOString()
  };
}

function projectFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    link: row.link,
    published: Boolean(row.published)
  };
}

function inquiryValues(item) {
  const createdAt = new Date(item.createdAt);
  if (!item.id || Number.isNaN(createdAt.getTime())) {
    throw new Error('MySQL inquiries require an id and valid createdAt timestamp.');
  }

  return [
    item.id,
    item.name,
    item.email,
    item.service,
    item.budget,
    item.details,
    item.status,
    createdAt
  ];
}

function projectValues(item) {
  if (!item.id || !item.title || !item.description) {
    throw new Error('MySQL projects require an id, title, and description.');
  }

  return [
    item.id,
    item.title,
    item.category || '',
    item.description,
    item.link || '',
    Boolean(item.published)
  ];
}

async function insertInquiry(executor, item) {
  await executor.execute(
    `INSERT INTO inquiries (id, name, email, service, budget, details, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name), email = VALUES(email), service = VALUES(service),
       budget = VALUES(budget), details = VALUES(details), status = VALUES(status),
       created_at = VALUES(created_at)`,
    inquiryValues(item)
  );
}

async function insertProject(executor, item) {
  await executor.execute(
    `INSERT INTO projects (id, title, category, description, link, published)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       title = VALUES(title), category = VALUES(category), description = VALUES(description),
       link = VALUES(link), published = VALUES(published)`,
    projectValues(item)
  );
}

async function createMySqlStore(pool = createMySqlPoolFromEnv()) {
  const schema = [
    `CREATE TABLE IF NOT EXISTS inquiries (
      id VARCHAR(100) NOT NULL PRIMARY KEY,
      record_order BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) NOT NULL,
      service VARCHAR(100) NOT NULL,
      budget VARCHAR(80) NOT NULL DEFAULT '',
      details TEXT NOT NULL,
      status VARCHAR(20) NOT NULL,
      created_at DATETIME(3) NOT NULL,
      UNIQUE KEY inquiries_record_order_uq (record_order),
      KEY inquiries_created_at_idx (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    `CREATE TABLE IF NOT EXISTS projects (
      id VARCHAR(100) NOT NULL PRIMARY KEY,
      record_order BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      title VARCHAR(100) NOT NULL,
      category VARCHAR(80) NOT NULL DEFAULT '',
      description VARCHAR(500) NOT NULL,
      link VARCHAR(300) NOT NULL DEFAULT '',
      published TINYINT(1) NOT NULL DEFAULT 0,
      UNIQUE KEY projects_record_order_uq (record_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  ];

  try {
    for (const statement of schema) await pool.query(statement);
  } catch (error) {
    await pool.end();
    throw error;
  }

  return {
    async list(collection) {
      if (collection === 'inquiries') {
        const [rows] = await pool.execute(
          'SELECT id, name, email, service, budget, details, status, created_at FROM inquiries ORDER BY created_at DESC, record_order DESC'
        );
        return rows.map(inquiryFromRow);
      }
      if (collection === 'projects') {
        const [rows] = await pool.execute(
          'SELECT id, title, category, description, link, published FROM projects ORDER BY record_order DESC'
        );
        return rows.map(projectFromRow);
      }
      throw new Error(`Unsupported storage collection: ${collection}`);
    },
    async get(collection, id) {
      if (collection === 'inquiries') {
        const [rows] = await pool.execute(
          'SELECT id, name, email, service, budget, details, status, created_at FROM inquiries WHERE id = ? LIMIT 1',
          [id]
        );
        return rows[0] ? inquiryFromRow(rows[0]) : null;
      }
      if (collection === 'projects') {
        const [rows] = await pool.execute(
          'SELECT id, title, category, description, link, published FROM projects WHERE id = ? LIMIT 1',
          [id]
        );
        return rows[0] ? projectFromRow(rows[0]) : null;
      }
      throw new Error(`Unsupported storage collection: ${collection}`);
    },
    async put(collection, item) {
      if (collection === 'inquiries') return insertInquiry(pool, item);
      if (collection === 'projects') return insertProject(pool, item);
      throw new Error(`Unsupported storage collection: ${collection}`);
    },
    async delete(collection, id) {
      if (collection !== 'inquiries' && collection !== 'projects') {
        throw new Error(`Unsupported storage collection: ${collection}`);
      }
      const [result] = await pool.execute(`DELETE FROM ${collection} WHERE id = ?`, [id]);
      return result.affectedRows > 0;
    },
    async importFromJsonStore(fileStore) {
      const [inquiries, projects] = await Promise.all([
        fileStore.list('inquiries'),
        fileStore.list('projects')
      ]);
      if (!Array.isArray(inquiries) || !Array.isArray(projects)) {
        throw new Error('JSON storage must contain inquiry and project arrays.');
      }

      const connection = await pool.getConnection();
      let transactionStarted = false;
      try {
        await connection.beginTransaction();
        transactionStarted = true;
        const [rows] = await connection.query(
          `SELECT
             (SELECT COUNT(*) FROM inquiries) AS inquiry_count,
             (SELECT COUNT(*) FROM projects) AS project_count`
        );
        if (Number(rows[0].inquiry_count) || Number(rows[0].project_count)) {
          throw new Error('Refusing JSON import because the MySQL database already contains records.');
        }

        for (const inquiry of [...inquiries].reverse()) {
          await insertInquiry(connection, inquiry);
        }
        for (const project of [...projects].reverse()) {
          await insertProject(connection, project);
        }
        await connection.commit();
        transactionStarted = false;
        return { inquiries: inquiries.length, projects: projects.length };
      } catch (error) {
        if (transactionStarted) await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
    close() {
      return pool.end();
    }
  };
}

module.exports = { createFileStore, createMySqlPoolFromEnv, createMySqlStore };
