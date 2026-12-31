const fs = require('fs');
const path = require('path');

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

function createBlobsStore(store) {
  async function findKey(collection, id) {
    const { blobs } = await store.list({ prefix: `${collection}/` });
    return blobs.find(blob => blob.key.endsWith(`-${id}`))?.key || null;
  }

  return {
    async list(collection) {
      const { blobs } = await store.list({ prefix: `${collection}/` });
      blobs.sort((left, right) => right.key.localeCompare(left.key));
      const rows = await Promise.all(blobs.map(blob => store.get(blob.key, { type: 'json' })));
      return rows.filter(Boolean);
    },
    async get(collection, id) {
      const key = await findKey(collection, id);
      return key ? store.get(key, { type: 'json' }) : null;
    },
    async put(collection, item) {
      const existingKey = await findKey(collection, item.id);
      const timestamp = collection === 'inquiries' ? Date.parse(item.createdAt) : Date.now();
      const key = existingKey || `${collection}/${String(timestamp).padStart(13, '0')}-${item.id}`;
      await store.setJSON(key, item);
    },
    async delete(collection, id) {
      const key = await findKey(collection, id);
      if (!key) return false;
      await store.delete(key);
      return true;
    }
  };
}

module.exports = { createFileStore, createBlobsStore };
