import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Banknote,
  Check,
  ChevronLeft,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { Modal, PageLoader, Spinner } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { CITIES, fcfa } from '../lib/format.js';

function hexToRgba(hex, alpha) {
  const h = String(hex || '').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return `rgba(193, 68, 14, ${alpha})`;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function cartKey(slug) {
  return `lf_cart_${slug}`;
}

function readCart(slug) {
  try {
    const raw = JSON.parse(localStorage.getItem(cartKey(slug)) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function phoneDigits(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 9) return `237${d}`;
  return d;
}

function validPhone(value) {
  const d = String(value || '').replace(/\D/g, '');
  return /^6\d{8}$/.test(d) || /^2376\d{8}$/.test(d);
}

export default function Storefront() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [cart, setCart] = useState({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [step, setStep] = useState('cart');
  const [category, setCategory] = useState('Tout');
  const [query, setQuery] = useState('');
  const [quickView, setQuickView] = useState(null);
  const [quickQty, setQuickQty] = useState(1);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  const [checkout, setCheckout] = useState({ name: '', phone: '', city: '', address: '', note: '' });
  const [method, setMethod] = useState('mobile_money');
  const [operator, setOperator] = useState('mtn');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const checkoutTopRef = useRef(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError('');
    api(`/public/shops/${slug}`)
      .then((r) => {
        if (!alive) return;
        setShop(r.shop);
        setProducts(r.products || []);
        const stored = readCart(slug);
        const valid = {};
        for (const [id, qty] of Object.entries(stored)) {
          if ((r.products || []).some((p) => p.id === id) && Number(qty) > 0) valid[id] = Number(qty);
        }
        setCart(valid);
        setCheckout((c) => ({ ...c, city: c.city || r.shop.city || '' }));
      })
      .catch((err) => {
        if (alive) setLoadError(err.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const persist = useCallback(
    (next) => {
      setCart(next);
      try {
        localStorage.setItem(cartKey(slug), JSON.stringify(next));
      } catch {
        /* quota / mode privé : le panier reste en mémoire */
      }
    },
    [slug]
  );

  function showToast(msg) {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2200);
  }

  const theme = /^#[0-9a-fA-F]{6}$/.test(shop?.theme_color || '') ? shop.theme_color : '#C1440E';

  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);

  const categories = useMemo(() => {
    const set = [];
    for (const p of products) if (p.category && !set.includes(p.category)) set.push(p.category);
    return set.sort((a, b) => a.localeCompare(b, 'fr'));
  }, [products]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'Tout' && p.category !== category) return false;
      if (q && !`${p.name} ${p.category || ''} ${p.description || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, category, query]);

  const cartItems = useMemo(
    () =>
      Object.entries(cart)
        .map(([id, qty]) => ({ ...(productMap[id] || {}), qty }))
        .filter((p) => p.id && p.qty > 0),
    [cart, productMap]
  );
  const itemCount = cartItems.reduce((s, it) => s + it.qty, 0);
  const subtotal = cartItems.reduce((s, it) => s + it.price * it.qty, 0);
  const deliveryFee = cartItems.length ? Number(shop?.delivery_fee) || 0 : 0;
  const total = subtotal + deliveryFee;

  function stockCap(product) {
    return typeof product?.stock === 'number' ? Math.max(0, product.stock) : 99;
  }

  function addToCart(product, qty = 1) {
    const cap = stockCap(product);
    if (cap <= 0) {
      showToast('Produit en rupture de stock');
      return;
    }
    const current = Number(cart[product.id] || 0);
    const nextQty = Math.min(cap, current + qty);
    persist({ ...cart, [product.id]: nextQty });
    showToast(`« ${product.name} » ajouté au panier`);
  }

  function setQty(productId, qty) {
    const product = productMap[productId];
    if (!product) return;
    const cap = stockCap(product);
    if (qty <= 0) {
      const next = { ...cart };
      delete next[productId];
      persist(next);
      return;
    }
    persist({ ...cart, [productId]: Math.min(cap, qty) });
  }

  function removeItem(productId) {
    const next = { ...cart };
    delete next[productId];
    persist(next);
  }

  function openProduct(p) {
    setQuickQty(1);
    setQuickView(p);
  }

  function openDrawer(nextStep = 'cart') {
    setStep(nextStep);
    setCheckoutError('');
    setDrawerOpen(true);
  }

  async function submitOrder(e) {
    e.preventDefault();
    setCheckoutError('');
    if (cartItems.length === 0) {
      setCheckoutError('Votre panier est vide.');
      return;
    }
    if (checkout.name.trim().length < 2) {
      setCheckoutError('Indiquez votre nom complet pour la livraison.');
      return;
    }
    if (!validPhone(checkout.phone)) {
      setCheckoutError('Numéro invalide. Utilisez un numéro camerounais, ex. : 6 90 12 34 56.');
      return;
    }
    if (checkout.city.trim().length < 2) {
      setCheckoutError('Indiquez votre ville de livraison.');
      return;
    }
    setSubmitting(true);
    try {
      const r = await api(`/public/shops/${slug}/orders`, {
        method: 'POST',
        body: {
          customer: {
            name: checkout.name.trim(),
            phone: checkout.phone,
            city: checkout.city.trim(),
            address: checkout.address.trim(),
            note: checkout.note.trim(),
          },
          payment_method: method,
          operator: method === 'mobile_money' ? operator : undefined,
          items: cartItems.map((it) => ({ productId: it.id, quantity: it.qty })),
        },
      });
      persist({});
      setDrawerOpen(false);
      navigate(`/commande/${r.order.reference}`, { state: { paymentError: r.payment_error || '' } });
    } catch (err) {
      setCheckoutError(err.message);
      if (err.status === 409) {
        api(`/public/shops/${slug}`)
          .then((r) => setProducts(r.products || []))
          .catch(() => {});
      }
      if (checkoutTopRef.current) checkoutTopRef.current.scrollTop = 0;
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream-50">
        <PageLoader label="Ouverture de la boutique…" />
      </div>
    );
  }

  if (loadError || !shop) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream-50 px-4">
        <div className="card max-w-md p-8 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-cream-100 text-ink-500">
            <Store size={22} />
          </span>
          <h1 className="mt-4 font-display text-2xl font-semibold">Boutique indisponible</h1>
          <p className="mt-2 text-sm text-ink-500">{loadError || 'Cette boutique est introuvable ou a été fermée.'}</p>
          <Link to="/" className="btn btn-primary mt-5">
            Retour à Loryflow Fashion
          </Link>
        </div>
      </div>
    );
  }

  const qvStock = quickView ? stockCap(quickView) : 0;

  return (
    <div className="min-h-screen bg-cream-50 pb-24" style={{ '--shop': theme }}>
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
          <div className="animate-rise rounded-full bg-ink-950 px-4 py-2.5 text-xs font-semibold text-cream-50 shadow-lift">{toast}</div>
        </div>
      )}

      {shop.announcement && (
        <div className="px-4 py-2 text-center text-xs font-semibold text-white" style={{ background: theme }}>
          {shop.announcement}
        </div>
      )}

      {/* Barre supérieure */}
      <header className="sticky top-0 z-30 border-b border-ink-950/5 bg-cream-50/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="hidden text-[10px] font-semibold uppercase tracking-[0.22em] text-ink-400 hover:text-ink-950 sm:block">
            Loryflow Fashion
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:justify-center">
            <span
              className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-lg text-sm font-bold text-white"
              style={{ background: theme }}
            >
              {shop.logo_url ? <img src={shop.logo_url} alt="" className="h-full w-full object-cover" /> : shop.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="truncate font-display text-base font-semibold sm:text-lg">{shop.name}</span>
          </div>
          <button
            type="button"
            onClick={() => openDrawer('cart')}
            className="btn btn-sm relative shrink-0 text-white"
            style={{ background: theme }}
            aria-label={`Ouvrir le panier (${itemCount} article${itemCount > 1 ? 's' : ''})`}
          >
            <ShoppingBag size={16} />
            <span className="hidden sm:inline">Panier</span>
            {itemCount > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[11px] font-bold" style={{ color: theme }}>
                {itemCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* En-tête boutique */}
      <section className="relative">
        <div className="relative h-44 overflow-hidden sm:h-60 lg:h-72" style={{ background: `linear-gradient(135deg, ${theme} 0%, #16130e 120%)` }}>
          {shop.cover_url && <img src={shop.cover_url} alt="" className="h-full w-full object-cover" />}
          <div
            className="absolute inset-0"
            style={{ background: shop.cover_url ? `linear-gradient(to top, rgba(22,19,14,0.72), ${hexToRgba(theme, 0.15)})` : 'none' }}
          />
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="relative -mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end">
            <span
              className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-cream-50 bg-white text-3xl font-bold text-white shadow-lift sm:h-28 sm:w-28"
              style={{ background: theme }}
            >
              {shop.logo_url ? <img src={shop.logo_url} alt={shop.name} className="h-full w-full object-cover" /> : shop.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{shop.name}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-500">
                {shop.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={14} /> {shop.city}, Cameroun
                  </span>
                )}
                <span className="inline-flex items-center gap-1" style={{ color: theme }}>
                  <ShieldCheck size={14} /> Paiement Mobile Money sécurisé
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              {shop.whatsapp && (
                <a
                  href={`https://wa.me/${phoneDigits(shop.whatsapp)}?text=${encodeURIComponent(`Bonjour ${shop.name}, `)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  <MessageCircle size={15} /> WhatsApp
                </a>
              )}
              {shop.phone && (
                <a href={`tel:+${phoneDigits(shop.phone)}`} className="btn btn-outline btn-sm">
                  <Phone size={15} /> Appeler
                </a>
              )}
            </div>
          </div>
          {shop.description && <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-700 sm:text-base">{shop.description}</p>}
        </div>
      </section>

      {/* Catalogue */}
      <main className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-10"
              placeholder="Rechercher un article…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Rechercher un article"
            />
          </div>
          <p className="text-xs text-ink-400">
            {visible.length} article{visible.length > 1 ? 's' : ''} disponible{visible.length > 1 ? 's' : ''}
          </p>
        </div>

        {categories.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {['Tout', ...categories].map((c) => {
              const active = category === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active ? 'text-white' : 'border-ink-950/10 bg-white text-ink-700 hover:border-ink-950/30'
                  }`}
                  style={active ? { background: theme, borderColor: theme } : undefined}
                >
                  {c}
                </button>
              );
            })}
          </div>
        )}

        {products.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-ink-950/15 bg-white/60 px-6 py-16 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-cream-100 text-ink-400">
              <ShoppingBag size={24} />
            </span>
            <p className="mt-4 font-display text-2xl font-semibold">La boutique se prépare</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-500">
              Les premiers articles seront bientôt en ligne. Revenez très vite découvrir la collection de {shop.name}.
            </p>
          </div>
        ) : visible.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-ink-950/15 bg-white/60 px-6 py-14 text-center">
            <p className="font-display text-xl font-semibold">Aucun article trouvé</p>
            <p className="mt-1 text-sm text-ink-500">Essayez un autre mot-clé ou choisissez une autre catégorie.</p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
            {visible.map((p) => {
              const inCart = Number(cart[p.id] || 0);
              const cap = stockCap(p);
              const soldOut = typeof p.stock === 'number' && p.stock <= 0;
              return (
                <article key={p.id} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={() => openProduct(p)}
                    className="relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-cream-100 text-left"
                    aria-label={`Voir ${p.name}`}
                  >
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-ink-300">
                        <ShoppingBag size={28} />
                      </span>
                    )}
                    {soldOut && (
                      <span className="absolute inset-0 grid place-items-center bg-white/70 text-xs font-bold uppercase tracking-wider text-ink-700">
                        Rupture de stock
                      </span>
                    )}
                    {!soldOut && typeof p.stock === 'number' && p.stock <= 3 && (
                      <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-clay-700">
                        Plus que {p.stock} en stock
                      </span>
                    )}
                  </button>
                  <div className="mt-2.5 flex flex-1 items-start justify-between gap-2">
                    <button type="button" onClick={() => openProduct(p)} className="min-w-0 flex-1 text-left">
                      {p.category && (
                        <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: theme }}>
                          {p.category}
                        </p>
                      )}
                      <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug">{p.name}</h3>
                      <p className="mt-1 text-sm font-bold sm:text-base">{fcfa(p.price)}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => addToCart(p, 1)}
                      disabled={soldOut || inCart >= cap}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white shadow-card transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                      style={{ background: theme }}
                      aria-label={`Ajouter ${p.name} au panier`}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <footer className="mt-14 border-t border-ink-950/10 py-6 text-center text-xs text-ink-400">
          <p>
            {shop.name} · Propulsé par{' '}
            <Link to="/" className="font-semibold text-ink-700 hover:text-clay-600">
              Loryflow Fashion
            </Link>
          </p>
          <p className="mt-1">Paiement sécurisé par MTN Mobile Money, Orange Money ou à la livraison.</p>
        </footer>
      </main>

      {/* Barre panier mobile */}
      {itemCount > 0 && !drawerOpen && (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-ink-950/10 bg-white/95 px-4 py-3 backdrop-blur-md sm:hidden">
          <button type="button" onClick={() => openDrawer('cart')} className="btn w-full justify-between text-white" style={{ background: theme }}>
            <span className="inline-flex items-center gap-2">
              <ShoppingBag size={17} /> Voir le panier ({itemCount})
            </span>
            <span className="font-bold">{fcfa(total)}</span>
          </button>
        </div>
      )}

      {/* Fiche produit */}
      <Modal open={Boolean(quickView)} onClose={() => setQuickView(null)} title={quickView?.name || ''} size="md">
        {quickView && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl bg-cream-100">
              <div className="aspect-[4/5] w-full sm:aspect-[4/3]">
                {quickView.image_url ? (
                  <img src={quickView.image_url} alt={quickView.name} className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full w-full place-items-center text-ink-300">
                    <ShoppingBag size={36} />
                  </span>
                )}
              </div>
            </div>
            <div>
              {quickView.category && (
                <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: theme }}>
                  {quickView.category}
                </p>
              )}
              <p className="mt-1 font-display text-2xl font-semibold">{fcfa(quickView.price)}</p>
              {quickView.description && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-700">{quickView.description}</p>}
              <p className="mt-3 text-xs text-ink-500">
                {typeof quickView.stock === 'number'
                  ? quickView.stock > 0
                    ? `${quickView.stock} disponible${quickView.stock > 1 ? 's' : ''}`
                    : 'Actuellement en rupture de stock'
                  : 'Disponible en quantité illimitée'}
              </p>
            </div>

            {qvStock > 0 ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-full border border-ink-950/15 bg-white">
                  <button
                    type="button"
                    className="grid h-10 w-10 place-items-center rounded-full text-ink-700 disabled:opacity-30"
                    onClick={() => setQuickQty((q) => Math.max(1, q - 1))}
                    disabled={quickQty <= 1}
                    aria-label="Diminuer la quantité"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="w-8 text-center text-sm font-bold">{quickQty}</span>
                  <button
                    type="button"
                    className="grid h-10 w-10 place-items-center rounded-full text-ink-700 disabled:opacity-30"
                    onClick={() => setQuickQty((q) => Math.min(qvStock, q + 1))}
                    disabled={quickQty >= qvStock}
                    aria-label="Augmenter la quantité"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <button
                  type="button"
                  className="btn flex-1 text-white"
                  style={{ background: theme }}
                  onClick={() => {
                    addToCart(quickView, quickQty);
                    setQuickView(null);
                  }}
                >
                  <ShoppingBag size={17} /> Ajouter au panier · {fcfa(quickView.price * quickQty)}
                </button>
              </div>
            ) : (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Ce produit est en rupture de stock. Contactez la boutique pour connaître sa disponibilité.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Tiroir panier / commande */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Panier">
          <button type="button" className="absolute inset-0 cursor-default bg-ink-950/50 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} aria-label="Fermer le panier" />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-cream-50 shadow-lift animate-slide-in">
            <div className="flex items-center justify-between gap-3 border-b border-ink-950/10 bg-white px-5 py-4">
              <div className="flex items-center gap-2">
                {step === 'checkout' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStep('cart');
                      setCheckoutError('');
                    }}
                    className="grid h-8 w-8 place-items-center rounded-full text-ink-500 hover:bg-cream-100"
                    aria-label="Retour au panier"
                  >
                    <ChevronLeft size={18} />
                  </button>
                )}
                <h2 className="font-display text-xl font-semibold">{step === 'cart' ? 'Votre panier' : 'Finaliser la commande'}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-cream-100"
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            {step === 'cart' ? (
              <>
                <div className="flex-1 overflow-y-auto px-5 py-4">
                  {cartItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cream-100 text-ink-400">
                        <ShoppingBag size={24} />
                      </span>
                      <p className="mt-3 font-display text-xl font-semibold">Votre panier est vide</p>
                      <p className="mt-1 text-sm text-ink-500">Parcourez la collection et ajoutez vos coups de cœur.</p>
                      <button
                        type="button"
                        className="btn btn-outline mt-4"
                        onClick={() => {
                          setDrawerOpen(false);
                        }}
                      >
                        Continuer mes achats
                      </button>
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {cartItems.map((it) => {
                        const cap = stockCap(it);
                        return (
                          <li key={it.id} className="card flex gap-3 p-3">
                            <span className="block h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-cream-100">
                              {it.image_url ? <img src={it.image_url} alt="" className="h-full w-full object-cover" /> : null}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className="line-clamp-2 text-sm font-semibold leading-snug">{it.name}</p>
                                <button
                                  type="button"
                                  onClick={() => removeItem(it.id)}
                                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-400 hover:bg-rose-50 hover:text-rose-600"
                                  aria-label={`Retirer ${it.name}`}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                              <p className="mt-0.5 text-xs text-ink-500">{fcfa(it.price)} l’unité</p>
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <div className="flex items-center rounded-full border border-ink-950/15 bg-white">
                                  <button
                                    type="button"
                                    className="grid h-8 w-8 place-items-center rounded-full text-ink-700 disabled:opacity-30"
                                    onClick={() => setQty(it.id, it.qty - 1)}
                                    aria-label="Diminuer"
                                  >
                                    <Minus size={14} />
                                  </button>
                                  <span className="w-7 text-center text-sm font-bold">{it.qty}</span>
                                  <button
                                    type="button"
                                    className="grid h-8 w-8 place-items-center rounded-full text-ink-700 disabled:opacity-30"
                                    onClick={() => setQty(it.id, it.qty + 1)}
                                    disabled={it.qty >= cap}
                                    aria-label="Augmenter"
                                  >
                                    <Plus size={14} />
                                  </button>
                                </div>
                                <p className="text-sm font-bold">{fcfa(it.price * it.qty)}</p>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {cartItems.length > 0 && (
                  <div className="safe-bottom border-t border-ink-950/10 bg-white px-5 py-4">
                    <dl className="space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-ink-500">Sous-total</dt>
                        <dd className="font-medium">{fcfa(subtotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-ink-500">Livraison</dt>
                        <dd className="font-medium">{deliveryFee > 0 ? fcfa(deliveryFee) : 'Offerte'}</dd>
                      </div>
                      <div className="flex justify-between border-t border-ink-950/10 pt-2 font-display text-xl font-semibold">
                        <dt>Total</dt>
                        <dd>{fcfa(total)}</dd>
                      </div>
                    </dl>
                    <button type="button" className="btn btn-lg mt-4 w-full text-white" style={{ background: theme }} onClick={() => openDrawer('checkout')}>
                      Commander <Plus size={18} className="rotate-0" />
                    </button>
                    <p className="mt-2 text-center text-[11px] text-ink-400">
                      Paiement Mobile Money (MTN, Orange) ou à la livraison.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <form onSubmit={submitOrder} className="flex h-full min-h-0 flex-col">
                <div ref={checkoutTopRef} className="flex-1 overflow-y-auto px-5 py-4">
                  {checkoutError && (
                    <p className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">{checkoutError}</p>
                  )}

                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">Vos coordonnées</h3>
                  <div className="mt-2 space-y-3">
                    <div>
                      <label className="label" htmlFor="co-name">Nom complet</label>
                      <input
                        id="co-name"
                        className="input"
                        value={checkout.name}
                        onChange={(e) => setCheckout((c) => ({ ...c, name: e.target.value }))}
                        placeholder="Ex. : Ngo Bassa Michelle"
                        autoComplete="name"
                        maxLength={80}
                        required
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="co-phone">Téléphone (Mobile Money)</label>
                      <input
                        id="co-phone"
                        className="input"
                        value={checkout.phone}
                        onChange={(e) => setCheckout((c) => ({ ...c, phone: e.target.value }))}
                        placeholder="6 90 12 34 56"
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={20}
                        required
                      />
                      <p className="mt-1 text-[11px] text-ink-400">Numéro camerounais (9 chiffres), utilisé pour la livraison et le paiement.</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label" htmlFor="co-city">Ville</label>
                        <input
                          id="co-city"
                          className="input"
                          list="co-city-list"
                          value={checkout.city}
                          onChange={(e) => setCheckout((c) => ({ ...c, city: e.target.value }))}
                          placeholder="Ex. : Douala"
                          maxLength={60}
                          required
                        />
                        <datalist id="co-city-list">
                          {CITIES.map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="label" htmlFor="co-address">Quartier / repère</label>
                        <input
                          id="co-address"
                          className="input"
                          value={checkout.address}
                          onChange={(e) => setCheckout((c) => ({ ...c, address: e.target.value }))}
                          placeholder="Ex. : Akwa, rue des Manguiers"
                          maxLength={200}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="label" htmlFor="co-note">Note pour la boutique (facultatif)</label>
                      <textarea
                        id="co-note"
                        className="input resize-none"
                        rows={2}
                        value={checkout.note}
                        onChange={(e) => setCheckout((c) => ({ ...c, note: e.target.value }))}
                        placeholder="Taille souhaitée, heure de livraison…"
                        maxLength={300}
                      />
                    </div>
                  </div>

                  <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-ink-400">Mode de paiement</h3>
                  <div className="mt-2 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setMethod('mobile_money')}
                      className={`flex w-full items-start gap-3 rounded-2xl border-2 bg-white p-3.5 text-left transition ${
                        method === 'mobile_money' ? '' : 'border-ink-950/10 hover:border-ink-950/25'
                      }`}
                      style={method === 'mobile_money' ? { borderColor: theme, background: hexToRgba(theme, 0.05) } : undefined}
                      aria-pressed={method === 'mobile_money'}
                    >
                      <span
                        className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white"
                        style={{ background: theme }}
                      >
                        <Smartphone size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">
                          Mobile Money <span className="ml-1 rounded-full bg-moss-100 px-2 py-0.5 text-[10px] font-bold text-moss-700">Recommandé</span>
                        </span>
                        <span className="mt-0.5 block text-xs text-ink-500">MTN Mobile Money ou Orange Money — paiement immédiat et sécurisé.</span>
                      </span>
                      <span
                        className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2"
                        style={{ borderColor: method === 'mobile_money' ? theme : '#948a7a' }}
                      >
                        {method === 'mobile_money' && <span className="h-2.5 w-2.5 rounded-full" style={{ background: theme }} />}
                      </span>
                    </button>

                    {method === 'mobile_money' && (
                      <div className="grid grid-cols-2 gap-2 pl-1">
                        {[
                          { id: 'mtn', label: 'MTN Mobile Money', color: '#FFCC00', text: '#16130e' },
                          { id: 'orange', label: 'Orange Money', color: '#FF7900', text: '#ffffff' },
                        ].map((op) => {
                          const active = operator === op.id;
                          return (
                            <button
                              key={op.id}
                              type="button"
                              onClick={() => setOperator(op.id)}
                              className={`flex items-center gap-2 rounded-xl border-2 bg-white px-3 py-2.5 text-left text-xs font-semibold transition ${
                                active ? 'border-ink-950 shadow-card' : 'border-ink-950/10 text-ink-500 hover:border-ink-950/30'
                              }`}
                              aria-pressed={active}
                            >
                              <span
                                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-black"
                                style={{ background: op.color, color: op.text }}
                              >
                                {op.id === 'mtn' ? 'MTN' : 'OM'}
                              </span>
                              <span className="leading-tight">{op.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setMethod('cod')}
                      className={`flex w-full items-start gap-3 rounded-2xl border-2 bg-white p-3.5 text-left transition ${
                        method === 'cod' ? '' : 'border-ink-950/10 hover:border-ink-950/25'
                      }`}
                      style={method === 'cod' ? { borderColor: theme, background: hexToRgba(theme, 0.05) } : undefined}
                      aria-pressed={method === 'cod'}
                    >
                      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink-950 text-cream-50">
                        <Banknote size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">Paiement à la livraison</span>
                        <span className="mt-0.5 block text-xs text-ink-500">Vous réglez en espèces au livreur à la réception de votre colis.</span>
                      </span>
                      <span
                        className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2"
                        style={{ borderColor: method === 'cod' ? theme : '#948a7a' }}
                      >
                        {method === 'cod' && <span className="h-2.5 w-2.5 rounded-full" style={{ background: theme }} />}
                      </span>
                    </button>
                  </div>

                  <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-ink-400">Récapitulatif</h3>
                  <ul className="mt-2 divide-y divide-ink-950/5 rounded-2xl border border-ink-950/10 bg-white px-4">
                    {cartItems.map((it) => (
                      <li key={it.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <span className="min-w-0 truncate text-ink-700">
                          {it.name} <span className="text-ink-400">× {it.qty}</span>
                        </span>
                        <span className="shrink-0 font-semibold">{fcfa(it.price * it.qty)}</span>
                      </li>
                    ))}
                    <li className="flex justify-between py-2.5 text-sm">
                      <span className="text-ink-500">Livraison</span>
                      <span className="font-medium">{deliveryFee > 0 ? fcfa(deliveryFee) : 'Offerte'}</span>
                    </li>
                    <li className="flex justify-between py-3 font-display text-xl font-semibold">
                      <span>Total à payer</span>
                      <span>{fcfa(total)}</span>
                    </li>
                  </ul>
                </div>

                <div className="safe-bottom border-t border-ink-950/10 bg-white px-5 py-4">
                  <button type="submit" className="btn btn-lg w-full text-white" style={{ background: theme }} disabled={submitting}>
                    {submitting ? <Spinner size={18} /> : method === 'mobile_money' ? <Smartphone size={18} /> : <Truck size={18} />}
                    {submitting
                      ? 'Envoi de la commande…'
                      : method === 'mobile_money'
                        ? `Payer ${fcfa(total)} par Mobile Money`
                        : `Commander · ${fcfa(total)}`}
                  </button>
                  <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-500">
                    <ShieldCheck size={13} /> {method === 'mobile_money' ? 'Vous validerez le paiement sur votre téléphone.' : 'Vous payez au livreur.'}
                  </p>
                </div>
              </form>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
