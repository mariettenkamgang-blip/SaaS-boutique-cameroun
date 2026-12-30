import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { hashPassword, verifyPassword, signToken, verifyToken, parseCookies } from './auth.js';
import {
  paymentConfig,
  initiatePayment,
  refreshPayment,
  latestPaymentForOrder,
  normalizePhone,
  applyPaid,
} from './payments.js';

const COOKIE = 'lf_session';
const ORDER_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'failed'];
const IMAGE_RE =
  /^(data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+|\/images\/[A-Za-z0-9._-]+|https?:\/\/[^\s"'<>]+)$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function err(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function slugify(input) {
  const base = String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 34);
  return base || 'boutique';
}

function orderReference() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let out = 'LF-';
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return out;
}

function toInt(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(n);
}

function cleanImage(value, label = 'Image') {
  if (value === undefined) return undefined;
  if (value === null || value === '') return '';
  const v = String(value).trim();
  if (v.length > 2_500_000) throw err(400, `${label} trop lourde (2,5 Mo maximum).`);
  if (!IMAGE_RE.test(v)) throw err(400, `${label} invalide : téléversez un fichier ou utilisez une URL https.`);
  return v;
}

function cleanText(value, max, label, { min = 0 } = {}) {
  const v = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (v.length < min) throw err(400, `${label} est requis (${min} caractères minimum).`);
  if (v.length > max) throw err(400, `${label} est trop long (${max} caractères maximum).`);
  return v;
}

function publicShop(shop) {
  return {
    id: shop.id,
    name: shop.name,
    slug: shop.slug,
    description: shop.description,
    city: shop.city,
    phone: shop.phone,
    whatsapp: shop.whatsapp,
    theme_color: shop.theme_color,
    delivery_fee: shop.delivery_fee,
    announcement: shop.announcement,
    logo_url: shop.logo_url,
    cover_url: shop.cover_url,
    created_at: shop.created_at,
  };
}

function publicProduct(p) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    image_url: p.image_url,
    category: p.category,
    stock: p.stock,
    active: p.active,
  };
}

function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 6) return '••••';
  return `${digits.slice(0, 3)} •• •• ${digits.slice(-2)}`;
}

function publicOrder(order, shop) {
  return {
    reference: order.reference,
    status: order.status,
    payment_status: order.payment_status,
    payment_method: order.payment_method,
    payment_operator: order.payment_operator || null,
    payment_provider: order.payment_provider || null,
    payment_mode: order.payment_mode || null,
    customer_name: order.customer_name,
    customer_phone: maskPhone(order.customer_phone),
    customer_city: order.customer_city,
    customer_address: order.customer_address,
    subtotal: order.subtotal,
    delivery_fee: order.delivery_fee,
    total: order.total,
    currency: 'FCFA',
    created_at: order.created_at,
    shop: {
      name: shop.name,
      slug: shop.slug,
      phone: shop.phone,
      whatsapp: shop.whatsapp,
      city: shop.city,
    },
    items: (order.items || []).map((it) => ({
      name: it.name,
      price: it.price,
      quantity: it.quantity,
      image_url: it.image_url,
    })),
  };
}

function paymentView(p) {
  if (!p) return null;
  return {
    mode: p.mode,
    live: p.mode === 'live',
    provider: p.provider,
    reference: p.reference,
    status: p.status,
    operator: p.operator,
    operator_label: p.operator_label,
    phone: maskPhone(p.phone),
    payment_url: p.payment_url || null,
    ussd: p.ussd || null,
    message: p.message || null,
    amount: p.amount,
  };
}

function shopSummary(store, shop) {
  const products = store.productsByShop(shop.id);
  const orders = store.ordersByShop(shop.id).filter((o) => o.status !== 'cancelled');
  return {
    ...shop,
    products_count: products.filter((p) => p.active).length,
    orders_count: orders.length,
    pending_orders: orders.filter((o) => o.status === 'pending').length,
    revenue: orders.filter((o) => o.payment_status === 'paid').reduce((s, o) => s + o.total, 0),
  };
}

function restoreStock(store, order) {
  if (order.stock_restored) return;
  for (const it of order.items || []) {
    const p = store.data.products.find((x) => x.id === it.product_id);
    if (p && typeof p.stock === 'number') p.stock += it.quantity;
  }
  order.stock_restored = true;
}

function rateLimit(limit, windowMs) {
  const hits = new Map();
  return (req, res, next) => {
    const key = `${req.ip || 'local'}`;
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now - entry.start > windowMs) {
      hits.set(key, { start: now, count: 1 });
      return next();
    }
    entry.count += 1;
    if (entry.count > limit) {
      return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
    }
    next();
  };
}

export function createApp({ store, distDir }) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  // En-têtes de sécurité de base
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    next();
  });

  // Session
  app.use((req, res, next) => {
    const cookies = parseCookies(req.headers.cookie);
    const payload = verifyToken(cookies[COOKIE], store.sessionSecret);
    if (payload?.uid) {
      const user = store.userById(payload.uid);
      if (user) req.user = { id: user.id, name: user.name, email: user.email, created_at: user.created_at };
    }
    next();
  });

  const requireUser = (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Vous devez être connecté.' });
    next();
  };

  const ownShop = (req, shopId) => {
    const shop = store.shopById(shopId);
    if (!shop || shop.owner_id !== req.user.id) throw err(404, 'Boutique introuvable.');
    return shop;
  };

  const ownOrder = (req, orderId) => {
    const order = store.data.orders.find((o) => o.id === orderId);
    if (!order) throw err(404, 'Commande introuvable.');
    const shop = store.shopById(order.shop_id);
    if (!shop || shop.owner_id !== req.user.id) throw err(404, 'Commande introuvable.');
    return { order, shop };
  };

  const setSession = (req, res, userId) => {
    const token = signToken({ uid: userId, exp: Date.now() + 30 * 24 * 3600 * 1000 }, store.sessionSecret);
    res.cookie(COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.secure,
      path: '/',
      maxAge: 30 * 24 * 3600 * 1000,
    });
  };

  const authLimiter = rateLimit(20, 5 * 60 * 1000);
  const orderLimiter = rateLimit(40, 60 * 1000);

  // ---------------------------------------------------------------- config
  app.get('/api/config', (req, res) => {
    const config = paymentConfig();
    const demoUser = store.userByEmail('demo@loryflow.cm');
    const demoShop = store.shopBySlug('loryflow-demo');
    res.json({
      payment: {
        provider: config.provider,
        live: config.live,
        env: config.env,
        currency: config.currency,
        operators: config.operators,
        requiredEnv: config.requiredEnv,
        optionalEnv: config.optionalEnv,
      },
      demo: demoUser
        ? {
            email: 'demo@loryflow.cm',
            password: 'demo1234',
            shop_slug: demoShop ? demoShop.slug : 'loryflow-demo',
          }
        : null,
    });
  });

  // ---------------------------------------------------------------- auth
  app.post('/api/auth/register', authLimiter, (req, res) => {
    const { name, email, password, shopName, city, phone } = req.body || {};
    const cleanName = cleanText(name, 60, 'Le nom', { min: 2 });
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) throw err(400, 'Adresse e-mail invalide.');
    if (store.userByEmail(cleanEmail)) throw err(409, 'Un compte existe déjà avec cette adresse e-mail.');
    const pwd = String(password || '');
    if (pwd.length < 6) throw err(400, 'Le mot de passe doit contenir au moins 6 caractères.');
    if (pwd.length > 120) throw err(400, 'Mot de passe trop long.');
    const cleanShopName = cleanText(shopName, 60, 'Le nom de la boutique', { min: 2 });

    const now = new Date().toISOString();
    const user = {
      id: store.id('usr'),
      name: cleanName,
      email: cleanEmail,
      password_hash: hashPassword(pwd),
      created_at: now,
    };
    const shop = {
      id: store.id('shp'),
      owner_id: user.id,
      name: cleanShopName,
      slug: store.uniqueSlug(slugify(cleanShopName)),
      description: '',
      city: cleanText(city ?? '', 60, 'La ville') || '',
      phone: cleanText(phone ?? '', 30, 'Le téléphone') || '',
      whatsapp: '',
      theme_color: '#C1440E',
      delivery_fee: 0,
      announcement: '',
      logo_url: '',
      cover_url: '',
      active: true,
      created_at: now,
    };
    store.data.users.push(user);
    store.data.shops.push(shop);
    store.save();
    setSession(req, res, user.id);
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email }, shop: shopSummary(store, shop) });
  });

  app.post('/api/auth/login', authLimiter, (req, res) => {
    const { email, password } = req.body || {};
    const user = store.userByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw err(401, 'E-mail ou mot de passe incorrect.');
    }
    setSession(req, res, user.id);
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireUser, (req, res) => {
    res.json({
      user: req.user,
      shops: store.shopsByUser(req.user.id).map((s) => shopSummary(store, s)),
    });
  });

  // ---------------------------------------------------------------- boutiques
  app.get('/api/shops', requireUser, (req, res) => {
    res.json({ shops: store.shopsByUser(req.user.id).map((s) => shopSummary(store, s)) });
  });

  app.post('/api/shops', requireUser, (req, res) => {
    const body = req.body || {};
    const name = cleanText(body.name, 60, 'Le nom de la boutique', { min: 2 });
    let slug = slugify(body.slug || name);
    if (body.slug && !SLUG_RE.test(String(body.slug).trim().toLowerCase())) {
      throw err(400, 'Adresse de boutique invalide (3 à 40 caractères : lettres minuscules, chiffres et tirets).');
    }
    slug = store.uniqueSlug(slug);
    const now = new Date().toISOString();
    const shop = {
      id: store.id('shp'),
      owner_id: req.user.id,
      name,
      slug,
      description: cleanText(body.description ?? '', 400, 'La description') || '',
      city: cleanText(body.city ?? '', 60, 'La ville') || '',
      phone: cleanText(body.phone ?? '', 30, 'Le téléphone') || '',
      whatsapp: cleanText(body.whatsapp ?? '', 30, 'Le numéro WhatsApp') || '',
      theme_color: HEX_COLOR_RE.test(body.theme_color || '') ? body.theme_color : '#C1440E',
      delivery_fee: Math.max(0, toInt(body.delivery_fee, 0) || 0),
      announcement: cleanText(body.announcement ?? '', 160, "L'annonce") || '',
      logo_url: cleanImage(body.logo_url, 'Le logo') || '',
      cover_url: cleanImage(body.cover_url, 'La bannière') || '',
      active: body.active === undefined ? true : Boolean(body.active),
      created_at: now,
    };
    store.data.shops.push(shop);
    store.save();
    res.status(201).json({ shop: shopSummary(store, shop) });
  });

  app.get('/api/shops/:id', requireUser, (req, res) => {
    const shop = ownShop(req, req.params.id);
    res.json({ shop: shopSummary(store, shop) });
  });

  app.patch('/api/shops/:id', requireUser, (req, res) => {
    const shop = ownShop(req, req.params.id);
    const body = req.body || {};
    if (body.name !== undefined) shop.name = cleanText(body.name, 60, 'Le nom de la boutique', { min: 2 });
    if (body.slug !== undefined) {
      const slug = slugify(body.slug);
      if (!SLUG_RE.test(slug)) throw err(400, 'Adresse de boutique invalide (3 à 40 caractères).');
      shop.slug = store.uniqueSlug(slug, shop.id);
    }
    if (body.description !== undefined) shop.description = cleanText(body.description, 400, 'La description');
    if (body.city !== undefined) shop.city = cleanText(body.city, 60, 'La ville');
    if (body.phone !== undefined) shop.phone = cleanText(body.phone, 30, 'Le téléphone');
    if (body.whatsapp !== undefined) shop.whatsapp = cleanText(body.whatsapp, 30, 'Le numéro WhatsApp');
    if (body.theme_color !== undefined) {
      if (!HEX_COLOR_RE.test(String(body.theme_color))) throw err(400, 'Couleur invalide (format #RRGGBB).');
      shop.theme_color = body.theme_color;
    }
    if (body.delivery_fee !== undefined) {
      const fee = toInt(body.delivery_fee, 0);
      if (fee === null || fee < 0 || fee > 1_000_000) throw err(400, 'Frais de livraison invalides.');
      shop.delivery_fee = fee;
    }
    if (body.announcement !== undefined) shop.announcement = cleanText(body.announcement, 160, "L'annonce");
    const logo = cleanImage(body.logo_url, 'Le logo');
    if (logo !== undefined) shop.logo_url = logo;
    const cover = cleanImage(body.cover_url, 'La bannière');
    if (cover !== undefined) shop.cover_url = cover;
    if (body.active !== undefined) shop.active = Boolean(body.active);
    shop.updated_at = new Date().toISOString();
    store.save();
    res.json({ shop: shopSummary(store, shop) });
  });

  app.delete('/api/shops/:id', requireUser, (req, res) => {
    const shop = ownShop(req, req.params.id);
    const orderIds = new Set(store.data.orders.filter((o) => o.shop_id === shop.id).map((o) => o.id));
    store.data.shops = store.data.shops.filter((s) => s.id !== shop.id);
    store.data.products = store.data.products.filter((p) => p.shop_id !== shop.id);
    store.data.orders = store.data.orders.filter((o) => o.shop_id !== shop.id);
    store.data.payments = store.data.payments.filter((p) => !orderIds.has(p.order_id));
    store.save();
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------- produits
  app.get('/api/shops/:id/products', requireUser, (req, res) => {
    const shop = ownShop(req, req.params.id);
    const products = store.productsByShop(shop.id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    res.json({ products: products.map(publicProduct) });
  });

  app.post('/api/shops/:id/products', requireUser, (req, res) => {
    const shop = ownShop(req, req.params.id);
    const body = req.body || {};
    const name = cleanText(body.name, 80, 'Le nom du produit', { min: 2 });
    const price = toInt(body.price, null);
    if (price === null || price < 0 || price > 50_000_000) throw err(400, 'Prix invalide (en FCFA, nombre entier positif).');
    let stock = null;
    if (body.stock !== undefined && body.stock !== null && body.stock !== '') {
      stock = toInt(body.stock, null);
      if (stock === null || stock < 0 || stock > 1_000_000) throw err(400, 'Stock invalide (nombre entier positif, ou vide pour illimité).');
    }
    const product = {
      id: store.id('prd'),
      shop_id: shop.id,
      name,
      description: cleanText(body.description ?? '', 600, 'La description') || '',
      price,
      image_url: cleanImage(body.image_url, 'Le visuel') || '',
      category: cleanText(body.category ?? '', 40, 'La catégorie') || '',
      stock,
      active: body.active === undefined ? true : Boolean(body.active),
      created_at: new Date().toISOString(),
    };
    store.data.products.push(product);
    store.save();
    res.status(201).json({ product: publicProduct(product) });
  });

  app.patch('/api/products/:id', requireUser, (req, res) => {
    const product = store.data.products.find((p) => p.id === req.params.id);
    if (!product) throw err(404, 'Produit introuvable.');
    const shop = store.shopById(product.shop_id);
    if (!shop || shop.owner_id !== req.user.id) throw err(404, 'Produit introuvable.');
    const body = req.body || {};
    if (body.name !== undefined) product.name = cleanText(body.name, 80, 'Le nom du produit', { min: 2 });
    if (body.price !== undefined) {
      const price = toInt(body.price, null);
      if (price === null || price < 0 || price > 50_000_000) throw err(400, 'Prix invalide (en FCFA).');
      product.price = price;
    }
    if (body.stock !== undefined) {
      if (body.stock === null || body.stock === '') product.stock = null;
      else {
        const stock = toInt(body.stock, null);
        if (stock === null || stock < 0 || stock > 1_000_000) throw err(400, 'Stock invalide.');
        product.stock = stock;
      }
    }
    if (body.description !== undefined) product.description = cleanText(body.description, 600, 'La description');
    if (body.category !== undefined) product.category = cleanText(body.category, 40, 'La catégorie');
    if (body.active !== undefined) product.active = Boolean(body.active);
    const image = cleanImage(body.image_url, 'Le visuel');
    if (image !== undefined) product.image_url = image;
    product.updated_at = new Date().toISOString();
    store.save();
    res.json({ product: publicProduct(product) });
  });

  app.delete('/api/products/:id', requireUser, (req, res) => {
    const product = store.data.products.find((p) => p.id === req.params.id);
    if (!product) throw err(404, 'Produit introuvable.');
    const shop = store.shopById(product.shop_id);
    if (!shop || shop.owner_id !== req.user.id) throw err(404, 'Produit introuvable.');
    store.data.products = store.data.products.filter((p) => p.id !== product.id);
    store.save();
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------- commandes (boutiquier)
  app.get('/api/shops/:id/orders', requireUser, (req, res) => {
    const shop = ownShop(req, req.params.id);
    const status = String(req.query.status || '');
    let orders = store.ordersByShop(shop.id);
    if (ORDER_STATUSES.includes(status)) orders = orders.filter((o) => o.status === status);
    res.json({ orders });
  });

  app.get('/api/shops/:id/stats', requireUser, (req, res) => {
    const shop = ownShop(req, req.params.id);
    const orders = store.ordersByShop(shop.id);
    const active = orders.filter((o) => o.status !== 'cancelled');
    const paid = active.filter((o) => o.payment_status === 'paid');
    const revenue = paid.reduce((s, o) => s + o.total, 0);

    const byProduct = new Map();
    for (const o of active) {
      for (const it of o.items || []) {
        const cur = byProduct.get(it.name) || { name: it.name, quantity: 0, revenue: 0, image_url: it.image_url };
        cur.quantity += it.quantity;
        cur.revenue += it.price * it.quantity;
        byProduct.set(it.name, cur);
      }
    }
    const top = [...byProduct.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);

    res.json({
      stats: {
        revenue,
        orders_count: active.length,
        paid_count: paid.length,
        pending_count: active.filter((o) => o.status === 'pending').length,
        to_ship_count: active.filter((o) => o.status === 'confirmed').length,
        products_count: store.productsByShop(shop.id).filter((p) => p.active).length,
        average_order: paid.length ? Math.round(revenue / paid.length) : 0,
        top_products: top,
        recent_orders: orders.slice(0, 5),
      },
    });
  });

  app.patch('/api/orders/:id', requireUser, (req, res) => {
    const { order } = ownOrder(req, req.params.id);
    const body = req.body || {};
    if (body.status !== undefined) {
      if (!ORDER_STATUSES.includes(body.status)) throw err(400, 'Statut de commande invalide.');
      const previous = order.status;
      order.status = body.status;
      if (body.status === 'cancelled' && previous !== 'cancelled') restoreStock(store, order);
      if (body.status === 'delivered' && order.payment_method === 'cod' && order.payment_status === 'unpaid') {
        order.payment_status = 'paid';
      }
    }
    if (body.payment_status !== undefined) {
      if (!PAYMENT_STATUSES.includes(body.payment_status)) throw err(400, 'Statut de paiement invalide.');
      order.payment_status = body.payment_status;
      if (body.payment_status === 'paid') {
        const p = latestPaymentForOrder(store, order.id);
        if (p && p.status !== 'paid') {
          p.status = 'paid';
          p.updated_at = new Date().toISOString();
        }
      }
    }
    order.updated_at = new Date().toISOString();
    store.save();
    res.json({ order });
  });

  // ---------------------------------------------------------------- boutique publique
  app.get('/api/public/shops/:slug', (req, res) => {
    const shop = store.shopBySlug(req.params.slug);
    if (!shop || !shop.active) throw err(404, 'Boutique introuvable ou indisponible.');
    const products = store
      .productsByShop(shop.id)
      .filter((p) => p.active)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    res.json({ shop: publicShop(shop), products: products.map(publicProduct) });
  });

  app.post('/api/public/shops/:slug/orders', orderLimiter, async (req, res) => {
    const shop = store.shopBySlug(req.params.slug);
    if (!shop || !shop.active) throw err(404, 'Boutique introuvable ou indisponible.');
    const body = req.body || {};
    const customer = body.customer || {};

    const customerName = cleanText(customer.name, 80, 'Le nom du client', { min: 2 });
    const rawPhone = String(customer.phone || '');
    if (normalizePhone(rawPhone) === null) throw err(400, 'Numéro de téléphone invalide. Utilisez un numéro camerounais, ex. 6 XX XX XX XX.');
    const customerCity = cleanText(customer.city ?? shop.city ?? '', 60, 'La ville') || '';
    if (!customerCity) throw err(400, 'La ville de livraison est requise.');
    const customerAddress = cleanText(customer.address ?? '', 200, "L'adresse de livraison");
    const note = cleanText(customer.note ?? '', 300, 'La note') || '';

    const paymentMethod = body.payment_method === 'mobile_money' ? 'mobile_money' : 'cod';
    let operator = null;
    if (paymentMethod === 'mobile_money') {
      operator = ['mtn', 'orange'].includes(body.operator) ? body.operator : null;
      if (!operator) throw err(400, 'Choisissez un opérateur Mobile Money (MTN ou Orange).');
    }

    const itemsIn = Array.isArray(body.items) ? body.items : [];
    if (itemsIn.length === 0 || itemsIn.length > 50) throw err(400, 'Votre panier est vide.');

    const merged = new Map();
    for (const it of itemsIn) {
      const qty = toInt(it.quantity, null);
      if (!it.productId || qty === null || qty < 1 || qty > 99) throw err(400, 'Quantité invalide dans le panier.');
      merged.set(it.productId, (merged.get(it.productId) || 0) + qty);
    }

    const orderItems = [];
    let subtotal = 0;
    for (const [productId, quantity] of merged) {
      const product = store.data.products.find((p) => p.id === productId && p.shop_id === shop.id && p.active);
      if (!product) throw err(400, "Un article du panier n'est plus disponible. Vérifiez votre panier.");
      if (typeof product.stock === 'number' && product.stock < quantity) {
        throw err(409, `Stock insuffisant pour « ${product.name} » (${product.stock} restant${product.stock > 1 ? 's' : ''}).`);
      }
      orderItems.push({
        product_id: product.id,
        name: product.name,
        price: product.price,
        quantity,
        image_url: product.image_url,
      });
      subtotal += product.price * quantity;
    }

    // Décrément du stock
    for (const it of orderItems) {
      const product = store.data.products.find((p) => p.id === it.product_id);
      if (product && typeof product.stock === 'number') product.stock -= it.quantity;
    }

    const deliveryFee = Math.max(0, toInt(shop.delivery_fee, 0) || 0);
    const now = new Date().toISOString();
    let reference = orderReference();
    while (store.orderByReference(reference)) reference = orderReference();

    const order = {
      id: store.id('ord'),
      shop_id: shop.id,
      reference,
      customer_name: customerName,
      customer_phone: normalizePhone(rawPhone),
      customer_city: customerCity,
      customer_address: customerAddress,
      note,
      items: orderItems,
      subtotal,
      delivery_fee: deliveryFee,
      total: subtotal + deliveryFee,
      currency: 'FCFA',
      status: 'pending',
      payment_method: paymentMethod,
      payment_status: 'unpaid',
      payment_operator: operator,
      payment_provider: null,
      payment_mode: null,
      payment_reference: null,
      payment_phone: null,
      created_at: now,
      updated_at: now,
    };
    store.data.orders.push(order);
    store.save();

    let payment = null;
    let paymentError = null;
    if (paymentMethod === 'mobile_money') {
      try {
        payment = await initiatePayment(store, order, shop, { operator, phone: rawPhone });
      } catch (e) {
        paymentError = e.message || "Le paiement n'a pas pu être initié.";
        order.payment_status = 'failed';
        order.updated_at = new Date().toISOString();
        store.save();
      }
    }

    res.status(201).json({
      order: publicOrder(order, shop),
      payment: paymentView(payment),
      payment_error: paymentError,
    });
  });

  app.get('/api/public/orders/:reference', (req, res) => {
    const order = store.orderByReference(req.params.reference);
    if (!order) throw err(404, 'Commande introuvable. Vérifiez la référence.');
    const shop = store.shopById(order.shop_id);
    const payment = latestPaymentForOrder(store, order.id);
    res.json({
      order: publicOrder(order, shop),
      payment: paymentView(payment),
      shop_payment_live: paymentConfig().live,
    });
  });

  app.post('/api/public/orders/:reference/pay', orderLimiter, async (req, res) => {
    const order = store.orderByReference(req.params.reference);
    if (!order) throw err(404, 'Commande introuvable.');
    const shop = store.shopById(order.shop_id);
    if (order.payment_status === 'paid') throw err(409, 'Cette commande est déjà payée.');
    if (order.status === 'cancelled') throw err(409, 'Cette commande a été annulée.');
    const body = req.body || {};
    const operator = ['mtn', 'orange'].includes(body.operator) ? body.operator : order.payment_operator || 'mtn';
    const phone = body.phone || order.customer_phone;
    let payment;
    let paymentError = null;
    try {
      payment = await initiatePayment(store, order, shop, { operator, phone });
    } catch (e) {
      paymentError = e.message || "Le paiement n'a pas pu être initié.";
      order.payment_status = 'failed';
      order.updated_at = new Date().toISOString();
      store.save();
    }
    res.json({ order: publicOrder(order, shop), payment: paymentView(payment), payment_error: paymentError });
  });

  app.get('/api/public/orders/:reference/payment', async (req, res) => {
    const order = store.orderByReference(req.params.reference);
    if (!order) throw err(404, 'Commande introuvable.');
    const shop = store.shopById(order.shop_id);
    let payment = latestPaymentForOrder(store, order.id);
    let warning = null;
    if (payment && payment.mode === 'live' && payment.status === 'pending') {
      try {
        payment = await refreshPayment(store, order, payment);
      } catch (e) {
        warning = e.message || 'Statut temporairement indisponible.';
      }
    }
    res.json({ order: publicOrder(order, shop), payment: paymentView(payment), warning });
  });

  app.post('/api/public/orders/:reference/demo-confirm', orderLimiter, (req, res) => {
    if (paymentConfig().live) {
      throw err(403, 'Mode démonstration désactivé : les paiements Mobile Money réels sont activés.');
    }
    const order = store.orderByReference(req.params.reference);
    if (!order) throw err(404, 'Commande introuvable.');
    const shop = store.shopById(order.shop_id);
    if (order.payment_method !== 'mobile_money') throw err(400, "Cette commande n'est pas réglée par Mobile Money.");
    if (order.payment_status === 'paid') throw err(409, 'Cette commande est déjà payée.');
    if (order.status === 'cancelled') throw err(409, 'Cette commande a été annulée.');
    let payment = latestPaymentForOrder(store, order.id);
    if (!payment) {
      payment = {
        id: store.id('pay'),
        order_id: order.id,
        shop_id: shop.id,
        amount: order.total,
        currency: 'XAF',
        operator: order.payment_operator || 'mtn',
        operator_label: order.payment_operator === 'orange' ? 'Orange Money' : 'MTN Mobile Money',
        phone: order.customer_phone,
        provider: 'demo',
        mode: 'demo',
        status: 'pending',
        reference: `DEMO-${order.reference}`,
        payment_url: null,
        ussd: null,
        message: 'Mode démonstration : aucun montant réel n’est débité.',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      store.data.payments.push(payment);
    }
    applyPaid(store, order, payment);
    store.save();
    res.json({ order: publicOrder(order, shop), payment: paymentView(payment) });
  });

  // ---------------------------------------------------------------- webhook Campay
  app.post('/api/payments/webhook/campay', async (req, res) => {
    const body = req.body || {};
    const ref = body.reference || body.transaction_reference;
    if (!ref) return res.json({ ok: true });
    const payment = store.data.payments.find((p) => p.reference === ref || p.reference === `DEMO-${ref}`);
    if (!payment) return res.json({ ok: true });
    const order = store.data.orders.find((o) => o.id === payment.order_id);
    if (order && payment.mode === 'live') {
      // On ne fait pas confiance au corps du webhook : on revérifie auprès de Campay.
      try {
        await refreshPayment(store, order, payment);
      } catch {
        /* le statut sera revérifié par le client ou plus tard */
      }
    }
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------- API 404 + statiques + SPA
  app.use('/api', (req, res) => res.status(404).json({ error: 'Ressource introuvable.' }));

  const indexFile = distDir ? path.join(distDir, 'index.html') : null;
  if (indexFile && fs.existsSync(indexFile)) {
    app.use(express.static(distDir, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(indexFile));
  }

  // Gestion des erreurs (français)
  app.use((e, req, res, next) => {
    if (res.headersSent) return next(e);
    const status = e.status || 500;
    if (status >= 500) console.error('[erreur]', e.message);
    const message =
      status === 500 ? 'Une erreur inattendue est survenue. Réessayez dans un instant.' : e.message || 'Requête invalide.';
    if (req.path.startsWith('/api')) return res.status(status).json({ error: message });
    res.status(status).send(message);
  });

  return app;
}
