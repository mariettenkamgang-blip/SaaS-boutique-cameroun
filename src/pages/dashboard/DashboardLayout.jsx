import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  LogOut,
  Plus,
  ReceiptText,
  Shirt,
  Smartphone,
  Store,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Logo, Modal, Spinner } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';

const NAV = [
  { to: '', label: 'Vue d’ensemble', short: 'Accueil', icon: LayoutDashboard, end: true },
  { to: 'produits', label: 'Produits', short: 'Produits', icon: Shirt },
  { to: 'commandes', label: 'Commandes', short: 'Commandes', icon: ReceiptText },
  { to: 'boutique', label: 'Ma boutique', short: 'Boutique', icon: Store },
  { to: 'paiements', label: 'Paiements', short: 'Paiements', icon: Smartphone },
];

function initials(name) {
  return String(name || 'L')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export default function DashboardLayout() {
  const { user, shops, shop, shopId, setShopId, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  async function createShop(e) {
    e.preventDefault();
    setError('');
    if (newName.trim().length < 2) {
      setError('Le nom de la boutique est requis (2 caractères minimum).');
      return;
    }
    setBusy(true);
    try {
      const r = await api('/shops', { method: 'POST', body: { name: newName, city: newCity } });
      await refresh();
      setShopId(r.shop.id);
      setNewOpen(false);
      setNewName('');
      setNewCity('');
      navigate('/tableau-de-bord');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const pending = shop?.pending_orders || 0;

  return (
    <div className="min-h-screen bg-cream-50">
      {/* Barre latérale (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-ink-950/10 bg-white lg:flex">
        <div className="px-5 pb-2 pt-5">
          <Logo />
        </div>
        <div className="px-4 pt-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-400">Boutique active</span>
          {shops.length > 1 ? (
            <select className="input mt-1.5 py-2 text-sm" value={shopId || ''} onChange={(e) => setShopId(e.target.value)} aria-label="Choisir la boutique">
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-ink-950/10 bg-cream-50 px-3 py-2.5">
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold text-white"
                style={{ background: shop?.theme_color || '#C1440E' }}
              >
                {(shop?.name || 'L').slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate text-sm font-semibold">{shop?.name}</span>
            </div>
          )}
          <button type="button" onClick={() => setNewOpen(true)} className="btn btn-ghost btn-sm mt-1.5 w-full justify-start text-ink-500">
            <Plus size={15} /> Créer une autre boutique
          </button>
        </div>

        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-ink-950 text-cream-50' : 'text-ink-700 hover:bg-cream-100'
                }`
              }
            >
              <item.icon size={18} />
              <span className="flex-1">{item.label}</span>
              {item.to === 'commandes' && pending > 0 && (
                <span className="rounded-full bg-clay-600 px-2 py-0.5 text-[11px] font-bold text-white">{pending}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-ink-950/10 p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-clay-600 text-xs font-bold text-white">
              {initials(user?.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-xs text-ink-500">{user?.email}</p>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm w-full" onClick={handleLogout}>
            <LogOut size={14} /> Se déconnecter
          </button>
        </div>
      </aside>

      {/* En-tête mobile */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-ink-950/10 bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden">
        <Logo compact />
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold text-white"
            style={{ background: shop?.theme_color || '#C1440E' }}
          >
            {(shop?.name || 'L').slice(0, 1).toUpperCase()}
          </span>
          <span className="truncate text-sm font-semibold">{shop?.name}</span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ink-950/10 text-ink-600"
          aria-label="Se déconnecter"
        >
          <LogOut size={16} />
        </button>
      </header>

      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8">
          {shop ? (
            <Outlet />
          ) : (
            <div className="card p-8 text-center">
              <p className="font-display text-2xl font-semibold">Créez votre première boutique</p>
              <p className="mt-2 text-sm text-ink-500">Donnez-lui un nom et ouvrez votre vitrine en ligne.</p>
              <button type="button" className="btn btn-primary mt-5" onClick={() => setNewOpen(true)}>
                <Plus size={16} /> Créer ma boutique
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Navigation basse (mobile) */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink-950/10 bg-white/95 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[10px] font-semibold ${
                  isActive ? 'text-clay-600' : 'text-ink-500'
                }`
              }
            >
              <item.icon size={20} />
              {item.short}
              {item.to === 'commandes' && pending > 0 && (
                <span className="absolute right-[18%] top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-clay-600 px-1 text-[9px] font-bold text-white">
                  {pending}
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Nouvelle boutique" size="sm">
        <form onSubmit={createShop} className="space-y-4">
          <div>
            <label className="label" htmlFor="new-shop-name">Nom de la boutique</label>
            <input
              id="new-shop-name"
              className="input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex. : Atelier Ngo&Co"
              required
              autoFocus
            />
          </div>
          <div>
            <label className="label" htmlFor="new-shop-city">Ville</label>
            <input
              id="new-shop-city"
              className="input"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              placeholder="Ex. : Yaoundé"
            />
          </div>
          {error && <p className="field-error">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn btn-outline flex-1" onClick={() => setNewOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary flex-1" disabled={busy}>
              {busy ? <Spinner size={16} /> : <Plus size={16} />} Créer la boutique
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
