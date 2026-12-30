import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Package,
  ReceiptText,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge, EmptyState, PageLoader } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { fcfa, ORDER_STATUS, PAYMENT_STATUS, timeAgo } from '../../lib/format.js';

export default function Overview() {
  const { user, shop, shopId, config } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!shopId) return;
    try {
      setError('');
      const r = await api(`/shops/${shopId}/stats`);
      setStats(r.stats);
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

  const shopUrl = shop ? `${window.location.origin}/boutique/${shop.slug}` : '';

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shopUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (loading || !shop) return <PageLoader label="Chargement de votre activité…" />;
  if (error) {
    return (
      <div className="card p-6 text-sm text-rose-700">
        {error}{' '}
        <button type="button" className="font-semibold underline" onClick={load}>
          Réessayer
        </button>
      </div>
    );
  }

  const s = stats || {
    revenue: 0,
    orders_count: 0,
    paid_count: 0,
    pending_count: 0,
    to_ship_count: 0,
    products_count: 0,
    average_order: 0,
    top_products: [],
    recent_orders: [],
  };
  const maxQty = Math.max(1, ...s.top_products.map((p) => p.quantity));
  const firstName = (user?.name || '').split(' ')[0] || '';
  const isLive = Boolean(config?.payment?.live);

  const cards = [
    { label: 'Chiffre d’affaires encaissé', value: fcfa(s.revenue), icon: Wallet, tint: 'bg-moss-50 text-moss-700', hint: `${s.paid_count} commande${s.paid_count > 1 ? 's' : ''} payée${s.paid_count > 1 ? 's' : ''}` },
    { label: 'Commandes', value: String(s.orders_count), icon: ReceiptText, tint: 'bg-clay-50 text-clay-600', hint: `${s.pending_count} en attente de confirmation` },
    { label: 'À expédier', value: String(s.to_ship_count), icon: Package, tint: 'bg-sky-50 text-sky-700', hint: 'Commandes confirmées' },
    { label: 'Panier moyen', value: fcfa(s.average_order), icon: ArrowUpRight, tint: 'bg-gold-100/70 text-gold-700', hint: 'Sur les commandes payées' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">Tableau de bord</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Bonjour, {firstName} 👋</h1>
          <p className="mt-1 text-sm text-ink-500">Voici l’activité de « {shop.name} ».</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/boutique/${shop.slug}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
            <ExternalLink size={15} /> Voir ma boutique
          </a>
          <button type="button" className="btn btn-primary btn-sm" onClick={copyLink}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Lien copié !' : 'Copier le lien'}
          </button>
        </div>
      </div>

      {!isLive && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5">
            <Smartphone size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <span>
              <strong>Paiements en mode démonstration.</strong> Aucun montant réel n’est débité. Ajoutez vos identifiants Campay pour
              accepter MTN Mobile Money et Orange Money en vrai.
            </span>
          </p>
          <Link to="/tableau-de-bord/paiements" className="btn btn-outline btn-sm shrink-0 bg-white">
            Configurer
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-medium leading-tight text-ink-500">{c.label}</span>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${c.tint}`}>
                <c.icon size={16} />
              </span>
            </div>
            <p className="mt-2 font-display text-xl font-semibold leading-tight sm:text-2xl">{c.value}</p>
            <p className="mt-1 text-[11px] text-ink-400">{c.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold">Meilleures ventes</h2>
            <span className="text-xs text-ink-400">Par quantité commandée</span>
          </div>
          {s.top_products.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Package}
                title="Pas encore de ventes"
                description="Ajoutez vos produits et partagez votre lien pour recevoir vos premières commandes."
                action={
                  <Link to="/tableau-de-bord/produits" className="btn btn-primary btn-sm">
                    Ajouter un produit
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="mt-4 space-y-4">
              {s.top_products.map((p, i) => (
                <li key={`${p.name}-${i}`} className="flex items-center gap-3">
                  <span className="h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-ink-950/10 bg-cream-100">
                    {p.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-semibold">{p.name}</p>
                      <p className="shrink-0 text-sm font-semibold">{fcfa(p.revenue)}</p>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cream-100">
                        <div className="h-full rounded-full bg-clay-500" style={{ width: `${Math.max(8, (p.quantity / maxQty) * 100)}%` }} />
                      </div>
                      <span className="shrink-0 text-[11px] text-ink-400">{p.quantity} vendu{p.quantity > 1 ? 's' : ''}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold">Dernières commandes</h2>
            <Link to="/tableau-de-bord/commandes" className="inline-flex items-center gap-1 text-xs font-semibold text-clay-600 hover:underline">
              Tout voir <ArrowRight size={13} />
            </Link>
          </div>
          {s.recent_orders.length === 0 ? (
            <div className="mt-4">
              <EmptyState icon={Clock} title="Aucune commande pour l’instant" description="Vos commandes apparaîtront ici dès qu’une cliente validera son panier." />
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-ink-950/5">
              {s.recent_orders.map((o) => {
                const st = ORDER_STATUS[o.status] || ORDER_STATUS.pending;
                const pay = PAYMENT_STATUS[o.payment_status] || PAYMENT_STATUS.unpaid;
                return (
                  <li key={o.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">{o.reference}</p>
                        <Badge tone={st.tone}>{st.label}</Badge>
                        <Badge tone={pay.tone}>{pay.label}</Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink-500">
                        {o.customer_name} · {o.customer_city || '—'} · {timeAgo(o.created_at)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold">{fcfa(o.total)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="font-display text-lg font-semibold">Votre lien de boutique à partager</h2>
          <p className="mt-1 text-sm text-ink-500">Envoyez-le sur WhatsApp, Instagram ou TikTok pour recevoir des commandes.</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-ink-950/10 bg-cream-50 p-1.5 pl-3">
          <span className="max-w-[16rem] truncate text-xs font-medium text-ink-700">{shopUrl.replace(/^https?:\/\//, '')}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={copyLink}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copié' : 'Copier'}
          </button>
        </div>
      </div>
    </div>
  );
}
