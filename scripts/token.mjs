// npm run token
// Prints the Swiggy access tokens from this computer's Swiggy login (made by
// "npm run dev"), ready to paste into Vercel → Settings → Environment Variables.
// The tokens are only printed in your Terminal. Never put them in the code,
// GitHub, or a chat.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { SERVERS } from '../server/config.js';

const root = process.env.MCP_REMOTE_CONFIG_DIR || path.join(os.homedir(), '.mcp-auth');
if (!fs.existsSync(root)) {
  console.log('\nNo Swiggy login found on this computer yet.');
  console.log('Run "npm run dev", finish the Swiggy login in the browser, stop it with Ctrl+C, then run "npm run token" again.\n');
  process.exit(1);
}

// mcp-remote keeps one folder per version and one file per server, named after an md5 of the server URL.
const files = [];
for (const dir of fs.readdirSync(root)) {
  const full = path.join(root, dir);
  if (!fs.statSync(full).isDirectory()) continue;
  for (const f of fs.readdirSync(full)) if (f.endsWith('_tokens.json')) files.push(path.join(full, f));
}

const out = [];
const DAY = 86400000;
for (const [name, url] of Object.entries(SERVERS)) {
  const hash = crypto.createHash('md5').update(url).digest('hex');
  const match = files.filter((f) => path.basename(f).startsWith(hash)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  if (!match) { out.push({ name, missing: true }); continue; }
  const t = JSON.parse(fs.readFileSync(match, 'utf8'));
  const issued = fs.statSync(match).mtimeMs;
  const expires = t.expires_in ? issued + t.expires_in * 1000 : issued + 5 * DAY;
  out.push({ name, token: t.access_token, expires });
}

const ok = out.filter((o) => o.token);
if (!ok.length) {
  console.log('\nFound a login folder but no Swiggy tokens in it. Run "npm run dev", log in, then try again.\n');
  process.exit(1);
}

console.log('\nCopy the lines between the dashes. In Vercel, open your project → Settings → Environment Variables,');
console.log('click in the first "Key" box and paste: Vercel splits them into separate variables. Save, then Redeploy.\n');
console.log('-'.repeat(60));
for (const o of ok) console.log(`SWIGGY_${o.name.toUpperCase()}_TOKEN=${o.token}`);
console.log('-'.repeat(60));
for (const o of out) {
  if (o.missing) console.log(`  ${o.name}: no login found (that part of the site will use saved data)`);
  else {
    const left = Math.round((o.expires - Date.now()) / DAY * 10) / 10;
    console.log(`  ${o.name}: valid until ${new Date(o.expires).toLocaleString('en-IN')}${left <= 0 ? '  ← EXPIRED: run npm run dev once to refresh it' : ` (about ${left} days)`}`);
  }
}
console.log('\nKeep these private: anyone with a token can use your Swiggy account.\n');
