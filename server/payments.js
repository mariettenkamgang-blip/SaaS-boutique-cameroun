/**
 * Paiements Mobile Money (Cameroun).
 *
 * Fournisseur réel : Campay (agrégateur MTN Mobile Money + Orange Money).
 *   Variables d'environnement : CAMPAY_USERNAME, CAMPAY_PASSWORD, CAMPAY_ENV (demo|prod)
 *
 * Sans ces variables, un mode « démonstration » clairement signalé est utilisé :
 * aucune transaction réelle n'est initiée ni encaissée.
 */

const CAMPAY_DEMO = 'https://demo.campay.net/api';
const CAMPAY_PROD = 'https://www.campay.net/api';

export const OPERATORS = [
  { id: 'mtn', label: 'MTN Mobile Money' },
  { id: 'orange', label: 'Orange Money' },
];

export function paymentConfig() {
  const username = (process.env.CAMPAY_USERNAME || '').trim();
  const password = (process.env.CAMPAY_PASSWORD || '').trim();
  const live = Boolean(username && password);
  const env = String(process.env.CAMPAY_ENV || 'demo').toLowerCase() === 'prod' ? 'prod' : 'demo';
  return {
    provider: live ? 'campay' : 'demo',
    live,
    env,
    currency: 'XAF',
    operators: OPERATORS,
    requiredEnv: ['CAMPAY_USERNAME', 'CAMPAY_PASSWORD'],
    optionalEnv: ['CAMPAY_ENV'],
  };
}

/** Normalise un numéro camerounais vers 2376XXXXXXXX. */
export function normalizePhone(input) {
  const digits = String(input || '').replace(/\D/g, '');
  if (/^2376\d{8}$/.test(digits)) return digits;
  if (/^6\d{8}$/.test(digits)) return `237${digits}`;
  return null;
}

export function phoneHint(input) {
  return normalizePhone(input) ? null : 'Numéro invalide. Utilisez un numéro camerounais, ex. 6 XX XX XX XX.';
}

function campayBase() {
  return String(process.env.CAMPAY_ENV || 'demo').toLowerCase() === 'prod' ? CAMPAY_PROD : CAMPAY_DEMO;
}

let tokenCache = { token: null, expires: 0 };

async function campayToken() {
  if (tokenCache.token && Date.now() < tokenCache.expires) return tokenCache.token;
  const username = (process.env.CAMPAY_USERNAME || '').trim();
  const password = (process.env.CAMPAY_PASSWORD || '').trim();
  let res;
  try {
    res = await fetch(`${campayBase()}/token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Impossible de joindre Campay pour le moment. Réessayez dans un instant.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    throw new Error('Authentification Campay refusée. Vérifiez CAMPAY_USERNAME et CAMPAY_PASSWORD.');
  }
  tokenCache = { token: data.token, expires: Date.now() + 45 * 60 * 1000 };
  return data.token;
}

async function campayCollect({ amount, phone, description, externalReference }) {
  let token;
  try {
    token = await campayToken();
  } catch (err) {
    throw err;
  }
  let res;
  try {
    res = await fetch(`${campayBase()}/collect/`, {
      method: 'POST',
      headers: { Authorization: `Token ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: String(amount),
        currency: 'XAF',
        from: phone,
        description,
        external_reference: externalReference,
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error("Impossible de joindre Campay pour le moment. Réessayez dans un instant.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.reference) {
    const detail = data.detail || data.message || data.error || `HTTP ${res.status}`;
    throw new Error(`Campay a refusé la demande de paiement : ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
  }
  return data;
}

const STATUS_MAP = {
  SUCCESSFUL: 'paid',
  FAILED: 'failed',
  PENDING: 'pending',
  INITIATED: 'pending',
  EXPIRED: 'failed',
  CANCELLED: 'failed',
};

async function campayStatus(reference) {
  const token = await campayToken();
  let res;
  try {
    res = await fetch(`${campayBase()}/transaction/${encodeURIComponent(reference)}/`, {
      headers: { Authorization: `Token ${token}` },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Impossible de joindre Campay pour le moment. Réessayez dans un instant.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Statut Campay indisponible (HTTP ${res.status}).`);
  }
  return STATUS_MAP[String(data.status || '').toUpperCase()] || 'pending';
}

/**
 * Initie un paiement pour une commande.
 * Retourne un descriptif de paiement (statut initial, mode, référence).
 */
export async function initiatePayment(store, order, shop, { operator, phone }) {
  const config = paymentConfig();
  const cleanPhone = normalizePhone(phone);
  if (!cleanPhone) throw Object.assign(new Error('Numéro de téléphone invalide.'), { status: 400 });
  const op = OPERATORS.find((o) => o.id === operator) || OPERATORS[0];
  const now = new Date().toISOString();

  const payment = {
    id: store.id('pay'),
    order_id: order.id,
    shop_id: shop.id,
    amount: order.total,
    currency: 'XAF',
    operator: op.id,
    operator_label: op.label,
    phone: cleanPhone,
    provider: config.live ? 'campay' : 'demo',
    mode: config.live ? 'live' : 'demo',
    status: 'pending',
    reference: null,
    payment_url: null,
    ussd: null,
    message: null,
    created_at: now,
    updated_at: now,
  };

  if (config.live) {
    const data = await campayCollect({
      amount: order.total,
      phone: cleanPhone,
      description: `${shop.name} — commande ${order.reference}`,
      externalReference: order.reference,
    });
    payment.reference = data.reference;
    payment.payment_url = data.payment_url || null;
    payment.ussd = data.ussd_code || null;
    payment.status = STATUS_MAP[String(data.status || '').toUpperCase()] || 'pending';
    payment.message = 'Demande envoyée. Confirmez le paiement sur votre téléphone.';
  } else {
    payment.reference = `DEMO-${order.reference}`;
    payment.message = 'Mode démonstration : aucun montant réel n’est débité.';
  }

  store.data.payments.push(payment);
  order.payment_method = 'mobile_money';
  order.payment_operator = op.id;
  order.payment_phone = cleanPhone;
  order.payment_provider = payment.provider;
  order.payment_mode = payment.mode;
  order.payment_reference = payment.reference;
  order.payment_status = payment.status === 'paid' ? 'paid' : 'pending';
  order.updated_at = now;

  if (payment.status === 'paid') applyPaid(store, order, payment);
  if (payment.status === 'failed') {
    order.payment_status = 'failed';
  }
  store.save();
  return payment;
}

/** Marque un paiement comme payé et confirme la commande si nécessaire. */
export function applyPaid(store, order, payment) {
  const now = new Date().toISOString();
  payment.status = 'paid';
  payment.updated_at = now;
  order.payment_status = 'paid';
  if (order.status === 'pending') order.status = 'confirmed';
  order.updated_at = now;
}

export function latestPaymentForOrder(store, orderId) {
  const list = store.data.payments.filter((p) => p.order_id === orderId);
  return list.length ? list[list.length - 1] : null;
}

/**
 * Interroge le fournisseur pour actualiser l'état d'un paiement (mode réel).
 * En mode démonstration, l'état est inchangé (validation manuelle du client).
 */
export async function refreshPayment(store, order, payment) {
  if (!payment) return null;
  if (payment.mode !== 'live') return payment;
  const status = await campayStatus(payment.reference);
  const now = new Date().toISOString();
  if (status === payment.status) return payment;
  payment.status = status;
  payment.updated_at = now;
  if (status === 'paid') {
    applyPaid(store, order, payment);
  } else if (status === 'failed') {
    order.payment_status = 'failed';
    order.updated_at = now;
  }
  store.save();
  return payment;
}

export function expireStaleDemoPayments(store) {
  // Rien à expirer en mode démonstration : la validation est explicite.
  return 0;
}
