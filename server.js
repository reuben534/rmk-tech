require('dotenv').config();
const path = require('path');
const { createApp } = require('./app');
const { createFileStore, createMySqlStore } = require('./storage');

async function startServer() {
  const storageBackend = process.env.STORAGE_BACKEND || 'file';
  let store;

  if (storageBackend === 'file') {
    store = createFileStore(path.join(__dirname, 'data'));
  } else if (storageBackend === 'mysql') {
    store = await createMySqlStore();
  } else {
    throw new Error('STORAGE_BACKEND must be either "file" or "mysql".');
  }

  const app = createApp(store, { serveStatic: true });
  const port = process.env.PORT || 3000;
  const server = app.listen(port, () => {
    console.log(`RMK Tech running on port ${port} using ${storageBackend} storage`);
  });
  const shutdown = signal => {
    server.close(async error => {
      if (error) {
        console.error(`Failed to close the HTTP server after ${signal}:`, error);
        process.exitCode = 1;
      }
      if (typeof store.close === 'function') {
        try {
          await store.close();
        } catch (closeError) {
          console.error('Failed to close the storage connection:', closeError);
          process.exitCode = 1;
        }
      }
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch(error => {
  console.error('Failed to start RMK Tech:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
