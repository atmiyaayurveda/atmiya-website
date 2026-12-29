import fs from 'node:fs';
import path from 'node:path';

const BACKUP_DIR = path.resolve(process.cwd(), '.firestore-backup');
const OUT_DIR = path.resolve(process.cwd(), '.d1-import');
fs.mkdirSync(OUT_DIR, { recursive: true });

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

function boolInt(v, defaultVal = false) {
  if (v === undefined || v === null) return defaultVal ? 1 : 0;
  return v ? 1 : 0;
}

const stmts = [];
const counts = {};

// 1. settings
const settingsDocs = readJson('settings.json');
counts.settings = settingsDocs.length;
for (const doc of settingsDocs) {
  const d = doc.data || {};
  stmts.push(
    `INSERT OR REPLACE INTO settings (id, data_json, updated_at) VALUES (${sqlVal(doc._id)}, ${sqlVal(JSON.stringify(d))}, ${sqlVal(d.updatedAt || doc._updateTime || new Date().toISOString())});`,
  );
}

// 2. products
const productDocs = readJson('products.json');
counts.products = productDocs.length;
for (const doc of productDocs) {
  const d = doc.data || {};
  const id = String(d.id || doc._id);
  const now = new Date().toISOString();
  stmts.push(
    `INSERT OR REPLACE INTO products (id, slug, name, category, pack_size, short_description, full_description, price, in_stock, stock_count, image_url, model3d_url, gallery_urls_json, ingredients, usage_instructions, storage_instructions, precautions, requires_consultation, lab_tested_heavy_metals, no_preservatives, published, deleted, featured_herb_id, created_at, updated_at) VALUES (${[
      sqlVal(id),
      sqlVal(d.slug || id),
      sqlVal(d.name || ''),
      sqlVal(d.category || 'Daily Wellness'),
      sqlVal(d.packSize || ''),
      sqlVal(d.shortDescription || ''),
      sqlVal(d.fullDescription || ''),
      sqlVal(typeof d.price === 'number' ? d.price : null),
      boolInt(d.inStock, true),
      sqlVal(typeof d.stockCount === 'number' ? d.stockCount : 0),
      sqlVal(d.imageUrl || null),
      sqlVal(d.model3dUrl || null),
      sqlVal(JSON.stringify(Array.isArray(d.galleryUrls) ? d.galleryUrls : [])),
      sqlVal(d.ingredients || ''),
      sqlVal(d.usageInstructions || ''),
      sqlVal(d.storageInstructions || ''),
      sqlVal(d.precautions || ''),
      boolInt(d.requiresConsultation, false),
      boolInt(d.labTestedHeavyMetals, true),
      boolInt(d.noPreservatives, true),
      d.published === false ? 0 : 1,
      d.deleted === true ? 1 : 0,
      sqlVal(d.featuredHerbId || null),
      sqlVal(d.createdAt || doc._createTime || now),
      sqlVal(d.updatedAt || doc._updateTime || now),
    ].join(', ')});`,
  );
}

// 3. articles
const articleDocs = readJson('articles.json');
counts.articles = articleDocs.length;
for (const doc of articleDocs) {
  const d = doc.data || {};
  const id = String(d.id || doc._id);
  const now = new Date().toISOString();
  stmts.push(
    `INSERT OR REPLACE INTO articles (id, slug, title, category, read_time, published_date, excerpt, content_json, author, image_url, created_at, updated_at) VALUES (${[
      sqlVal(id),
      sqlVal(d.slug || id),
      sqlVal(d.title || ''),
      sqlVal(d.category || 'Ayurvedic Education'),
      sqlVal(d.readTime || '4 min read'),
      sqlVal(d.publishedDate || ''),
      sqlVal(d.excerpt || ''),
      sqlVal(JSON.stringify(Array.isArray(d.content) ? d.content : [])),
      sqlVal(d.author || 'Atmiya Ayurveda Editorial'),
      sqlVal(d.imageUrl || null),
      sqlVal(d.createdAt || doc._createTime || now),
      sqlVal(d.updatedAt || doc._updateTime || now),
    ].join(', ')});`,
  );
}

// 4. coupons
const couponDocs = readJson('coupons.json');
counts.coupons = couponDocs.length;
for (const doc of couponDocs) {
  const d = doc.data || {};
  const code = String(d.code || doc._id).toUpperCase();
  stmts.push(
    `INSERT OR REPLACE INTO coupons (code, type, value, min_subtotal, active, scope, updated_at) VALUES (${[
      sqlVal(code),
      sqlVal(d.type === 'flat' ? 'flat' : 'percent'),
      sqlVal(Number(d.value || 10)),
      sqlVal(Number(d.minSubtotal || 0)),
      boolInt(d.active, true),
      sqlVal(d.scope === 'consultation' ? 'consultation' : 'checkout'),
      sqlVal(d.updatedAt || doc._updateTime || new Date().toISOString()),
    ].join(', ')});`,
  );
}

// 5. users + users_private
const userDocs = readJson('users.json');
const usersPriv = readJson('users_private.json', {});
counts.users = userDocs.length;
for (const doc of userDocs) {
  const d = doc.data || {};
  const priv = usersPriv[doc._id] || {};
  const id = String(d.id || doc._id);
  const now = new Date().toISOString();
  const addresses = Array.isArray(priv.addresses)
    ? priv.addresses
    : Array.isArray(d.addresses)
      ? d.addresses
      : [];
  const wishlist = Array.isArray(priv.wishlist)
    ? priv.wishlist
    : Array.isArray(d.wishlist)
      ? d.wishlist
      : [];
  stmts.push(
    `INSERT OR REPLACE INTO users (id, name, email, phone, gender, dob, addresses_json, wishlist_json, password_hash, password_updated_at, reset_token, reset_expires_at, auth_provider, created_at, updated_at) VALUES (${[
      sqlVal(id),
      sqlVal(priv.name || d.name || 'Customer'),
      sqlVal(String(priv.email || d.email || '').toLowerCase()),
      sqlVal(priv.phone || d.phone || ''),
      sqlVal(priv.gender || d.gender || null),
      sqlVal(priv.dob || d.dob || null),
      sqlVal(JSON.stringify(addresses)),
      sqlVal(JSON.stringify(wishlist)),
      sqlVal(priv.passwordHash || d.passwordHash || ''),
      sqlVal(priv.passwordUpdatedAt || d.passwordUpdatedAt || null),
      sqlVal(priv.resetToken || null),
      sqlVal(typeof priv.resetExpiresAt === 'number' ? priv.resetExpiresAt : null),
      sqlVal(priv.authProvider || d.authProvider || null),
      sqlVal(d.createdAt || doc._createTime || now),
      sqlVal(d.updatedAt || doc._updateTime || now),
    ].join(', ')});`,
  );
}

// 6. orders
const orderDocs = readJson('orders.json');
counts.orders = orderDocs.length;
for (const doc of orderDocs) {
  const d = doc.data || {};
  const id = String(d.id || doc._id);
  const now = new Date().toISOString();
  stmts.push(
    `INSERT OR REPLACE INTO orders (id, reference, user_id, customer_json, items_json, subtotal, discount_amount, coupon_code, shipping_charge, tax_amount, total_amount, payment_method, payment_status, cashfree_order_id, cashfree_payment_id, status, notification_status_json, shiprocket_json, created_at, updated_at) VALUES (${[
      sqlVal(id),
      sqlVal(d.reference || id),
      sqlVal(d.userId && d.userId !== 'guest' ? String(d.userId) : null),
      sqlVal(JSON.stringify(d.customer || {})),
      sqlVal(JSON.stringify(Array.isArray(d.items) ? d.items : [])),
      sqlVal(Number(d.subtotal || 0)),
      sqlVal(Number(d.discountAmount || 0)),
      sqlVal(d.couponCode || null),
      sqlVal(Number(d.shippingCharge || 0)),
      sqlVal(Number(d.taxAmount || 0)),
      sqlVal(Number(d.totalAmount || 0)),
      sqlVal(d.paymentMethod === 'cashfree' ? 'cashfree' : 'cod'),
      sqlVal(d.paymentStatus || 'pending'),
      sqlVal(d.cashfreeOrderId || null),
      sqlVal(d.cashfreePaymentId || null),
      sqlVal(d.status || 'Pending Payment'),
      sqlVal(JSON.stringify(d.notificationStatus || {})),
      sqlVal(d.shiprocket ? JSON.stringify(d.shiprocket) : null),
      sqlVal(d.createdAt || doc._createTime || now),
      sqlVal(d.updatedAt || doc._updateTime || now),
    ].join(', ')});`,
  );
}

// 7. consultations
const consultDocs = readJson('consultations.json');
counts.consultations = consultDocs.length;
for (const doc of consultDocs) {
  const d = doc.data || {};
  const id = String(d.id || doc._id);
  const now = new Date().toISOString();
  stmts.push(
    `INSERT OR REPLACE INTO consultations (id, reference, user_id, full_name, phone, email, city, date_of_birth, consultation_type, consultation_mode, is_follow_up, doctor_id, doctor_name, preferred_date, time_slot, fee_amount, original_fee_amount, coupon_code, discount_amount, payment_method, payment_status, cashfree_order_id, cashfree_payment_id, slot_locked_until, notification_delivery, message, status, created_at, updated_at) VALUES (${[
      sqlVal(id),
      sqlVal(d.reference || id),
      sqlVal(d.userId || null),
      sqlVal(d.fullName || ''),
      sqlVal(d.phone || ''),
      sqlVal(d.email || ''),
      sqlVal(d.city || ''),
      sqlVal(d.dateOfBirth || null),
      sqlVal(d.consultationType || ''),
      sqlVal(d.consultationMode || null),
      boolInt(d.isFollowUp, false),
      sqlVal(d.doctorId || null),
      sqlVal(d.doctorName || null),
      sqlVal(d.preferredDate || ''),
      sqlVal(d.timeSlot || null),
      sqlVal(typeof d.feeAmount === 'number' ? d.feeAmount : null),
      sqlVal(typeof d.originalFeeAmount === 'number' ? d.originalFeeAmount : null),
      sqlVal(d.couponCode || null),
      sqlVal(typeof d.discountAmount === 'number' ? d.discountAmount : null),
      sqlVal(d.paymentMethod || null),
      sqlVal(d.paymentStatus || null),
      sqlVal(d.cashfreeOrderId || null),
      sqlVal(d.cashfreePaymentId || null),
      sqlVal(d.slotLockedUntil || null),
      sqlVal(d.notificationDelivery || null),
      sqlVal(d.message || ''),
      sqlVal(d.status || 'Enquiry Received (Pending Clinic Review)'),
      sqlVal(d.createdAt || doc._createTime || now),
      sqlVal(d.updatedAt || doc._updateTime || now),
    ].join(', ')});`,
  );
}

// 8. booked_slots
const slotDocs = readJson('booked_slots.json');
counts.booked_slots = slotDocs.length;
for (const doc of slotDocs) {
  const d = doc.data || {};
  const id = String(d.id || doc._id);
  stmts.push(
    `INSERT OR REPLACE INTO booked_slots (id, doctor_id, date, time_slot, locked_until, locked_until_ms, enquiry_reference, created_at) VALUES (${[
      sqlVal(id),
      sqlVal(d.doctorId || 'doc-sahaj'),
      sqlVal(d.date || ''),
      sqlVal(d.timeSlot || ''),
      sqlVal(d.lockedUntil || ''),
      sqlVal(Number(d.lockedUntilMs || 0)),
      sqlVal(d.enquiryReference || ''),
      sqlVal(d.createdAt || doc._createTime || new Date().toISOString()),
    ].join(', ')});`,
  );
}

// 9. staff_users
const staffDocs = readJson('staff_users.json');
counts.staff_users = staffDocs.length;
for (const doc of staffDocs) {
  const d = doc.data || {};
  const id = String(d.id || doc._id);
  const now = new Date().toISOString();
  stmts.push(
    `INSERT OR REPLACE INTO staff_users (id, username, name, active, permissions_json, password_hash, password_updated_at, reset_token, reset_expires_at, created_at, updated_at) VALUES (${[
      sqlVal(id),
      sqlVal(String(d.username || id).toLowerCase()),
      sqlVal(d.name || 'Staff'),
      boolInt(d.active, true),
      sqlVal(JSON.stringify(Array.isArray(d.permissions) ? d.permissions : [])),
      sqlVal(d.passwordHash || ''),
      sqlVal(d.passwordUpdatedAt || null),
      sqlVal(d.resetToken || null),
      sqlVal(typeof d.resetExpiresAt === 'number' ? d.resetExpiresAt : null),
      sqlVal(d.createdAt || doc._createTime || now),
      sqlVal(d.updatedAt || doc._updateTime || now),
    ].join(', ')});`,
  );
}

// 10. admin_config
const adminDocs = readJson('admin_config.json');
counts.admin_config = adminDocs.length;
for (const doc of adminDocs) {
  const d = doc.data || {};
  stmts.push(
    `INSERT OR REPLACE INTO admin_config (id, admin_id, admin_password_hash, reset_token, reset_expires_at, updated_at) VALUES (${[
      sqlVal(doc._id),
      sqlVal(d.adminId || null),
      sqlVal(d.adminPasswordHash || null),
      sqlVal(d.resetToken || null),
      sqlVal(typeof d.resetExpiresAt === 'number' ? d.resetExpiresAt : null),
      sqlVal(d.updatedAt || doc._updateTime || new Date().toISOString()),
    ].join(', ')});`,
  );
}

// 11. preorder_subscribers
const subDocs = readJson('preorder_subscribers.json');
counts.preorder_subscribers = subDocs.length;
for (const doc of subDocs) {
  const d = doc.data || {};
  const id = String(d.id || doc._id);
  const now = new Date().toISOString();
  stmts.push(
    `INSERT OR REPLACE INTO preorder_subscribers (id, email, name, target_date, notified, notified_at, created_at, updated_at) VALUES (${[
      sqlVal(id),
      sqlVal(d.email || ''),
      sqlVal(d.name || null),
      sqlVal(d.targetDate || null),
      boolInt(d.notified, false),
      sqlVal(d.notifiedAt || null),
      sqlVal(d.createdAt || doc._createTime || now),
      sqlVal(d.updatedAt || doc._updateTime || now),
    ].join(', ')});`,
  );
}

fs.writeFileSync(path.join(OUT_DIR, 'seed_core.sql'), stmts.join('\n'), 'utf8');

// 12. product_images (split into chunks of 8 docs per SQL file so wrangler d1 execute stays well within payload limits)
const imgDocs = readJson('product_images.json');
counts.product_images = imgDocs.length;
const BATCH = 8;
let batchIdx = 0;
for (let i = 0; i < imgDocs.length; i += BATCH) {
  const slice = imgDocs.slice(i, i + BATCH);
  const lines = slice.map((doc) => {
    const d = doc.data || {};
    const id = String(d.id || doc._id);
    const now = new Date().toISOString();
    return `INSERT OR REPLACE INTO product_images (id, mime_type, data_url, chunk_count, chunk_data, created_at, updated_at) VALUES (${[
      sqlVal(id),
      sqlVal(d.mimeType || ''),
      sqlVal(d.dataUrl || null),
      sqlVal(typeof d.chunkCount === 'number' ? d.chunkCount : 0),
      sqlVal(d.data || null),
      sqlVal(d.createdAt || doc._createTime || now),
      sqlVal(d.updatedAt || doc._updateTime || now),
    ].join(', ')});`;
  });
  fs.writeFileSync(path.join(OUT_DIR, `seed_images_${batchIdx}.sql`), lines.join('\n'), 'utf8');
  batchIdx++;
}

console.log('Generated SQL files in .d1-import/', { ...counts, imageBatchFiles: batchIdx });
