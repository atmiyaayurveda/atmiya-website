import fs from 'node:fs';
import path from 'node:path';

const BACKUP_DIR = path.resolve(process.cwd(), '.firestore-backup');
const OUT_DIR = path.resolve(process.cwd(), '.d1-import');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Clean previous image SQL files
for (const f of fs.readdirSync(OUT_DIR)) {
  if (f.startsWith('seed_images_')) fs.unlinkSync(path.join(OUT_DIR, f));
}

function readJson(name, fallback = []) {
  const p = path.join(BACKUP_DIR, name);
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  return `'${String(v).replace(/'/g, "''")}'`;
}

const imgDocs = readJson('product_images.json');
const CHUNK_LEN = 75_000;
const docMap = new Map(imgDocs.map((doc) => [String(doc.data?.id || doc._id), doc]));
const rows = [];

for (const doc of imgDocs) {
  const d = doc.data || {};
  const id = String(d.id || doc._id);
  // Skip raw chunk docs; they are re-assembled from their parent manifest below
  if (/_c\d+$/.test(id) && docMap.has(id.replace(/_c\d+$/, ''))) continue;

  const now = new Date().toISOString();
  const createdAt = d.createdAt || doc._createTime || now;
  const updatedAt = d.updatedAt || doc._updateTime || now;

  let mimeType = d.mimeType || '';
  let rawB64 = '';

  if (typeof d.chunkCount === 'number' && d.chunkCount > 0) {
    const parts = [];
    for (let i = 0; i < d.chunkCount; i++) {
      const cDoc = docMap.get(`${id}_c${i}`);
      if (cDoc?.data?.data) parts.push(String(cDoc.data.data));
    }
    rawB64 = parts.join('');
  } else if (typeof d.dataUrl === 'string') {
    if (d.dataUrl.length <= CHUNK_LEN) {
      rows.push({ id, mimeType, dataUrl: d.dataUrl, chunkCount: 0, chunkData: null, createdAt, updatedAt });
      continue;
    }
    const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(d.dataUrl);
    if (match) {
      mimeType = match[1];
      rawB64 = match[2];
    }
  }

  if (rawB64) {
    const chunkCount = Math.ceil(rawB64.length / CHUNK_LEN);
    rows.push({ id, mimeType, dataUrl: null, chunkCount, chunkData: null, createdAt, updatedAt });
    for (let c = 0; c < chunkCount; c++) {
      rows.push({
        id: `${id}_c${c}`,
        mimeType: '',
        dataUrl: null,
        chunkCount: 0,
        chunkData: rawB64.slice(c * CHUNK_LEN, (c + 1) * CHUNK_LEN),
        createdAt,
        updatedAt,
      });
    }
  } else {
    rows.push({ id, mimeType, dataUrl: d.dataUrl || null, chunkCount: 0, chunkData: null, createdAt, updatedAt });
  }
}

let fileIdx = 0;
let currentLines = [];
let currentBytes = 0;
for (const r of rows) {
  const line = `INSERT OR REPLACE INTO product_images (id, mime_type, data_url, chunk_count, chunk_data, created_at, updated_at) VALUES (${[
    sqlVal(r.id),
    sqlVal(r.mimeType),
    sqlVal(r.dataUrl),
    sqlVal(r.chunkCount),
    sqlVal(r.chunkData),
    sqlVal(r.createdAt),
    sqlVal(r.updatedAt),
  ].join(', ')});`;
  if (currentLines.length > 0 && currentBytes + line.length > 85_000) {
    fs.writeFileSync(path.join(OUT_DIR, `seed_images_${String(fileIdx).padStart(3, '0')}.sql`), currentLines.join('\n'), 'utf8');
    fileIdx++;
    currentLines = [];
    currentBytes = 0;
  }
  currentLines.push(line);
  currentBytes += line.length;
}
if (currentLines.length > 0) {
  fs.writeFileSync(path.join(OUT_DIR, `seed_images_${String(fileIdx).padStart(3, '0')}.sql`), currentLines.join('\n'), 'utf8');
  fileIdx++;
}

console.log(`Generated ${fileIdx} image SQL batch files (${rows.length} rows from ${imgDocs.length} Firestore docs)`);
