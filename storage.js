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

module.exports = { createFileStore };
