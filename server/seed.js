import { hashPassword } from './auth.js';

const DAY = 24 * 3600 * 1000;

function iso(offsetMs) {
  return new Date(Date.now() - offsetMs).toISOString();
}

/** Crée la boutique de démonstration « Maison Lory » avec ses produits et commandes. */
export function seedDemo(store) {
  if (store.data.meta.seeded || store.data.users.length > 0) return null;

  const now = iso(0);
  const user = {
    id: store.id('usr'),
    name: 'Awa Ngo Bell',
    email: 'demo@loryflow.cm',
    password_hash: hashPassword('demo1234'),
    created_at: iso(12 * DAY),
  };
  const shop = {
    id: store.id('shp'),
    owner_id: user.id,
    name: 'Maison Lory',
    slug: 'loryflow-demo',
    description:
      'Prêt-à-porter et créations camerounaises : wax, pagne, cuir et accessoires faits main, à Yaoundé et partout au Cameroun.',
    city: 'Yaoundé',
    phone: '6 90 12 34 56',
    whatsapp: '6 90 12 34 56',
    theme_color: '#C1440E',
    delivery_fee: 1500,
    announcement: 'Livraison offerte à Yaoundé dès 50 000 FCFA d’achat',
    logo_url: '',
    cover_url: '',
    active: true,
    created_at: iso(12 * DAY),
  };

  const productSeeds = [
    {
      name: 'Robe wax « Bafoussam »',
      price: 18500,
      category: 'Robes',
      image_url: '/images/p1.svg',
      stock: 12,
      description: 'Robe coupe portefeuille en wax vif, doublure coton, tailles S à XL. Confectionnée à Bafoussam.',
    },
    {
      name: 'Chemise en pagne « Kribi »',
      price: 12000,
      category: 'Chemises',
      image_url: '/images/p2.svg',
      stock: 20,
      description: 'Chemise manches courtes en pagne vert émeraude, coupe ajustée, boutons bois.',
    },
    {
      name: 'Sac à main cuir « Douala »',
      price: 25000,
      category: 'Sacs',
      image_url: '/images/p3.svg',
      stock: 6,
      description: 'Sac en cuir travaillé à la main, bandoulière réglable, doublure imprimée, format A4.',
    },
    {
      name: 'Ensemble jupe & top « Yaoundé »',
      price: 22500,
      category: 'Ensembles',
      image_url: '/images/p4.svg',
      stock: 9,
      description: 'Ensemble coordonné en coton imprimé : top noué et jupe portefeuille midi.',
    },
    {
      name: 'Sandales artisanales « Garoua »',
      price: 9500,
      category: 'Chaussures',
      image_url: '/images/p5.svg',
      stock: 15,
      description: 'Sandales en cuir tressé, semelle rembourrée, du 36 au 43.',
    },
    {
      name: 'Boucles d’oreilles perles « Bamenda »',
      price: 6500,
      category: 'Accessoires',
      image_url: '/images/p6.svg',
      stock: 30,
      description: 'Créoles en perles tressées à la main, légères et colorées.',
    },
    {
      name: 'Veste brodée « Foumban »',
      price: 32000,
      category: 'Vestes',
      image_url: '/images/p7.svg',
      stock: 5,
      description: 'Veste droite brodée à la main, coton épais, pièce numérotée.',
    },
    {
      name: 'Foulard soie « Limbe »',
      price: 7500,
      category: 'Accessoires',
      image_url: '/images/p8.svg',
      stock: null,
      description: 'Foulard imprimé inspiré des côtes de Limbe, 100 % soie, 90 × 90 cm.',
    },
  ];

  const products = productSeeds.map((p, i) => ({
    id: store.id('prd'),
    shop_id: shop.id,
    ...p,
    active: true,
    created_at: iso((10 - i) * DAY),
  }));

  const item = (p, quantity) => ({
    product_id: p.id,
    name: p.name,
    price: p.price,
    quantity,
    image_url: p.image_url,
  });

  const orders = [];
  const payments = [];

  // Commande 1 : payée Mobile Money (MTN), expédiée
  const o1Items = [item(products[0], 1), item(products[5], 1)];
  const o1Subtotal = o1Items.reduce((s, it) => s + it.price * it.quantity, 0);
  const o1 = {
    id: store.id('ord'),
    shop_id: shop.id,
    reference: 'LF-K7M2QD',
    customer_name: 'Sandrine Mballa',
    customer_phone: '237699887766',
    customer_city: 'Yaoundé',
    customer_address: 'Quartier Bastos, immeuble Le Diapason',
    note: 'Livraison avant 18h si possible.',
    items: o1Items,
    subtotal: o1Subtotal,
    delivery_fee: 1500,
    total: o1Subtotal + 1500,
    currency: 'FCFA',
    status: 'shipped',
    payment_method: 'mobile_money',
    payment_status: 'paid',
    payment_operator: 'mtn',
    payment_provider: 'demo',
    payment_mode: 'demo',
    payment_reference: 'DEMO-LF-K7M2QD',
    payment_phone: '237699887766',
    created_at: iso(2 * DAY),
    updated_at: iso(1 * DAY),
  };
  orders.push(o1);
  payments.push({
    id: store.id('pay'),
    order_id: o1.id,
    shop_id: shop.id,
    amount: o1.total,
    currency: 'XAF',
    operator: 'mtn',
    operator_label: 'MTN Mobile Money',
    phone: '237699887766',
    provider: 'demo',
    mode: 'demo',
    status: 'paid',
    reference: 'DEMO-LF-K7M2QD',
    payment_url: null,
    ussd: null,
    message: 'Mode démonstration : aucun montant réel n’est débité.',
    created_at: iso(2 * DAY),
    updated_at: iso(2 * DAY),
  });

  // Commande 2 : paiement à la livraison, en attente
  const o2Items = [item(products[1], 2)];
  const o2Subtotal = o2Items.reduce((s, it) => s + it.price * it.quantity, 0);
  orders.push({
    id: store.id('ord'),
    shop_id: shop.id,
    reference: 'LF-T4R8WN',
    customer_name: 'Ibrahim Talla',
    customer_phone: '237677554433',
    customer_city: 'Douala',
    customer_address: 'Bonapriso, rue Toyota',
    note: '',
    items: o2Items,
    subtotal: o2Subtotal,
    delivery_fee: 1500,
    total: o2Subtotal + 1500,
    currency: 'FCFA',
    status: 'pending',
    payment_method: 'cod',
    payment_status: 'unpaid',
    payment_operator: null,
    payment_provider: null,
    payment_mode: null,
    payment_reference: null,
    payment_phone: null,
    created_at: iso(5 * 3600 * 1000),
    updated_at: iso(5 * 3600 * 1000),
  });

  // Commande 3 : payée Orange Money, livrée
  const o3Items = [item(products[2], 1), item(products[7], 1)];
  const o3Subtotal = o3Items.reduce((s, it) => s + it.price * it.quantity, 0);
  const o3 = {
    id: store.id('ord'),
    shop_id: shop.id,
    reference: 'LF-B9X3HG',
    customer_name: 'Clarisse Fotso',
    customer_phone: '237655443322',
    customer_city: 'Bafoussam',
    customer_address: 'Quartier Kamkop',
    note: '',
    items: o3Items,
    subtotal: o3Subtotal,
    delivery_fee: 1500,
    total: o3Subtotal + 1500,
    currency: 'FCFA',
    status: 'delivered',
    payment_method: 'mobile_money',
    payment_status: 'paid',
    payment_operator: 'orange',
    payment_provider: 'demo',
    payment_mode: 'demo',
    payment_reference: 'DEMO-LF-B9X3HG',
    payment_phone: '237655443322',
    created_at: iso(5 * DAY),
    updated_at: iso(4 * DAY),
  };
  orders.push(o3);
  payments.push({
    id: store.id('pay'),
    order_id: o3.id,
    shop_id: shop.id,
    amount: o3.total,
    currency: 'XAF',
    operator: 'orange',
    operator_label: 'Orange Money',
    phone: '237655443322',
    provider: 'demo',
    mode: 'demo',
    status: 'paid',
    reference: 'DEMO-LF-B9X3HG',
    payment_url: null,
    ussd: null,
    message: 'Mode démonstration : aucun montant réel n’est débité.',
    created_at: iso(5 * DAY),
    updated_at: iso(5 * DAY),
  });

  store.data.users.push(user);
  store.data.shops.push(shop);
  store.data.products.push(...products);
  store.data.orders.push(...orders);
  store.data.payments.push(...payments);
  store.data.meta.seeded = true;
  store.data.meta.seeded_at = now;
  store.save();
  return { user, shop };
}
