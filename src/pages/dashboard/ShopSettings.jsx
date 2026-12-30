import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, ExternalLink, Save, Store, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { ImageInput, Spinner } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { CITIES, THEME_PRESETS } from '../../lib/format.js';

export default function ShopSettings() {
  const { shop, refresh, replaceShop } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!shop) return;
    setForm({
      name: shop.name || '',
      slug: shop.slug || '',
      description: shop.description || '',
      city: shop.city || '',
      phone: shop.phone || '',
      whatsapp: shop.whatsapp || '',
      announcement: shop.announcement || '',
      theme_color: shop.theme_color || '#C1440E',
      delivery_fee: shop.delivery_fee ?? 0,
      logo_url: shop.logo_url || '',
      cover_url: shop.cover_url || '',
      active: shop.active !== false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop?.id]);

  if (!form) return null;

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setSaved(false);
  };
  const setVal = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setSaved(false);
  };

  const slugPreview = `${window.location.origin}/boutique/${form.slug || '…'}`;

  async function save(e) {
    e.preventDefault();
    setError('');
    setSaved(false);
    if (!/^#[0-9a-fA-F]{6}$/.test(form.theme_color)) {
      setError('Couleur invalide : utilisez une couleur au format hexadécimal (#RRGGBB).');
      return;
    }
    setSaving(true);
    try {
      const r = await api(`/shops/${shop.id}`, {
        method: 'PATCH',
        body: {
          name: form.name,
          slug: form.slug,
          description: form.description,
          city: form.city,
          phone: form.phone,
          whatsapp: form.whatsapp,
          announcement: form.announcement,
          theme_color: form.theme_color,
          delivery_fee: Number(String(form.delivery_fee).replace(/\D/g, '')) || 0,
          logo_url: form.logo_url,
          cover_url: form.cover_url,
          active: form.active,
        },
      });
      replaceShop(r.shop);
      setForm((f) => ({ ...f, slug: r.shop.slug }));
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteShop() {
    if (!window.confirm(`Supprimer définitivement « ${shop.name} », ses produits et ses commandes ?`)) return;
    try {
      await api(`/shops/${shop.id}`, { method: 'DELETE' });
      await refresh();
      navigate('/tableau-de-bord');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">Vitrine</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Ma boutique</h1>
          <p className="mt-1 text-sm text-ink-500">Personnalisez votre nom, vos visuels, votre couleur et votre livraison.</p>
        </div>
        <a href={`/boutique/${shop.slug}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
          <ExternalLink size={15} /> Voir ma boutique
        </a>
      </div>

      <form onSubmit={save} className="space-y-4">
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
            <Store size={19} className="text-clay-600" /> Informations générales
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="s-name">Nom de la boutique</label>
              <input id="s-name" className="input" value={form.name} onChange={set('name')} maxLength={60} required />
            </div>
            <div>
              <label className="label" htmlFor="s-slug">Adresse de la boutique</label>
              <input
                id="s-slug"
                className="input"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') }))}
                maxLength={40}
                required
              />
              <p className="mt-1 break-all text-[11px] text-ink-400">{slugPreview}</p>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="s-description">Description</label>
            <textarea
              id="s-description"
              className="input resize-none"
              rows={3}
              maxLength={400}
              value={form.description}
              onChange={set('description')}
              placeholder="Présentez votre maison, vos matières, votre style…"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="s-city">Ville</label>
              <input id="s-city" className="input" list="city-list-shop" value={form.city} onChange={set('city')} maxLength={60} />
              <datalist id="city-list-shop">
                {CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label" htmlFor="s-phone">Téléphone</label>
              <input id="s-phone" className="input" value={form.phone} onChange={set('phone')} placeholder="6 90 00 00 00" inputMode="tel" maxLength={30} />
            </div>
            <div>
              <label className="label" htmlFor="s-whatsapp">WhatsApp</label>
              <input id="s-whatsapp" className="input" value={form.whatsapp} onChange={set('whatsapp')} placeholder="6 90 00 00 00" inputMode="tel" maxLength={30} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="s-announcement">Bandeau d’annonce (facultatif)</label>
            <input
              id="s-announcement"
              className="input"
              value={form.announcement}
              onChange={set('announcement')}
              maxLength={160}
              placeholder="Ex. : Livraison offerte à Douala dès 25 000 FCFA d’achat"
            />
          </div>
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Visuels & identité</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <ImageInput
              label="Logo (carré)"
              hint="PNG, JPG ou WebP — carré de préférence"
              aspect="aspect-square"
              value={form.logo_url}
              onChange={(v) => setVal('logo_url', v)}
            />
            <ImageInput
              label="Bannière (paysage)"
              hint="Recommandé : 1200 × 600 px"
              aspect="aspect-video"
              value={form.cover_url}
              onChange={(v) => setVal('cover_url', v)}
            />
          </div>
          <div>
            <span className="label">Couleur de la boutique</span>
            <div className="flex flex-wrap items-center gap-2">
              {THEME_PRESETS.map((p) => (
                <button
                  key={p.color}
                  type="button"
                  title={p.name}
                  onClick={() => setVal('theme_color', p.color)}
                  className={`grid h-9 w-9 place-items-center rounded-full border-2 transition ${
                    form.theme_color.toLowerCase() === p.color.toLowerCase() ? 'border-ink-950 scale-105' : 'border-transparent'
                  }`}
                  style={{ background: p.color }}
                  aria-label={`Couleur ${p.name}`}
                >
                  {form.theme_color.toLowerCase() === p.color.toLowerCase() && <Check size={15} className="text-white" strokeWidth={3} />}
                </button>
              ))}
              <label className="ml-1 inline-flex cursor-pointer items-center gap-2 rounded-full border border-ink-950/15 bg-white px-3 py-1.5 text-xs font-semibold">
                <input
                  type="color"
                  className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  value={/^#[0-9a-fA-F]{6}$/.test(form.theme_color) ? form.theme_color : '#C1440E'}
                  onChange={(e) => setVal('theme_color', e.target.value.toUpperCase())}
                  aria-label="Couleur personnalisée"
                />
                Personnalisée ({form.theme_color})
              </label>
            </div>
          </div>
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold">Livraison & disponibilité</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="s-fee">Frais de livraison (FCFA)</label>
              <input
                id="s-fee"
                className="input"
                value={form.delivery_fee}
                onChange={(e) => setForm((f) => ({ ...f, delivery_fee: e.target.value.replace(/[^\d]/g, '') }))}
                inputMode="numeric"
                placeholder="0 pour livraison offerte"
              />
              <p className="mt-1 text-[11px] text-ink-400">Ajoutés automatiquement au total de chaque commande.</p>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-950/10 bg-cream-50 p-3.5">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-clay-600"
                checked={form.active}
                onChange={(e) => setVal('active', e.target.checked)}
              />
              <span className="text-sm">
                <span className="block font-semibold">Boutique en ligne</span>
                <span className="text-ink-500">Décochez pour fermer temporairement votre vitrine au public.</span>
              </span>
            </label>
          </div>
        </section>

        {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</p>}

        <div className="sticky bottom-20 z-10 flex items-center gap-3 lg:bottom-4">
          <button type="submit" className="btn btn-primary btn-lg flex-1 shadow-lift sm:flex-none" disabled={saving}>
            {saving ? <Spinner size={17} /> : <Save size={17} />}
            {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-moss-700">
              <Check size={16} /> Modifications enregistrées
            </span>
          )}
        </div>
      </form>

      <section className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-rose-800">
          <AlertTriangle size={18} /> Zone sensible
        </h2>
        <p className="mt-1 text-sm text-rose-700/80">Supprimer la boutique efface aussi ses produits et l’historique de ses commandes.</p>
        <button type="button" className="btn btn-sm mt-3 border border-rose-300 bg-white text-rose-700 hover:bg-rose-100" onClick={deleteShop}>
          <Trash2 size={14} /> Supprimer cette boutique
        </button>
      </section>

      <div className="pt-1 text-center lg:text-left">
        <Link to="/tableau-de-bord" className="text-sm font-medium text-ink-500 hover:text-ink-950">
          ← Retour à la vue d’ensemble
        </Link>
      </div>
    </div>
  );
}
