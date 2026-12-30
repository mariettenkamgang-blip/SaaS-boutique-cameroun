export function fcfa(value) {
  const n = Math.round(Number(value) || 0);
  const sign = n < 0 ? '−' : '';
  const digits = Math.abs(n)
    .toLocaleString('fr-FR')
    .replace(/[\u202f\u00a0]/g, ' ');
  return `${sign}${digits} FCFA`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function timeAgo(iso) {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return '';
  const diff = Date.now() - d;
  const min = Math.round(diff / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  if (j < 7) return `il y a ${j} j`;
  return formatDate(iso);
}

export const ORDER_STATUS = {
  pending: { label: 'En attente', tone: 'amber' },
  confirmed: { label: 'Confirmée', tone: 'sky' },
  shipped: { label: 'Expédiée', tone: 'violet' },
  delivered: { label: 'Livrée', tone: 'emerald' },
  cancelled: { label: 'Annulée', tone: 'rose' },
};

export const PAYMENT_STATUS = {
  unpaid: { label: 'Non payé', tone: 'stone' },
  pending: { label: 'Paiement en cours', tone: 'amber' },
  paid: { label: 'Payé', tone: 'emerald' },
  failed: { label: 'Paiement échoué', tone: 'rose' },
};

export const PAYMENT_METHOD = {
  mobile_money: 'Mobile Money',
  cod: 'Paiement à la livraison',
};

export const OPERATOR_LABEL = {
  mtn: 'MTN Mobile Money',
  orange: 'Orange Money',
};

export const ORDER_STEPS = [
  { key: 'pending', label: 'Commande reçue' },
  { key: 'confirmed', label: 'Confirmée' },
  { key: 'shipped', label: 'Expédiée' },
  { key: 'delivered', label: 'Livrée' },
];

export function stepIndex(status) {
  const idx = ORDER_STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
}

export const CITIES = [
  'Yaoundé',
  'Douala',
  'Bafoussam',
  'Bamenda',
  'Garoua',
  'Maroua',
  'Ngaoundéré',
  'Bertoua',
  'Kribi',
  'Limbe',
  'Buea',
  'Ebolowa',
  'Kumba',
  'Édéa',
  'Foumban',
  'Dschang',
];

export const THEME_PRESETS = [
  { color: '#C1440E', name: 'Terracotta' },
  { color: '#0F5132', name: 'Émeraude' },
  { color: '#1B2A52', name: 'Indigo' },
  { color: '#9C3D5A', name: 'Prune' },
  { color: '#B8860B', name: 'Ocre' },
  { color: '#0F5E63', name: 'Sarcelle' },
];
