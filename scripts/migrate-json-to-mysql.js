require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { createFileStore, createMySqlStore } = require('../storage');

async function migrate() {
  const root = path.join(__dirname, '..');
  const dataDir = path.join(root, 'data');
  const sourceFiles = ['inquiries.json', 'projects.json']
    .map(file => path.join(dataDir, file));
  if (!fs.existsSync(dataDir) || !sourceFiles.some(file => fs.existsSync(file))) {
    throw new Error('No JSON data files found; migration stopped to avoid importing an empty dataset.');
  }

  const fileStore = createFileStore(dataDir);
  const mysqlStore = await createMySqlStore();

  try {
    const counts = await mysqlStore.importFromJsonStore(fileStore);
    console.log(`Imported ${counts.inquiries} inquiries and ${counts.projects} projects. JSON files were left unchanged.`);
  } finally {
    await mysqlStore.close();
  }
}

migrate().catch(error => {
  console.error('JSON-to-MySQL migration failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
