import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Shirt, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Badge, EmptyState, ImageInput, Modal, PageLoader, Spinner } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { fcfa } from '../../lib/format.js';

const CATEGORY_SUGGESTIONS = [
  'Robes',
  'Hauts & chemises',
  'Pantalons & jupes',
  'Chaussures',
  'Sacs & accessoires',
  'Bijoux',
  'Pagnes & wax',
  'Survêtements',
  'Enfants',
];

const EMPTY_FORM = { name: '', price: '', category: '', stock: '', description: '', image_url: '', active: true };

export default function Products() {
  const { shopId } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    if (!shopId) return;
    try {
      setError('');
      const r = await api(`/shops/${shopId}/products`);
      setProducts(r.products);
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

  const categories = useMemo(() => [...new Set(products.map((p) => p.category).filter(Boolean))].sort(), [products]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q));
  }, [products, query]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setOpen(true);
  }

  function openEdit(p) {
    setEditing(p);
    setForm({
      name: p.name || '',
      price: p.price ?? '',
      category: p.category || '',
      stock: p.stock === null || p.stock === undefined ? '' : p.stock,
      description: p.description || '',
      image_url: p.image_url || '',
      active: p.active !== false,
    });
    setFormError('');
    setOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    setFormError('');
    const price = Number(String(form.price).replace(/\s/g, ''));
    if (!Number.isFinite(price) || price < 0) {
      setFormError('Indiquez un prix valide en FCFA (nombre entier positif).');
      return;
    }
    const payload = {
      name: form.name,
      price: Math.round(price),
      category: form.category,
      stock: form.stock === '' ? null : Number(form.stock),
      description: form.description,
      image_url: form.image_url,
      active: form.active,
    };
    setSaving(true);
    try {
      if (editing) {
        const r = await api(`/products/${editing.id}`, { method: 'PATCH', body: payload });
        setProducts((prev) => prev.map((p) => (p.id === editing.id ? r.product : p)));
      } else {
        const r = await api(`/shops/${shopId}/products`, { method: 'POST', body: payload });
        setProducts((prev) => [r.product, ...prev]);
      }
      setOpen(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(p) {
    try {
      const r = await api(`/products/${p.id}`, { method: 'PATCH', body: { active: !p.active } });
      setProducts((prev) => prev.map((x) => (x.id === p.id ? r.product : x)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(p) {
    if (!window.confirm(`Supprimer définitivement « ${p.name} » ? Cette action est irréversible.`)) return;
    setDeletingId(p.id);
    try {
      await api(`/products/${p.id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((x) => x.id !== p.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) return <PageLoader label="Chargement de vos produits…" />;

  const activeCount = products.filter((p) => p.active).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-clay-600">Catalogue</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">Produits</h1>
          <p className="mt-1 text-sm text-ink-500">
            {products.length} article{products.length > 1 ? 's' : ''} · {activeCount} en ligne
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={17} /> Ajouter un produit
        </button>
      </div>

      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">{error}</p>}

      {products.length > 2 && (
        <input
          className="input sm:max-w-xs"
          placeholder="Rechercher un produit…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Rechercher un produit"
        />
      )}

      {products.length === 0 ? (
        <EmptyState
          icon={Shirt}
          title="Votre catalogue est vide"
          description="Ajoutez votre premier article : une photo, un nom et un prix en FCFA suffisent pour commencer à vendre."
          action={
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <Plus size={16} /> Ajouter mon premier produit
            </button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState icon={Shirt} title="Aucun résultat" description={`Aucun produit ne correspond à « ${query} ».`} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {visible.map((p) => (
            <article key={p.id} className="card flex flex-col overflow-hidden">
              <div className="relative aspect-[4/5] bg-cream-100">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="grid h-full w-full place-items-center text-ink-300">
                    <Shirt size={30} />
                  </div>
                )}
                <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
                  {!p.active && <Badge tone="stone">Masqué</Badge>}
                  {typeof p.stock === 'number' && p.stock <= 0 && <Badge tone="rose">Rupture</Badge>}
                  {typeof p.stock === 'number' && p.stock > 0 && p.stock <= 3 && <Badge tone="amber">Plus que {p.stock}</Badge>}
                </div>
              </div>
              <div className="flex flex-1 flex-col p-3">
                {p.category && <p className="text-[10px] font-semibold uppercase tracking-wider text-clay-600">{p.category}</p>}
                <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug">{p.name}</h3>
                <p className="mt-1 font-semibold">{fcfa(p.price)}</p>
                <p className="mt-0.5 text-[11px] text-ink-400">
                  {p.stock === null || p.stock === undefined ? 'Stock illimité' : `Stock : ${p.stock}`}
                </p>
                <div className="mt-3 flex items-center gap-1.5 border-t border-ink-950/5 pt-2.5">
                  <button type="button" className="btn btn-ghost btn-sm flex-1 px-2" onClick={() => openEdit(p)}>
                    <Pencil size={14} /> Modifier
                  </button>
                  <button
                    type="button"
                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 hover:bg-cream-100 hover:text-ink-950"
                    onClick={() => toggleActive(p)}
                    aria-label={p.active ? 'Masquer le produit' : 'Afficher le produit'}
                    title={p.active ? 'Masquer de la boutique' : 'Afficher dans la boutique'}
                  >
                    {p.active ? <Eye size={15} /> : <EyeOff size={15} />}
                  </button>
                  <button
                    type="button"
                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 hover:bg-rose-50 hover:text-rose-600"
                    onClick={() => remove(p)}
                    disabled={deletingId === p.id}
                    aria-label="Supprimer le produit"
                    title="Supprimer"
                  >
                    {deletingId === p.id ? <Spinner size={15} /> : <Trash2 size={15} />}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Modifier le produit' : 'Nouveau produit'}
        footer={
          <div className="flex gap-2">
            <button type="button" className="btn btn-outline flex-1" onClick={() => setOpen(false)}>
              Annuler
            </button>
            <button type="submit" form="product-form" className="btn btn-primary flex-1" disabled={saving}>
              {saving ? <Spinner size={16} /> : null}
              {editing ? 'Enregistrer' : 'Ajouter le produit'}
            </button>
          </div>
        }
      >
        <form id="product-form" onSubmit={save} className="space-y-4">
          <ImageInput
            label="Photo du produit"
            value={form.image_url}
            onChange={(v) => setForm((f) => ({ ...f, image_url: v }))}
          />

          <div>
            <label className="label" htmlFor="p-name">Nom du produit</label>
            <input
              id="p-name"
              className="input"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex. : Robe wax « Douala »"
              maxLength={80}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="p-price">Prix (FCFA)</label>
              <input
                id="p-price"
                className="input"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value.replace(/[^\d]/g, '') }))}
                placeholder="22500"
                inputMode="numeric"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="p-stock">Stock (vide = illimité)</label>
              <input
                id="p-stock"
                className="input"
                value={form.stock}
                onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value.replace(/[^\d]/g, '') }))}
                placeholder="Ex. : 10"
                inputMode="numeric"
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="p-category">Catégorie</label>
            <input
              id="p-category"
              className="input"
              list="category-suggestions"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="Ex. : Robes"
              maxLength={40}
            />
            <datalist id="category-suggestions">
              {[...new Set([...categories, ...CATEGORY_SUGGESTIONS])].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="label" htmlFor="p-description">Description</label>
            <textarea
              id="p-description"
              className="input resize-none"
              rows={3}
              maxLength={600}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Matière, coupe, tailles disponibles, conseils d’entretien…"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              className="h-4 w-4 accent-clay-600"
              checked={form.active}
              onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
            />
            Visible dans ma boutique
          </label>

          {formError && <p className="field-error">{formError}</p>}
        </form>
      </Modal>
    </div>
  );
}
