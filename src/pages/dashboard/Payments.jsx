import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, Smartphone, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge, PageLoader } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { fcfa, formatDate, OPERATOR_LABEL, PAYMENT_STATUS } from '../../lib/format.js';

export default function Payments() {
  const { shopId, config: ctxConfig } = useAuth();
  const [config, setConfig] = useState(ctxConfig);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [c, o] = await Promise.all([
        api('/config').catch(() => null),
        shopId ? api(`/shops/${shopId}/orders`).catch(() => ({ orders: [] })) : Promise.resolve({ orders: [] }),
      ]);
      if (c) setConfig(c);
      setOrders(o.orders || []);
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    load();
  }, [load]);

  const mmOrders = useMemo(
    () => orders.filter((o) => o.payment_method === 'mobile_money').slice(0, 10),
    [orders]
  );

  if (loading) return <PageLoader label="Chargement des paiements…" />;

  const live = Boolean(config?.payment?.live);
  const env = config?.payment?.env || 'demo';

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">Encaissement</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Paiements Mobile Money</h1>
        <p className="mt-1 text-sm text-ink-500">Acceptez MTN Mobile Money et Orange Money sur votre boutique.</p>
      </div>

      <div
        className={`rounded-2xl border p-5 ${
          live ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
              live ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
            }`}
          >
            {live ? <CheckCircle2 size={18} /> : <Info size={18} />}
          </span>
          <div>
            <p className={`font-semibold ${live ? 'text-emerald-900' : 'text-amber-900'}`}>
              {live
                ? `Paiements réels activés (environnement ${env === 'prod' ? 'production' : 'démo Campay'}).`
                : 'Mode démonstration actif — aucun montant réel n’est débité.'}
            </p>
            <p className={`mt-1 text-sm ${live ? 'text-emerald-800' : 'text-amber-800'}`}>
              {live
                ? 'Vos clientes reçoivent une demande de paiement sur leur téléphone et la commande se met à jour automatiquement dès validation.'
                : 'Pour accepter de vrais paiements MTN Mobile Money et Orange Money, ajoutez vos identifiants Campay dans Settings → Environment variables, puis redéployez.'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
            <Smartphone size={19} className="text-clay-600" /> Comment vos clientes paient
          </h2>
          <ol className="mt-4 space-y-3 text-sm">
            {[
              'Elles choisissent un article, remplissent leur panier puis indiquent leur nom, téléphone et lieu de livraison.',
              'Elles sélectionnent Mobile Money, puis MTN Mobile Money ou Orange Money.',
              'Une demande de paiement arrive sur leur téléphone : elles valident avec leur code secret.',
              'Vous recevez la commande dans votre tableau de bord, déjà marquée comme payée.',
            ].map((t, i) => (
              <li key={i} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink-950 text-xs font-bold text-cream-50">{i + 1}</span>
                <span className="text-ink-700">{t}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
            <Wallet size={19} className="text-clay-600" /> Activer les paiements réels
          </h2>
          <p className="mt-3 text-sm text-ink-700">
            Loryflow Fashion utilise <strong>Campay</strong>, agrégateur camerounais qui regroupe MTN Mobile Money et Orange Money sous un même
            compte marchand.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-ink-700">
            {[
              { code: 'CAMPAY_USERNAME', text: 'Identifiant de votre compte Campay' },
              { code: 'CAMPAY_PASSWORD', text: 'Mot de passe de votre compte Campay' },
              { code: 'CAMPAY_ENV', text: 'Optionnel : demo (par défaut) ou prod' },
            ].map((v) => (
              <li key={v.code} className="flex items-start gap-2.5">
                <code className="shrink-0 rounded-md bg-cream-100 px-1.5 py-0.5 text-xs font-semibold">{v.code}</code>
                <span className="text-ink-500">{v.text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-xl bg-cream-100 px-3 py-2.5 text-xs leading-relaxed text-ink-600">
            Renseignez ces variables dans <strong>Settings → Environment variables</strong>, puis redéployez l’application. La boutique et
            les commandes existantes sont conservées.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge tone="stone">MTN Mobile Money</Badge>
            <Badge tone="stone">Orange Money</Badge>
            <Badge tone={live ? 'moss' : 'amber'}>{live ? 'Temps réel' : 'Démonstration'}</Badge>
          </div>
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-ink-950/10 px-5 py-4">
          <h2 className="font-display text-xl font-semibold">Derniers paiements Mobile Money</h2>
          <p className="mt-0.5 text-xs text-ink-400">Les 10 dernières commandes réglées ou en cours de règlement par Mobile Money.</p>
        </div>
        {mmOrders.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-500">Aucun paiement Mobile Money pour le moment.</p>
        ) : (
          <ul className="divide-y divide-ink-950/5">
            {mmOrders.map((o) => {
              const pay = PAYMENT_STATUS[o.payment_status] || PAYMENT_STATUS.unpaid;
              return (
                <li key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{o.reference}</span>
                      <Badge tone={pay.tone}>{pay.label}</Badge>
                      {o.payment_mode && (
                        <Badge tone={o.payment_mode === 'live' ? 'moss' : 'amber'}>
                          {o.payment_mode === 'live' ? 'Temps réel' : 'Démo'}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-500">
                      {o.customer_name} · {OPERATOR_LABEL[o.payment_operator] || '—'} · {formatDate(o.created_at)}
                    </p>
                  </div>
                  <p className="text-sm font-semibold">{fcfa(o.total)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
