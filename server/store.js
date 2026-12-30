import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const EMPTY = { users: [], shops: [], products: [], orders: [], payments: [], meta: {} };

/**
 * Petit stockage JSON persistant (écriture atomique), sans dépendance native :
 * fonctionne à l'identique en local et dans l'image Alpine.
 */
export class Store {
  constructor(file) {
    this.file = file;
    this.data = structuredClone(EMPTY);
    if (file && file !== ':memory:' && fs.existsSync(file)) {
      try {
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
        this.data = { ...structuredClone(EMPTY), ...raw };
      } catch (err) {
        console.error('[store] fichier illisible, base réinitialisée :', err.message);
      }
    }
  }

  save() {
    if (!this.file || this.file === ':memory:') return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }

  id(prefix) {
    return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
  }

  get sessionSecret() {
    if (!this.data.meta.sessionSecret) {
      this.data.meta.sessionSecret = crypto.randomBytes(32).toString('hex');
      this.save();
    }
    return this.data.meta.sessionSecret;
  }

  // ---- requêtes utilitaires -------------------------------------------------
  userByEmail(email) {
    const e = String(email || '').trim().toLowerCase();
    return this.data.users.find((u) => u.email === e) || null;
  }

  userById(id) {
    return this.data.users.find((u) => u.id === id) || null;
  }

  shopBySlug(slug) {
    const s = String(slug || '').trim().toLowerCase();
    return this.data.shops.find((x) => x.slug === s) || null;
  }

  shopById(id) {
    return this.data.shops.find((x) => x.id === id) || null;
  }

  shopsByUser(userId) {
    return this.data.shops.filter((s) => s.owner_id === userId);
  }

  productsByShop(shopId) {
    return this.data.products.filter((p) => p.shop_id === shopId);
  }

  ordersByShop(shopId) {
    return this.data.orders
      .filter((o) => o.shop_id === shopId)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  }

  orderByReference(ref) {
    const r = String(ref || '').trim().toUpperCase();
    return this.data.orders.find((o) => o.reference === r) || null;
  }

  uniqueSlug(base, ignoreShopId = null) {
    let slug = base;
    let n = 2;
    while (this.data.shops.some((s) => s.slug === slug && s.id !== ignoreShopId)) {
      slug = `${base}-${n++}`;
    }
    return slug;
  }
}
