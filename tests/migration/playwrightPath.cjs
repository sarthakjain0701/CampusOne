// Portable Playwright & Chrome resolver for Windows and Unix.
// Prefers explicit env vars, then existing local ms-playwright-go cache, then system browsers.
const fs = require('node:fs');
const path = require('node:path');

function resolvePlaywrightPath() {
  if (process.env.PLAYWRIGHT_PATH && fs.existsSync(process.env.PLAYWRIGHT_PATH)) {
    return process.env.PLAYWRIGHT_PATH;
  }
  const candidates = [];
  if (process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, 'ms-playwright-go', '1.57.0', 'package'));
  }
  if (process.env.HOME) {
    candidates.push(path.join(process.env.HOME, '.cache', 'ms-playwright-go', '1.57.0', 'package'));
  }
  if (process.env.USERPROFILE) {
    candidates.push(path.join(process.env.USERPROFILE, '.cache', 'ms-playwright-go', '1.57.0', 'package'));
  }
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  return candidates[0] || path.join(process.env.HOME || '', '.cache', 'ms-playwright-go', '1.57.0', 'package');
}

function resolveChromePath() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return '/usr/bin/google-chrome';
}

module.exports = { resolvePlaywrightPath, resolveChromePath };
