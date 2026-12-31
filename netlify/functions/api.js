const { connectLambda, getStore } = require('@netlify/blobs');
const serverless = require('serverless-http');
const { createApp } = require('../../app');
const { createBlobsStore } = require('../../storage');

let handler;

exports.handler = async (event, context) => {
  connectLambda(event);
  if (!handler) {
    const store = createBlobsStore(getStore('rmk-tech-data'));
    handler = serverless(createApp(store));
  }
  return handler(event, context);
};
