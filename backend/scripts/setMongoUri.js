// Dev helper: safely writes MONGODB_URI into backend/.env.
// Run from the backend folder in YOUR OWN terminal:  node scripts/setMongoUri.js
// The URI is read from your keyboard and written straight to .env; it is never printed back.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const envPath = join(dirname(fileURLToPath(import.meta.url)), '..', '.env');
const rl = createInterface({ input: process.stdin, output: process.stdout });

let uri = (await rl.question('Paste your MongoDB Atlas connection string and press Enter:\n> ')).trim();
rl.close();

const fail = (msg) => {
  console.error(`\n✖ ${msg}\n  Nothing was changed.`);
  process.exit(1);
};

if (!/^mongodb(\+srv)?:\/\/[^\s]+@[^\s/]+/.test(uri)) fail('That doesn’t look like a MongoDB connection string (it should start with mongodb+srv:// and contain an @).');
if (/<\s*(password|db_password|user|username)\s*>/i.test(uri)) fail('The string still contains a placeholder like <db_password>. Replace it with your real password first.');

// Make sure a database name is present (…mongodb.net/roommatch?…).
const m = /^(mongodb(?:\+srv)?:\/\/[^/]+)(\/[^?]*)?(\?.*)?$/.exec(uri);
if (m && (!m[2] || m[2] === '/')) {
  uri = `${m[1]}/roommatch${m[3] ?? '?retryWrites=true&w=majority'}`;
  console.log('ℹ No database name found, so "roommatch" was added.');
}

let env = existsSync(envPath) ? readFileSync(envPath, 'utf8') : '';
env = env
  .split(/\r?\n/)
  .filter((line) => !/^\s*#?\s*MONGODB_URI\s*=/.test(line))
  .join('\n')
  .trimEnd();
writeFileSync(envPath, `${env}\nMONGODB_URI=${uri}\n`);

const host = /@([^/?]+)/.exec(uri)?.[1];
console.log(`\n✔ Saved MONGODB_URI (host: ${host}) to ${envPath}`);
