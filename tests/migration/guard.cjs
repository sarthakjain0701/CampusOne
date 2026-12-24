// Guard the existing Node suites and local UAT Worker. Never allow redirects.
const assert = require('node:assert/strict');
assert.equal(process.env.GCLOUD_PROJECT, 'demo-campusone');
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^(localhost|127\.0\.0\.1):8080$/);
assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST || '', /^(localhost|127\.0\.0\.1):9099$/);
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
const original = global.fetch;
global.fetch = (input, options) => {
  const url = new URL(input.url || input);
  assert.equal(url.origin,'http://127.0.0.1:8080');
  assert.match(url.pathname, /^\/v1\/projects\/demo-campusone\/databases\/\(default\)\/documents([/:]|$)/);
  return original(input,{...options,redirect:'error'});
};
