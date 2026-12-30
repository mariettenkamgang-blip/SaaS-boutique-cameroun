import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store } from '../server/store.js';
import { seedDemo } from '../server/seed.js';
import { createApp } from '../server/app.js';

let tmpDir;
let server;
let base;
let cookie = '';
let cookie2 = '';
let demoShopId = '';
let demoProducts = [];

function grabCookie(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const c of list) {
    if (c.startsWith('lf_session=')) return c.split(';')[0];
  }
  return '';
}

async function call(pathname, { method = 'GET', body, auth } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  const ck = auth === undefined ? cookie : auth;
  if (ck) headers.cookie = ck;
  const res = await fetch(base + pathname, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, res };
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loryflow-test-'));
  const store = new Store(path.join(tmpDir, 'test.json'));
  seedDemo(store);
  const app = createApp({ store, distDir: path.join(tmpDir, 'dist-empty') });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
  const login = await call('/api/auth/login', {
    method: 'POST',
    body: { email: 'demo@loryflow.cm', password: 'demo1234' },
    auth: null,
  });
  assert.equal(login.status, 200, 'connexion démo');
  cookie = grabCookie(login.res);
  assert.ok(cookie, 'cookie de session émis');
});

after(() => {
  if (server) server.close();
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('config publique et vitrine démo', async () => {
  const cfg = await call('/api/config', { auth: null });
  assert.equal(cfg.status, 200);
  assert.ok(['campay', 'demo'].includes(cfg.data.payment.provider));
  assert.equal(typeof cfg.data.payment.live, 'boolean');
  assert.equal(cfg.data.payment.currency, 'XAF');
  assert.deepEqual(cfg.data.payment.operators.map((o) => o.id), ['mtn', 'orange']);
  assert.equal(cfg.data.demo.shop_slug, 'loryflow-demo');

  const shop = await call('/api/public/shops/loryflow-demo', { auth: null });
  assert.equal(shop.status, 200);
  assert.equal(shop.data.shop.name, 'Maison Lory');
  assert.equal(shop.data.shop.slug, 'loryflow-demo');
  assert.equal(shop.data.products.length, 8);
  assert.equal(shop.data.products[0].price > 0, true);
  assert.equal(shop.data.shop.email, undefined, 'aucune donnée sensible exposée');

  const missing = await call('/api/public/shops/boutique-inconnue', { auth: null });
  assert.equal(missing.status, 404);
});

test('routes commerçant protégées sans session', async () => {
  const r = await call('/api/shops', { auth: null });
  assert.equal(r.status, 401);
  const me = await call('/api/auth/me', { auth: null });
  assert.equal(me.status, 401);
});

test('inscription, création de boutique et produit en FCFA', async () => {
  const reg = await call('/api/auth/register', {
    method: 'POST',
    auth: null,
    body: {
      name: 'Test Vendeuse',
      email: 'vendeuse@example.cm',
      password: 'secret123',
      shopName: 'Atelier Test',
      city: 'Douala',
      phone: '690123456',
    },
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.data));
  assert.equal(reg.data.shop.slug, 'atelier-test');
  cookie2 = grabCookie(reg.res);
  assert.ok(cookie2);

  const shopId = reg.data.shop.id;
  const created = await call(`/api/shops/${shopId}/products`, {
    method: 'POST',
    auth: cookie2,
    body: { name: 'Pagne brodé', price: 15000, stock: 3, category: 'Pagne', image_url: '/images/p1.svg' },
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  assert.equal(created.data.product.price, 15000);

  const pub = await call('/api/public/shops/atelier-test', { auth: null });
  assert.equal(pub.status, 200);
  assert.equal(pub.data.products.length, 1);
  assert.equal(pub.data.products[0].name, 'Pagne brodé');

  // Un autre compte ne peut pas modifier cette boutique.
  const forbidden = await call(`/api/shops/${shopId}`, {
    method: 'PATCH',
    auth: cookie,
    body: { name: 'Piratage' },
  });
  assert.equal(forbidden.status, 404);
});

test('commande Mobile Money (mode démo) : création, validation, stock', async () => {
  const store = await call('/api/public/shops/loryflow-demo', { auth: null });
  demoProducts = store.data.products;
  const shopList = await call('/api/shops', { auth: cookie });
  demoShopId = shopList.data.shops.find((s) => s.slug === 'loryflow-demo').id;

  const robe = demoProducts.find((p) => p.name.includes('Robe wax'));
  const stockBefore = robe.stock;

  const created = await call('/api/public/shops/loryflow-demo/orders', {
    method: 'POST',
    auth: null,
    body: {
      customer: { name: 'Client Test', phone: '690 11 22 33', city: 'Yaoundé', address: 'Mvog-Ada' },
      payment_method: 'mobile_money',
      operator: 'mtn',
      items: [{ productId: robe.id, quantity: 2 }],
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const { order, payment } = created.data;
  assert.equal(order.total, robe.price * 2 + 1500);
  assert.equal(order.payment_method, 'mobile_money');
  assert.equal(order.payment_status, 'pending');
  assert.equal(payment.status, 'pending');
  assert.equal(payment.mode, 'demo');
  assert.equal(payment.operator, 'mtn');
  assert.equal(payment.operator_label, 'MTN Mobile Money');
  assert.equal(order.customer_phone, '237 •• •• 33', 'téléphone normalisé puis masqué côté public');

  // Stock décrémenté après commande
  const afterShop = await call('/api/public/shops/loryflow-demo', { auth: null });
  assert.equal(afterShop.data.products.find((p) => p.id === robe.id).stock, stockBefore - 2);

  // Suivi public
  const status = await call(`/api/public/orders/${order.reference}`, { auth: null });
  assert.equal(status.status, 200);
  assert.equal(status.data.order.reference, order.reference);
  assert.equal(status.data.payment.status, 'pending');

  // Validation du paiement simulé
  const confirm = await call(`/api/public/orders/${order.reference}/demo-confirm`, {
    method: 'POST',
    auth: null,
  });
  assert.equal(confirm.status, 200, JSON.stringify(confirm.data));
  assert.equal(confirm.data.payment.status, 'paid');
  assert.equal(confirm.data.order.payment_status, 'paid');

  // Deuxième validation refusée
  const again = await call(`/api/public/orders/${order.reference}/demo-confirm`, {
    method: 'POST',
    auth: null,
  });
  assert.equal(again.status, 409);

  // Le commerçant voit la commande et peut la faire évoluer
  const list = await call(`/api/shops/${demoShopId}/orders`, { auth: cookie });
  const mine = list.data.orders.find((o) => o.reference === order.reference);
  assert.ok(mine, 'commande visible dans le tableau de bord');
  assert.ok(mine.id, 'identifiant interne présent côté commerçant');
  assert.equal(mine.payment_status, 'paid');

  const moved = await call(`/api/orders/${mine.id}`, {
    method: 'PATCH',
    auth: cookie,
    body: { status: 'confirmed' },
  });
  assert.equal(moved.status, 200, JSON.stringify(moved.data));
  assert.equal(moved.data.order.status, 'confirmed');
});

test('refus : stock insuffisant, numéro invalide, opérateur manquant', async () => {
  const sac = demoProducts.find((p) => p.name.includes('Sac à main'));
  const baseOrder = {
    customer: { name: 'Cliente', phone: '690112233', city: 'Douala', address: 'Bonanjo' },
    payment_method: 'mobile_money',
    operator: 'orange',
  };

  const noOp = await call('/api/public/shops/loryflow-demo/orders', {
    method: 'POST',
    auth: null,
    body: { ...baseOrder, operator: undefined, items: [{ productId: sac.id, quantity: 1 }] },
  });
  assert.equal(noOp.status, 400);

  const badPhone = await call('/api/public/shops/loryflow-demo/orders', {
    method: 'POST',
    auth: null,
    body: { ...baseOrder, customer: { ...baseOrder.customer, phone: '12345' }, items: [{ productId: sac.id, quantity: 1 }] },
  });
  assert.equal(badPhone.status, 400);

  const tooMany = await call('/api/public/shops/loryflow-demo/orders', {
    method: 'POST',
    auth: null,
    body: { ...baseOrder, items: [{ productId: sac.id, quantity: 999 }] },
  });
  assert.equal(tooMany.status, 400);
});

test('commande en paiement à la livraison et cloisonnement des accès', async () => {
  const foulard = demoProducts.find((p) => p.name.includes('Foulard'));
  const created = await call('/api/public/shops/loryflow-demo/orders', {
    method: 'POST',
    auth: null,
    body: {
      customer: { name: 'Client COD', phone: '677 55 44 33', city: 'Kribi' },
      payment_method: 'cod',
      items: [{ productId: foulard.id, quantity: 1 }],
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  assert.equal(created.data.order.payment_status, 'unpaid');
  assert.equal(created.data.payment, null);

  // Validation de paiement impossible pour une commande à la livraison
  const confirm = await call(`/api/public/orders/${created.data.order.reference}/demo-confirm`, {
    method: 'POST',
    auth: null,
  });
  assert.equal(confirm.status, 400);

  // Retrouve la commande côté commerçant propriétaire
  const list = await call(`/api/shops/${demoShopId}/orders`, { auth: cookie });
  const mine = list.data.orders.find((o) => o.reference === created.data.order.reference);
  assert.ok(mine && mine.id, 'commande COD visible pour le propriétaire');
  assert.equal(mine.payment_status, 'unpaid');

  // Un autre commerçant ne peut ni lire ni modifier cette commande
  const other = await call(`/api/shops/${demoShopId}/orders`, { auth: cookie2 });
  assert.equal(other.status, 404);
  const patch = await call(`/api/orders/${mine.id}`, {
    method: 'PATCH',
    auth: cookie2,
    body: { status: 'delivered' },
  });
  assert.equal(patch.status, 404);

  const afterAttack = await call(`/api/shops/${demoShopId}/orders`, { auth: cookie });
  const untouched = afterAttack.data.orders.find((o) => o.reference === created.data.order.reference);
  assert.equal(untouched.status, 'pending', 'statut inchangé après tentative non autorisée');

  // Le propriétaire peut clôturer la commande (paiement à la livraison encaissé)
  const delivered = await call(`/api/orders/${mine.id}`, {
    method: 'PATCH',
    auth: cookie,
    body: { status: 'delivered' },
  });
  assert.equal(delivered.status, 200, JSON.stringify(delivered.data));
  assert.equal(delivered.data.order.status, 'delivered');
  assert.equal(delivered.data.order.payment_status, 'paid');
});
