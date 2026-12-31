require('dotenv').config();
const path=require('path');
const { createApp } = require('./app');
const { createFileStore } = require('./storage');
const app = createApp(createFileStore(path.join(__dirname, 'data')), { serveStatic: true });
app.listen(process.env.PORT||3000,()=>console.log('RMK Tech running on port '+(process.env.PORT||3000)));
