import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { Badge, Logo, PageLoader, Spinner } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import {
  fcfa,
  formatDate,
  OPERATOR_LABEL,
  ORDER_STATUS,
  ORDER_STEPS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  stepIndex,
} from '../lib/format.js';

function phoneDigits(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 9) return `237${d}`;
  return d;
}

export default function OrderStatus() {
  const { reference } = useParams();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState(location.state?.paymentError || '');
  const [warning, setWarning] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState(false);
  const [retryOpen, setRetryOpen] = useState(false);
  const [retryOperator, setRetryOperator] = useState('mtn');
  const [retryPhone, setRetryPhone] = useState('');
  const pollRef = useRef(0);

  const order = data?.order || null;
  const payment = data?.payment || null;

  const load = useCallback(async () => {
    try {
      const r = await api(`/public/orders/${encodeURIComponent(reference)}`);
      setData(r);
      setLoadError('');
      if (r.payment?.status === 'failed' || r.order?.payment_status === 'failed') {
        setRetryOpen(false);
      }
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [reference]);

  useEffect(() => {
    setLoading(true);
    setData(null);
    setLoadError('');
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  // Sondage du statut pour les paiements Mobile Money en temps réel.
  const shouldPoll = Boolean(
    order &&
      payment &&
      payment.mode === 'live' &&
      payment.status === 'pending' &&
      order.payment_method === 'mobile_money' &&
      order.payment_status !== 'paid' &&
      order.status !== 'cancelled'
  );

  useEffect(() => {
    if (!shouldPoll) return undefined;
    pollRef.current = 0;
    const id = setInterval(async () => {
      pollRef.current += 1;
      if (pollRef.current > 60) {
        clearInterval(id);
        setWarning('La vérification automatique s’est arrêtée. Actualisez la page ou contactez la boutique.');
        return;
      }
      try {
        const r = await api(`/public/orders/${encodeURIComponent(reference)}/payment`);
        setData((prev) => (prev ? { ...prev, order: r.order, payment: r.payment } : prev));
        setWarning(r.warning || '');
      } catch (err) {
        setWarning(err.message || 'Statut temporairement indisponible.');
      }
    }, 5000);
    return () => clearInterval(id);
  }, [shouldPoll, reference]);

  useEffect(() => () => clearInterval(pollRef.current), []);

  const steps = useMemo(() => {
    if (!order) return [];
    if (order.status === 'cancelled') return [];
    const current = stepIndex(order.status);
    return ORDER_STEPS.map((s, i) => ({ ...s, done: i <= current, current: i === current }));
  }, [order]);

  async function copyRef() {
    try {
      await navigator.clipboard.writeText(order.reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function demoConfirm() {
    setBusy('demo');
    setActionError('');
    try {
      const r = await api(`/public/orders/${encodeURIComponent(reference)}/demo-confirm`, { method: 'POST' });
      setData((prev) => ({ ...prev, order: r.order, payment: r.payment }));
      setNotice('');
      setWarning('');
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function retryPay(e) {
    e.preventDefault();
    setActionError('');
    const digits = retryPhone.replace(/\D/g, '');
    if (!(/^6\d{8}$/.test(digits) || /^2376\d{8}$/.test(digits))) {
      setActionError('Numéro invalide. Utilisez un numéro camerounais, ex. : 6 90 12 34 56.');
      return;
    }
    setBusy('retry');
    try {
      const r = await api(`/public/orders/${encodeURIComponent(reference)}/pay`, {
        method: 'POST',
        body: { operator: retryOperator, phone: retryPhone },
      });
      setData((prev) => (prev ? { ...prev, order: r.order, payment: r.payment } : prev));
      if (r.payment_error) {
        setActionError(r.payment_error);
      } else {
        setNotice('');
        setRetryOpen(false);
      }
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy('');
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream-50">
        <PageLoader label="Chargement de votre commande…" />
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream-50 px-4">
        <div className="card max-w-md p-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-cream-100 text-ink-500">
            <Package size={22} />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold">Commande introuvable</h1>
          <p className="mt-2 text-sm text-ink-500">{loadError || 'Vérifiez la référence de votre commande et réessayez.'}</p>
          <Link to="/" className="btn btn-primary mt-5">
            Retour à l’accueil
          </Link>
        </div>
      </div>
    );
  }

  const shop = order.shop;
  const st = ORDER_STATUS[order.status] || ORDER_STATUS.pending;
  const pay = PAYMENT_STATUS[order.payment_status] || PAYMENT_STATUS.unpaid;
  const isPaid = order.payment_status === 'paid';
  const isCancelled = order.status === 'cancelled';
  const isMobileMoney = order.payment_method === 'mobile_money';
  const live = payment ? payment.live : Boolean(data?.shop_payment_live);
  const showPaymentBox = isMobileMoney && !isPaid && !isCancelled;
  const waiting = Boolean(payment && payment.status === 'pending' && order.payment_status !== 'failed');
  const failed = Boolean(payment && payment.status === 'failed') || (!payment && order.payment_status === 'failed');
  const contactDigits = phoneDigits(shop?.whatsapp || shop?.phone || '');
  const waText = `Bonjour ${shop?.name || ''}, je vous contacte au sujet de ma commande ${order.reference}`;

  return (
    <div className="min-h-screen bg-cream-50 pb-16">
      <header className="border-b border-ink-950/10 bg-white">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="Loryflow Fashion — accueil">
            <Logo compact />
          </Link>
          <Link to={`/boutique/${shop?.slug || ''}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-600 hover:text-clay-600">
            <ArrowLeft size={14} /> Retour à la boutique
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 pt-6 sm:px-6">
        {/* En-tête commande */}
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">Suivi de commande</p>
              <h1 className="mt-1 flex flex-wrap items-center gap-2 font-display text-2xl font-semibold sm:text-3xl">
                {order.reference}
                <button
                  type="button"
                  onClick={copyRef}
                  className="grid h-8 w-8 place-items-center rounded-full border border-ink-950/10 text-ink-500 hover:bg-cream-100 hover:text-ink-950"
                  aria-label="Copier la référence"
                  title="Copier la référence"
                >
                  {copied ? <Check size={14} className="text-moss-700" /> : <Copy size={14} />}
                </button>
              </h1>
              <p className="mt-1 text-xs text-ink-500">
                Passée le {formatDate(order.created_at)} auprès de <span className="font-semibold text-ink-700">{shop?.name}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone={st.tone}>{st.label}</Badge>
              <Badge tone={pay.tone}>{pay.label}</Badge>
            </div>
          </div>

          {isPaid && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
              <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-semibold text-emerald-900">Paiement reçu — merci !</p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  Votre paiement de {fcfa(order.total)} a bien été confirmé. La boutique prépare votre commande.
                </p>
              </div>
            </div>
          )}

          {isCancelled && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
              <XCircle size={19} className="mt-0.5 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-semibold text-rose-900">Cette commande a été annulée</p>
                <p className="mt-0.5 text-xs text-rose-800">Contactez la boutique si vous pensez qu’il s’agit d’une erreur.</p>
              </div>
            </div>
          )}

          {steps.length > 0 && (
            <ol className="mt-5 grid grid-cols-4 gap-1">
              {steps.map((s, i) => (
                <li key={s.key} className="relative flex flex-col items-center text-center">
                  {i > 0 && (
                    <span
                      className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${
                        s.done ? 'bg-ink-950' : 'bg-ink-950/10'
                      }`}
                      style={{ left: '-50%', right: '50%', width: '100%', zIndex: 0 }}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative z-10 grid h-7 w-7 place-items-center rounded-full border-2 ${
                      s.done ? 'border-ink-950 bg-ink-950 text-cream-50' : 'border-ink-950/15 bg-white text-ink-400'
                    }`}
                  >
                    {s.done ? <Check size={14} strokeWidth={3} /> : <Circle size={10} />}
                  </span>
                  <span className={`mt-1.5 text-[11px] font-semibold leading-tight ${s.done ? 'text-ink-950' : 'text-ink-400'}`}>{s.label}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Paiement Mobile Money */}
        {showPaymentBox && (
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold">Paiement Mobile Money</h2>

            {notice && !waiting && !failed && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">{notice}</p>
            )}

            {/* Paiement en attente */}
            {waiting && (
              <div className="mt-4 space-y-3">
                {live && payment ? (
                  <>
                    <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4">
                      <Smartphone size={20} className="mt-0.5 shrink-0 text-sky-700" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-sky-900">
                          Confirmez la demande de paiement sur votre téléphone
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-sky-800">
                          Une demande de <strong>{fcfa(order.total)}</strong> a été envoyée au{' '}
                          <strong>{payment.phone || 'numéro renseigné'}</strong> ({payment.operator_label || OPERATOR_LABEL[order.payment_operator] || 'Mobile Money'}).
                          Validez-la avec votre code secret {payment.operator_label || 'Mobile Money'}.
                        </p>
                        {payment.ussd && (
                          <p className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-xs text-sky-900">
                            Composez <span className="font-mono font-bold">{payment.ussd}</span> sur votre téléphone si la demande n’apparaît pas.
                          </p>
                        )}
                        {payment.payment_url && (
                          <a href={payment.payment_url} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm mt-3 bg-white">
                            Ouvrir la page de paiement
                          </a>
                        )}
                        <p className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-sky-800">
                          <Spinner size={14} /> Vérification automatique du paiement…
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <Smartphone size={20} className="mt-0.5 shrink-0 text-amber-700" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-amber-900">
                        {payment?.message || 'Paiement en attente de validation.'}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-amber-800">
                        Mode démonstration : aucun montant réel n’est débité. Le paiement Mobile Money de{' '}
                        <strong>{fcfa(order.total)}</strong> par {OPERATOR_LABEL[order.payment_operator] || 'Mobile Money'} est simulé pour vous
                        permettre de tester le parcours complet.
                      </p>
                      <p className="mt-1 text-xs text-amber-800">
                        En production, une demande de paiement serait envoyée sur votre téléphone et vous la valideriez avec votre code secret.
                      </p>
                    </div>
                  </div>
                )}

                {!live && (
                  <button type="button" className="btn btn-accent btn-lg w-full" onClick={demoConfirm} disabled={Boolean(busy)}>
                    {busy === 'demo' ? <Spinner size={18} /> : <ShieldCheck size={18} />}
                    {busy === 'demo' ? 'Validation en cours…' : `Simuler le paiement de ${fcfa(order.total)}`}
                  </button>
                )}

                {warning && <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">{warning}</p>}

                {live ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm w-full"
                    onClick={() => {
                      setRetryOperator(order.payment_operator || 'mtn');
                      setRetryPhone('');
                      setRetryOpen(true);
                      setActionError('');
                    }}
                  >
                    <RefreshCw size={14} /> Relancer ou changer de numéro
                  </button>
                ) : (
                  <p className="text-center text-[11px] text-ink-400">
                    Vous pouvez aussi relancer le paiement depuis votre espace de test ci-dessous.
                  </p>
                )}
              </div>
            )}

            {/* Paiement échoué / non initié */}
            {failed && (
              <div className="mt-4 space-y-3">
                <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
                  <XCircle size={20} className="mt-0.5 shrink-0 text-rose-600" />
                  <div>
                    <p className="text-sm font-semibold text-rose-900">Le paiement Mobile Money n’a pas abouti</p>
                    <p className="mt-1 text-xs leading-relaxed text-rose-800">
                      {notice || actionError || payment?.message || 'La demande de paiement a échoué ou a expiré. Votre commande reste enregistrée : vous pouvez relancer le paiement.'}
                    </p>
                  </div>
                </div>
                {notice && actionError && notice !== actionError && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">{actionError}</p>
                )}
                <button
                  type="button"
                  className="btn btn-primary w-full"
                  onClick={() => {
                    setRetryOperator(order.payment_operator || 'mtn');
                    setRetryPhone('');
                    setRetryOpen(true);
                    setActionError('');
                  }}
                >
                  <RefreshCw size={16} /> Relancer le paiement Mobile Money
                </button>

                {!live && payment && (
                  <button type="button" className="btn btn-accent w-full" onClick={demoConfirm} disabled={Boolean(busy)}>
                    {busy === 'demo' ? <Spinner size={18} /> : <ShieldCheck size={18} />}
                    {busy === 'demo' ? 'Validation en cours…' : `Simuler le paiement de ${fcfa(order.total)}`}
                  </button>
                )}
              </div>
            )}

            {/* Formulaire de relance */}
            {retryOpen && (
              <form onSubmit={retryPay} className="mt-4 space-y-3 rounded-2xl border border-ink-950/10 bg-cream-50 p-4">
                <p className="text-sm font-semibold">Relancer le paiement Mobile Money</p>
                {actionError && <p className="field-error">{actionError}</p>}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'mtn', label: 'MTN Mobile Money', color: '#FFCC00', text: '#16130e' },
                    { id: 'orange', label: 'Orange Money', color: '#FF7900', text: '#ffffff' },
                  ].map((op) => {
                    const active = retryOperator === op.id;
                    return (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => setRetryOperator(op.id)}
                        className={`flex items-center gap-2 rounded-xl border-2 bg-white px-3 py-2.5 text-left text-xs font-semibold transition ${
                          active ? 'border-ink-950 shadow-card' : 'border-ink-950/10 text-ink-500 hover:border-ink-950/30'
                        }`}
                        aria-pressed={active}
                      >
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-black" style={{ background: op.color, color: op.text }}>
                          {op.id === 'mtn' ? 'MTN' : 'OM'}
                        </span>
                        <span className="leading-tight">{op.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div>
                  <label className="label" htmlFor="retry-phone">Numéro Mobile Money</label>
                  <input
                    id="retry-phone"
                    className="input"
                    value={retryPhone}
                    onChange={(e) => setRetryPhone(e.target.value)}
                    placeholder="6 90 12 34 56"
                    inputMode="tel"
                    maxLength={20}
                    required
                  />
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn btn-outline flex-1" onClick={() => setRetryOpen(false)}>
                    Annuler
                  </button>
                  <button type="submit" className="btn btn-primary flex-1" disabled={Boolean(busy)}>
                    {busy === 'retry' ? <Spinner size={16} /> : <RefreshCw size={15} />}
                    {busy === 'retry' ? 'Envoi…' : 'Relancer le paiement'}
                  </button>
                </div>
              </form>
            )}

            {!waiting && !failed && !retryOpen && (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <p className="font-semibold">En attente de paiement.</p>
                <p className="mt-1">{notice || payment?.message || 'Relancez la demande pour régler cette commande.'}</p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm mt-3"
                  onClick={() => {
                    setRetryOperator(order.payment_operator || 'mtn');
                    setRetryPhone('');
                    setRetryOpen(true);
                  }}
                >
                  <Smartphone size={14} /> Payer par Mobile Money
                </button>
              </div>
            )}
          </section>
        )}

        {/* Paiement à la livraison */}
        {order.payment_method === 'cod' && !isCancelled && (
          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
              <Truck size={18} className="text-clay-600" /> Paiement à la livraison
            </h2>
            <p className="mt-2 text-sm text-ink-700">
              Vous réglerez <strong>{fcfa(order.total)}</strong> en espèces au livreur. Préparez le montant exact si possible.
            </p>
            <p className="mt-1 text-xs text-ink-500">La boutique vous contactera au {order.customer_phone} pour organiser la livraison.</p>
          </section>
        )}

        {/* Articles */}
        <section className="card p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Votre commande</h2>
          <ul className="mt-3 divide-y divide-ink-950/5">
            {(order.items || []).map((it, i) => (
              <li key={`${it.name}-${i}`} className="flex items-center gap-3 py-3">
                <span className="block h-16 w-12 shrink-0 overflow-hidden rounded-xl border border-ink-950/10 bg-cream-100">
                  {it.image_url ? <img src={it.image_url} alt="" className="h-full w-full object-cover" /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{it.name}</p>
                  <p className="text-xs text-ink-500">Quantité : {it.quantity}</p>
                </div>
                <p className="shrink-0 text-sm font-semibold">{fcfa(it.price * it.quantity)}</p>
              </li>
            ))}
          </ul>
          <dl className="space-y-1.5 border-t border-ink-950/10 pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-500">Sous-total</dt>
              <dd>{fcfa(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-500">Livraison</dt>
              <dd>{order.delivery_fee > 0 ? fcfa(order.delivery_fee) : 'Offerte'}</dd>
            </div>
            <div className="flex justify-between pt-1 font-display text-xl font-semibold">
              <dt>Total</dt>
              <dd>{fcfa(order.total)}</dd>
            </div>
          </dl>
        </section>

        {/* Livraison & contact */}
        <section className="card p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Livraison & boutique</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-ink-400">Destinataire</dt>
              <dd className="font-medium">{order.customer_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-400">Téléphone</dt>
              <dd className="font-medium">{order.customer_phone}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-ink-400">Adresse de livraison</dt>
              <dd className="flex items-start gap-1.5 font-medium">
                <MapPin size={14} className="mt-0.5 shrink-0 text-ink-400" />
                {[order.customer_address, order.customer_city].filter(Boolean).join(', ') || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-400">Mode de paiement</dt>
              <dd className="font-medium">{PAYMENT_METHOD[order.payment_method] || 'Mobile Money'}</dd>
            </div>
          </dl>

          <div className="mt-4 border-t border-ink-950/10 pt-4">
            <p className="text-sm font-semibold">{shop?.name}</p>
            <p className="mt-0.5 text-xs text-ink-500">{shop?.city ? `${shop.city}, Cameroun` : 'Cameroun'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {contactDigits && (
                <a
                  href={`https://wa.me/${contactDigits}?text=${encodeURIComponent(waText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm text-moss-700"
                >
                  <MessageCircle size={15} /> Écrire sur WhatsApp
                </a>
              )}
              {contactDigits && (
                <a href={`tel:+${contactDigits}`} className="btn btn-outline btn-sm">
                  <Phone size={15} /> Appeler la boutique
                </a>
              )}
              <Link to={`/boutique/${shop?.slug || ''}`} className="btn btn-ghost btn-sm">
                <Store size={15} /> Visiter la boutique
              </Link>
            </div>
          </div>
        </section>

        <p className="flex items-center justify-center gap-1.5 pt-2 text-center text-[11px] text-ink-400">
          <Clock size={12} /> Conservez cette référence pour suivre votre commande : {order.reference}.
          <ShieldCheck size={12} /> Loryflow Fashion
        </p>
      </main>
    </div>
  );
}
