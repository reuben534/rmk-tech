const { getStore } = require('@netlify/blobs');
const serverless = require('serverless-http');
const { createApp } = require('../../app');
const { createBlobsStore } = require('../../storage');

const store = createBlobsStore(getStore('rmk-tech-data'));
const app = createApp(store);

exports.handler = serverless(app);
