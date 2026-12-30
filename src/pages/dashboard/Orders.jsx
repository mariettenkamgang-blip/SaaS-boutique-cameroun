import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  ReceiptText,
  RotateCcw,
  Truck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge, EmptyState, Modal, PageLoader, Spinner } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import {
  fcfa,
  formatDate,
  OPERATOR_LABEL,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  timeAgo,
} from '../../lib/format.js';

const FILTERS = [
  { key: 'all', label: 'Toutes' },
  { key: 'pending', label: 'En attente' },
  { key: 'confirmed', label: 'Confirmées' },
  { key: 'shipped', label: 'Expédiées' },
  { key: 'delivered', label: 'Livrées' },
  { key: 'cancelled', label: 'Annulées' },
];

function phoneDigits(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 9) return `237${d}`;
  return d;
}

export default function Orders() {
  const { shopId, refresh } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [busyAction, setBusyAction] = useState('');
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    if (!shopId) return;
    try {
      setError('');
      const r = await api(`/shops/${shopId}/orders`);
      setOrders(r.orders);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: orders.length };
    for (const o of orders) c[o.status] = (c[o.status] || 0) + 1;
    return c;
  }, [orders]);

  const visible = useMemo(
    () => (filter === 'all' ? orders : orders.filter((o) => o.status === filter)),
    [orders, filter]
  );

  const selected = orders.find((o) => o.id === selectedId) || null;

  async function updateOrder(order, patch, key) {
    setBusyAction(key);
    setActionError('');
    try {
      const r = await api(`/orders/${order.id}`, { method: 'PATCH', body: patch });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? r.order : o)));
      refresh();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyAction('');
    }
  }

  async function cancelOrder(order) {
    if (!window.confirm(`Annuler la commande ${order.reference} ? Le stock des articles sera remis en ligne.`)) return;
    await updateOrder(order, { status: 'cancelled' }, 'cancel');
  }

  if (loading) return <PageLoader label="Chargement de vos commandes…" />;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">Ventes</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Commandes</h1>
        <p className="mt-1 text-sm text-ink-500">Suivez chaque commande, de la réception à la livraison.</p>
      </div>

      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</p>}

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {FILTERS.map((f) => {
          const active = filter === f.key;
          const n = counts[f.key] ?? 0;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                active ? 'border-ink-950 bg-ink-950 text-cream-50' : 'border-ink-950/10 bg-white text-ink-700 hover:border-ink-950/30'
              }`}
            >
              {f.label} <span className={active ? 'text-cream-50/60' : 'text-ink-400'}>({n})</span>
            </button>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="Aucune commande pour le moment"
          description="Dès qu’une cliente valide son panier sur votre boutique, la commande apparaît ici avec ses coordonnées et son paiement."
        />
      ) : visible.length === 0 ? (
        <EmptyState icon={ReceiptText} title="Aucune commande dans ce statut" description="Essayez un autre filtre pour voir vos commandes." />
      ) : (
        <div className="space-y-3">
          {visible.map((o) => {
            const st = ORDER_STATUS[o.status] || ORDER_STATUS.pending;
            const pay = PAYMENT_STATUS[o.payment_status] || PAYMENT_STATUS.unpaid;
            const itemCount = (o.items || []).reduce((s, it) => s + it.quantity, 0);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelectedId(o.id);
                  setActionError('');
                }}
                className="card flex w-full items-center gap-3 p-4 text-left transition hover:border-clay-300 hover:shadow-card sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">{o.reference}</span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    <Badge tone={pay.tone}>{pay.label}</Badge>
                  </div>
                  <p className="mt-1 truncate text-sm text-ink-700">
                    {o.customer_name} · {o.customer_city || '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-400">
                    {itemCount} article{itemCount > 1 ? 's' : ''} · {timeAgo(o.created_at)} · {PAYMENT_METHOD[o.payment_method] || 'Mobile Money'}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-lg font-semibold">{fcfa(o.total)}</p>
                  <p className="text-xs font-semibold text-clay-600">Voir le détail →</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelectedId(null)} title={`Commande ${selected?.reference || ''}`} size="lg">
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={(ORDER_STATUS[selected.status] || ORDER_STATUS.pending).tone}>
                {(ORDER_STATUS[selected.status] || ORDER_STATUS.pending).label}
              </Badge>
              <Badge tone={(PAYMENT_STATUS[selected.payment_status] || PAYMENT_STATUS.unpaid).tone}>
                {(PAYMENT_STATUS[selected.payment_status] || PAYMENT_STATUS.unpaid).label}
              </Badge>
              <span className="text-xs text-ink-400">{formatDate(selected.created_at)}</span>
            </div>

            {actionError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{actionError}</p>
            )}

            {/* Actions principales */}
            <div className="flex flex-wrap gap-2">
              {selected.status === 'pending' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={Boolean(busyAction)}
                  onClick={() => updateOrder(selected, { status: 'confirmed' }, 'confirm')}
                >
                  {busyAction === 'confirm' ? <Spinner size={14} /> : <CheckCircle2 size={15} />} Confirmer la commande
                </button>
              )}
              {selected.status === 'confirmed' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={Boolean(busyAction)}
                  onClick={() => updateOrder(selected, { status: 'shipped' }, 'ship')}
                >
                  {busyAction === 'ship' ? <Spinner size={14} /> : <Truck size={15} />} Marquer comme expédiée
                </button>
              )}
              {selected.status === 'shipped' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={Boolean(busyAction)}
                  onClick={() => updateOrder(selected, { status: 'delivered' }, 'deliver')}
                >
                  {busyAction === 'deliver' ? <Spinner size={14} /> : <PackageCheck size={15} />} Marquer comme livrée
                </button>
              )}
              {selected.status === 'cancelled' && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={Boolean(busyAction)}
                  onClick={() => updateOrder(selected, { status: 'pending' }, 'reopen')}
                >
                  {busyAction === 'reopen' ? <Spinner size={14} /> : <RotateCcw size={15} />} Rouvrir la commande
                </button>
              )}
              {selected.status !== 'cancelled' && selected.status !== 'delivered' && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm text-rose-600 hover:border-rose-300"
                  disabled={Boolean(busyAction)}
                  onClick={() => cancelOrder(selected)}
                >
                  {busyAction === 'cancel' ? <Spinner size={14} /> : <Ban size={15} />} Annuler
                </button>
              )}
            </div>

            {/* Paiement */}
            <section className="rounded-2xl border border-ink-950/10 bg-white p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">Paiement</h3>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div>
                  <dt className="text-xs text-ink-400">Moyen</dt>
                  <dd className="font-medium">{PAYMENT_METHOD[selected.payment_method] || 'Mobile Money'}</dd>
                </div>
                {selected.payment_method === 'mobile_money' && (
                  <div>
                    <dt className="text-xs text-ink-400">Opérateur</dt>
                    <dd className="font-medium">{OPERATOR_LABEL[selected.payment_operator] || '—'}</dd>
                  </div>
                )}
                {selected.payment_mode && (
                  <div>
                    <dt className="text-xs text-ink-400">Canal</dt>
                    <dd className="font-medium">
                      {selected.payment_mode === 'live' ? 'Temps réel (Campay)' : 'Démonstration (simulé)'}
                    </dd>
                  </div>
                )}
                {selected.payment_reference && (
                  <div>
                    <dt className="text-xs text-ink-400">Référence</dt>
                    <dd className="break-all font-medium">{selected.payment_reference}</dd>
                  </div>
                )}
              </dl>
              <div className="mt-3 flex flex-wrap gap-2">
                {selected.payment_status !== 'paid' && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={Boolean(busyAction)}
                    onClick={() => updateOrder(selected, { payment_status: 'paid' }, 'paid')}
                  >
                    {busyAction === 'paid' ? <Spinner size={14} /> : <CheckCircle2 size={15} />} Marquer comme payée
                  </button>
                )}
                {selected.payment_status === 'paid' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={Boolean(busyAction)}
                    onClick={() => updateOrder(selected, { payment_status: 'unpaid' }, 'unpaid')}
                  >
                    {busyAction === 'unpaid' ? <Spinner size={14} /> : null} Marquer comme non payée
                  </button>
                )}
              </div>
            </section>

            {/* Articles */}
            <section className="rounded-2xl border border-ink-950/10 bg-white p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">Articles</h3>
              <ul className="mt-2 divide-y divide-ink-950/5">
                {(selected.items || []).map((it, i) => (
                  <li key={`${it.name}-${i}`} className="flex items-center gap-3 py-2.5">
                    <span className="h-14 w-11 shrink-0 overflow-hidden rounded-lg border border-ink-950/10 bg-cream-100">
                      {it.image_url ? <img src={it.image_url} alt="" className="h-full w-full object-cover" /> : null}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{it.name}</p>
                      <p className="text-xs text-ink-500">
                        {it.quantity} × {fcfa(it.price)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold">{fcfa(it.price * it.quantity)}</p>
                  </li>
                ))}
              </ul>
              <dl className="mt-2 space-y-1 border-t border-ink-950/10 pt-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-500">Sous-total</dt>
                  <dd>{fcfa(selected.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-500">Livraison</dt>
                  <dd>{selected.delivery_fee > 0 ? fcfa(selected.delivery_fee) : 'Offerte'}</dd>
                </div>
                <div className="flex justify-between pt-1 font-display text-lg font-semibold">
                  <dt>Total</dt>
                  <dd>{fcfa(selected.total)}</dd>
                </div>
              </dl>
            </section>

            {/* Cliente */}
            <section className="rounded-2xl border border-ink-950/10 bg-white p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">Cliente & livraison</h3>
              <p className="mt-2.5 text-sm font-semibold">{selected.customer_name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-700">
                <MapPin size={14} className="shrink-0 text-ink-400" />
                {[selected.customer_address, selected.customer_city].filter(Boolean).join(', ') || '—'}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-700">
                <Phone size={14} className="shrink-0 text-ink-400" /> {selected.customer_phone}
              </p>
              {selected.note && (
                <p className="mt-3 rounded-xl bg-cream-100 px-3 py-2.5 text-sm text-ink-700">
                  <span className="font-semibold">Note de la cliente : </span>
                  {selected.note}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`tel:+${phoneDigits(selected.customer_phone)}`} className="btn btn-outline btn-sm">
                  <Phone size={14} /> Appeler
                </a>
                <a
                  href={`https://wa.me/${phoneDigits(selected.customer_phone)}?text=${encodeURIComponent(
                    `Bonjour ${selected.customer_name}, à propos de votre commande ${selected.reference} : `
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm text-moss-700"
                >
                  <MessageCircle size={14} /> WhatsApp
                </a>
              </div>
            </section>
          </div>
        )}
      </Modal>
    </div>
  );
}
