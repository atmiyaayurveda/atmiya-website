import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const KEY_PATH = process.env.FIREBASE_SA_KEY_PATH;
if (!KEY_PATH || !fs.existsSync(KEY_PATH)) {
  console.error('Missing or invalid FIREBASE_SA_KEY_PATH');
  process.exit(1);
}

const sa = JSON.parse(fs.readFileSync(KEY_PATH, 'utf8'));
const PROJECT_ID = sa.project_id || 'iynj-e2b04';
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-sitecraft-e972ec9e-ddf2-4e7f-b2e6-056ba3d1097f';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const BACKUP_DIR = path.resolve(process.cwd(), '.firestore-backup');
const CHECKPOINT_FILE = path.join(BACKUP_DIR, '_checkpoint.json');

fs.mkdirSync(BACKUP_DIR, { recursive: true });

function base64Url(input) {
  return Buffer.from(input).toString('base64url');
}

async function getAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const signInput = `${header}.${claims}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signInput);
  const sig = signer.sign(sa.private_key, 'base64url');
  const assertion = `${signInput}.${sig}`;

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!resp.ok) {
    throw new Error(`OAuth token error: HTTP ${resp.status}`);
  }
  const data = await resp.json();
  return data.access_token;
}

function decodeValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) {
    return Array.isArray(v.arrayValue?.values) ? v.arrayValue.values.map(decodeValue) : [];
  }
  if ('mapValue' in v) {
    return decodeFields(v.mapValue?.fields || {});
  }
  return null;
}

function decodeFields(fields) {
  const out = {};
  for (const [k, val] of Object.entries(fields || {})) {
    out[k] = decodeValue(val);
  }
  return out;
}

function loadCheckpoint() {
  if (fs.existsSync(CHECKPOINT_FILE)) {
    return JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf8'));
  }
  return { completed: {}, pageTokens: {}, usersPrivateDone: {} };
}

function saveCheckpoint(cp) {
  fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify(cp, null, 2));
}

async function exportCollection(token, collectionPath, outFile, cp, pageSize = 50) {
  if (cp.completed[collectionPath]) {
    const existing = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : [];
    console.log(`[SKIP] ${collectionPath}: already backed up (${existing.length} docs)`);
    return existing;
  }

  let docs = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : [];
  const seenIds = new Set(docs.map((d) => d._id));
  let pageToken = cp.pageTokens[collectionPath] || '';

  while (true) {
    const params = new URLSearchParams({ pageSize: String(pageSize) });
    if (pageToken) params.set('pageToken', pageToken);

    const url = `${FIRESTORE_BASE}/${collectionPath}?${params.toString()}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (resp.status === 429) {
      saveCheckpoint(cp);
      fs.writeFileSync(outFile, JSON.stringify(docs, null, 2));
      throw new Error(`429 RESOURCE_EXHAUSTED while reading ${collectionPath} (checkpoint saved at ${docs.length} docs)`);
    }
    if (resp.status === 404) {
      break;
    }
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} reading ${collectionPath}`);
    }

    const body = await resp.json();
    const pageDocs = Array.isArray(body.documents) ? body.documents : [];
    for (const rawDoc of pageDocs) {
      const id = rawDoc.name.split('/').pop();
      if (!seenIds.has(id)) {
        seenIds.add(id);
        docs.push({
          _id: id,
          _name: rawDoc.name,
          _createTime: rawDoc.createTime,
          _updateTime: rawDoc.updateTime,
          data: decodeFields(rawDoc.fields || {}),
        });
      }
    }

    fs.writeFileSync(outFile, JSON.stringify(docs, null, 2));
    if (body.nextPageToken) {
      pageToken = body.nextPageToken;
      cp.pageTokens[collectionPath] = pageToken;
      saveCheckpoint(cp);
      await new Promise((r) => setTimeout(r, 150));
    } else {
      delete cp.pageTokens[collectionPath];
      cp.completed[collectionPath] = true;
      saveCheckpoint(cp);
      break;
    }
  }

  console.log(`[OK] ${collectionPath}: ${docs.length} docs`);
  return docs;
}

async function main() {
  const token = await getAccessToken();
  const cp = loadCheckpoint();

  const collections = [
    'settings',
    'products',
    'product_images',
    'articles',
    'coupons',
    'users',
    'orders',
    'consultations',
    'booked_slots',
    'assessment_results',
    'staff_users',
    'admin_config',
    'preorder_subscribers',
    'admins',
  ];

  const summary = {};
  for (const col of collections) {
    const outFile = path.join(BACKUP_DIR, `${col}.json`);
    const docs = await exportCollection(token, col, outFile, cp, col === 'product_images' ? 10 : 50);
    summary[col] = docs.length;
  }

  // Export users/{id}/private subcollection
  const users = JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, 'users.json'), 'utf8'));
  const privOutFile = path.join(BACKUP_DIR, 'users_private.json');
  const privMap = fs.existsSync(privOutFile) ? JSON.parse(fs.readFileSync(privOutFile, 'utf8')) : {};
  for (const u of users) {
    if (cp.usersPrivateDone[u._id]) continue;
    const url = `${FIRESTORE_BASE}/users/${encodeURIComponent(u._id)}/private/info`;
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (resp.status === 429) {
      fs.writeFileSync(privOutFile, JSON.stringify(privMap, null, 2));
      saveCheckpoint(cp);
      throw new Error(`429 RESOURCE_EXHAUSTED on users/${u._id}/private/info (checkpoint saved)`);
    }
    if (resp.ok) {
      const rawDoc = await resp.json();
      privMap[u._id] = decodeFields(rawDoc.fields || {});
    }
    cp.usersPrivateDone[u._id] = true;
    await new Promise((r) => setTimeout(r, 80));
  }
  fs.writeFileSync(privOutFile, JSON.stringify(privMap, null, 2));
  saveCheckpoint(cp);
  summary['users_private'] = Object.keys(privMap).length;

  console.log('\n=== BACKUP SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('BACKUP FAILED:', err.message);
  process.exit(1);
});
