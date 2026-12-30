import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Logo, Spinner } from '../components/ui.jsx';

const PERKS = [
  'Boutique en ligne à votre image, prête en quelques minutes',
  'Produits avec photos, prix en FCFA et stock',
  'Commandes suivies et paiements Mobile Money',
  'Aucune carte bancaire demandée',
];

export default function Auth({ mode }) {
  const isLogin = mode === 'login';
  const navigate = useNavigate();
  const { login, register, user, loading, config } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', shopName: '', city: '', phone: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/tableau-de-bord" replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isLogin) {
        await login({ email: form.email, password: form.password });
      } else {
        await register({
          name: form.name,
          email: form.email,
          password: form.password,
          shopName: form.shopName,
          city: form.city,
          phone: form.phone,
        });
      }
      navigate('/tableau-de-bord');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function loginDemo() {
    if (!config?.demo) return;
    setError('');
    setBusy(true);
    try {
      await login({ email: config.demo.email, password: config.demo.password });
      navigate('/tableau-de-bord');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-cream-50 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="flex flex-col px-4 py-6 sm:px-8 lg:px-14 lg:py-10">
        <div className="flex items-center justify-between">
          <Logo />
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-950">
            <ArrowLeft size={15} /> Accueil
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            {isLogin ? 'Bon retour parmi nous' : 'Ouvrez votre boutique'}
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            {isLogin
              ? 'Connectez-vous pour retrouver vos produits, vos commandes et vos paiements.'
              : 'Quelques informations suffisent pour créer votre espace et votre vitrine en ligne.'}
          </p>

          {error && (
            <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {!isLogin && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="name">Nom complet</label>
                  <input id="name" className="input" value={form.name} onChange={set('name')} placeholder="Ex. : Mariette Nkamgang" autoComplete="name" required />
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="shopName">Nom de la boutique</label>
                  <input id="shopName" className="input" value={form.shopName} onChange={set('shopName')} placeholder="Ex. : Maison Lory" required />
                </div>
                <div>
                  <label className="label" htmlFor="city">Ville</label>
                  <input id="city" className="input" value={form.city} onChange={set('city')} placeholder="Ex. : Douala" />
                </div>
                <div>
                  <label className="label" htmlFor="phone">Téléphone (optionnel)</label>
                  <input id="phone" className="input" value={form.phone} onChange={set('phone')} placeholder="6 90 00 00 00" inputMode="tel" autoComplete="tel" />
                </div>
              </div>
            )}

            <div>
              <label className="label" htmlFor="email">Adresse e-mail</label>
              <input id="email" type="email" className="input" value={form.email} onChange={set('email')} placeholder="vous@exemple.cm" autoComplete="email" required />
            </div>

            <div>
              <label className="label" htmlFor="password">Mot de passe</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPwd ? 'text' : 'password'}
                  className="input pr-11"
                  value={form.password}
                  onChange={set('password')}
                  placeholder={isLogin ? 'Votre mot de passe' : '6 caractères minimum'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-400 hover:bg-cream-100 hover:text-ink-700"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg w-full" disabled={busy}>
              {busy ? <Spinner size={18} /> : null}
              {busy ? 'Un instant…' : isLogin ? 'Se connecter' : 'Créer ma boutique'}
              {!busy && <ArrowRight size={18} />}
            </button>
          </form>

          {isLogin && config?.demo && (
            <div className="mt-5 rounded-2xl border border-clay-200 bg-clay-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-clay-700">
                <Sparkles size={15} /> Envie de découvrir sans créer de compte ?
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-700">
                Utilisez la boutique de démonstration « Maison Lory », déjà remplie de produits et de commandes.
              </p>
              <button type="button" className="btn btn-outline btn-sm mt-3 bg-white" onClick={loginDemo} disabled={busy}>
                Se connecter au compte démo
              </button>
            </div>
          )}

          <p className="mt-6 text-center text-sm text-ink-500">
            {isLogin ? (
              <>
                Pas encore de boutique ?{' '}
                <Link to="/inscription" className="font-semibold text-clay-600 hover:underline">
                  Créer ma boutique
                </Link>
              </>
            ) : (
              <>
                Vous avez déjà un compte ?{' '}
                <Link to="/connexion" className="font-semibold text-clay-600 hover:underline">
                  Se connecter
                </Link>
              </>
            )}
          </p>
        </div>

        <p className="text-center text-xs text-ink-400 lg:text-left">© {new Date().getFullYear()} Loryflow Fashion — Cameroun</p>
      </div>

      {/* Panneau visuel (desktop) */}
      <div className="relative hidden overflow-hidden bg-ink-950 lg:block">
        <img src="/images/p3.svg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/70 to-ink-950/30" />
        <div className="relative flex h-full flex-col justify-between p-12 text-cream-50">
          <blockquote className="max-w-md">
            <p className="font-display text-3xl font-semibold leading-snug">
              « Avant, je vendais uniquement par WhatsApp. Aujourd’hui, mes clientes commandent et paient d’elles-mêmes, même la nuit. »
            </p>
            <footer className="mt-5 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-clay-600 font-display text-lg font-semibold">M</span>
              <div>
                <p className="text-sm font-semibold">Maison Lory</p>
                <p className="text-xs text-cream-50/60">Boutique de mode · Douala</p>
              </div>
            </footer>
          </blockquote>
          <ul className="space-y-3">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-sm text-cream-50/85">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-clay-600 text-white">
                  <Check size={13} strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
