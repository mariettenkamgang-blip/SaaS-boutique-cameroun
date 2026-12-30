import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Check,
  ImagePlus,
  Link2,
  MapPin,
  Menu,
  PackageCheck,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Logo } from '../components/ui.jsx';
import { fcfa } from '../lib/format.js';

const FEATURES = [
  {
    icon: Store,
    title: 'Une boutique à votre image',
    text: 'Logo, bannière, couleur de marque et description : votre vitrine a son propre caractère, prête en quelques minutes.',
  },
  {
    icon: ImagePlus,
    title: 'Vos articles avec photos, prix en FCFA et stock',
    text: 'Ajoutez vos robes, pagnes, chaussures ou sacs depuis votre téléphone. Les prix s’affichent directement en FCFA.',
  },
  {
    icon: Smartphone,
    title: 'Paiements Mobile Money',
    text: 'Vos clients règlent par MTN Mobile Money ou Orange Money, ou choisissent le paiement à la livraison.',
  },
  {
    icon: PackageCheck,
    title: 'Commandes suivies de bout en bout',
    text: 'Chaque commande arrive dans votre tableau de bord avec le client, la livraison et son statut de paiement.',
  },
  {
    icon: Truck,
    title: 'Livraison pensée pour le Cameroun',
    text: 'Définissez vos frais de livraison, le quartier et la ville du client : tout est indiqué sur la commande.',
  },
  {
    icon: BarChart3,
    title: 'Un tableau de bord qui parle clair',
    text: 'Chiffre d’affaires encaissé, panier moyen, meilleures ventes : vous voyez ce qui marche, sans jargon.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Créez votre boutique',
    text: 'Inscrivez-vous avec votre e-mail et le nom de votre maison. Votre adresse de boutique est générée automatiquement.',
  },
  {
    n: '02',
    title: 'Ajoutez vos articles',
    text: 'Téléversez une photo, indiquez le nom, le prix en FCFA et le stock. Vous pouvez tout modifier à tout moment.',
  },
  {
    n: '03',
    title: 'Partagez votre lien',
    text: 'Envoyez l’adresse de votre boutique sur WhatsApp, Instagram ou dans votre statut. Recevez les commandes et les paiements.',
  },
];

const FAQ = [
  {
    q: 'Mes clientes doivent-elles créer un compte pour commander ?',
    a: 'Non. Elles remplissent simplement leur nom, leur téléphone et leur lieu de livraison. La commande est enregistrée immédiatement.',
  },
  {
    q: 'Comment fonctionnent les paiements Mobile Money ?',
    a: 'Le client choisit MTN Mobile Money ou Orange Money au moment de la commande. Une demande de paiement est envoyée sur son téléphone via notre partenaire de paiement, puis la commande est confirmée dès validation.',
  },
  {
    q: 'Puis-je proposer le paiement à la livraison ?',
    a: 'Oui. Vos clients peuvent choisir de régler en espèces à la réception. Vous marquez ensuite la commande comme payée depuis votre tableau de bord.',
  },
  {
    q: 'Combien coûte Loryflow Fashion ?',
    a: 'La création de votre boutique et la mise en ligne de vos produits sont gratuites pendant le lancement. Seuls les frais habituels de l’opérateur Mobile Money s’appliquent sur les paiements encaissés.',
  },
];

export default function Landing() {
  const { user, config } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const demoSlug = config?.demo?.shop_slug || 'loryflow-demo';

  const navLinks = [
    { href: '#fonctionnalites', label: 'Fonctionnalités' },
    { href: '#etapes', label: 'Comment ça marche' },
    { href: '#tarifs', label: 'Tarifs' },
    { href: '#faq', label: 'Questions' },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-cream-50">
      <header className="sticky top-0 z-40 border-b border-ink-950/5 bg-cream-50/85 backdrop-blur-md">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="text-sm font-medium text-ink-700 transition hover:text-clay-600">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <Link to="/tableau-de-bord" className="btn btn-primary btn-sm">
                Mon tableau de bord <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link to="/connexion" className="btn btn-ghost btn-sm">
                  Se connecter
                </Link>
                <Link to="/inscription" className="btn btn-primary btn-sm">
                  Créer ma boutique
                </Link>
              </>
            )}
          </div>
          <button
            className="grid h-10 w-10 place-items-center rounded-full border border-ink-950/10 bg-white md:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Ouvrir le menu"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-ink-950/10 bg-cream-50 px-4 pb-5 pt-3 md:hidden">
            <div className="flex flex-col gap-1">
              {navLinks.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-white"
                >
                  {l.label}
                </a>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {user ? (
                <Link to="/tableau-de-bord" className="btn btn-primary col-span-2">
                  Mon tableau de bord
                </Link>
              ) : (
                <>
                  <Link to="/connexion" className="btn btn-outline">
                    Se connecter
                  </Link>
                  <Link to="/inscription" className="btn btn-primary">
                    Créer ma boutique
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="pointer-events-none absolute -right-40 top-[-8rem] h-[28rem] w-[28rem] rounded-full bg-clay-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -left-32 top-64 h-72 w-72 rounded-full bg-gold-100/70 blur-3xl" />
        <div className="container-page relative grid items-center gap-12 pb-16 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pb-24 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-clay-200 bg-clay-50 px-3.5 py-1.5 text-xs font-semibold text-clay-700">
              <Sparkles size={14} /> La SaaS e-commerce des boutiques de mode au Cameroun
            </span>
            <h1 className="mt-5 font-display text-[2.5rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Votre boutique de mode en ligne, <span className="text-clay-600">pensée pour le Cameroun.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-700 sm:text-lg">
              Loryflow Fashion donne aux créateurs et boutiquiers une vitrine élégante, des produits affichés en FCFA et des
              paiements Mobile Money. Sans développeur, sans complication.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/inscription" className="btn btn-primary btn-lg">
                Créer ma boutique gratuitement <ArrowRight size={18} />
              </Link>
              <Link to={`/boutique/${demoSlug}`} className="btn btn-outline btn-lg">
                Voir une boutique de démo
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-700">
              {['Prix en FCFA', 'MTN & Orange Money', 'Pensé mobile', 'Prêt en 5 minutes'].map((t) => (
                <li key={t} className="inline-flex items-center gap-2">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-moss-100 text-moss-700">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-sm sm:max-w-md lg:max-w-none">
            <div className="relative overflow-hidden rounded-[2rem] border border-ink-950/10 bg-white p-3 shadow-lift">
              <img src="/images/p1.svg" alt="Robe en wax présentée dans une boutique Loryflow Fashion" className="aspect-[4/5] w-full rounded-[1.5rem] object-cover" />
              <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-clay-600">Maison Lory</p>
                  <p className="font-display text-lg font-semibold leading-tight">Robe wax « Douala »</p>
                </div>
                <p className="text-lg font-bold">{fcfa(22500)}</p>
              </div>
            </div>
            <div className="absolute -left-3 top-10 hidden w-48 rounded-2xl border border-ink-950/10 bg-white p-3.5 shadow-card sm:block">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">Nouvelle commande</p>
              <p className="mt-0.5 text-sm font-bold">LF-8K2M4P</p>
              <p className="mt-2 text-xs text-ink-500">Aïcha · Douala</p>
              <p className="mt-1 text-base font-bold text-clay-600">{fcfa(24500)}</p>
            </div>
            <div className="absolute -bottom-6 -right-2 hidden w-56 rounded-2xl border border-ink-950/10 bg-ink-950 p-3.5 text-cream-50 shadow-lift sm:block">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-moss-600 text-white">
                  <Smartphone size={16} />
                </span>
                <div>
                  <p className="text-xs font-semibold">Paiement reçu</p>
                  <p className="text-[11px] text-cream-50/60">MTN Mobile Money</p>
                </div>
              </div>
              <p className="mt-3 text-xl font-bold">{fcfa(24500)}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Bandeau de réassurance */}
      <section className="border-y border-ink-950/10 bg-white">
        <div className="container-page grid gap-4 py-6 sm:grid-cols-3">
          {[
            { icon: ShieldCheck, title: 'Vos ventes, vos données', text: 'Votre boutique vous appartient. Rien n’est partagé avec d’autres commerçants.' },
            { icon: MapPin, title: 'Fait pour les villes camerounaises', text: 'Yaoundé, Douala, Bafoussam, Garoua… Vos clients commandent depuis partout.' },
            { icon: Smartphone, title: 'Un lien, un QR code mental', text: 'Un seul lien à partager sur WhatsApp, Instagram ou TikTok pour vendre.' },
          ].map((x) => (
            <div key={x.title} className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cream-100 text-clay-600">
                <x.icon size={19} />
              </span>
              <div>
                <p className="text-sm font-semibold">{x.title}</p>
                <p className="mt-0.5 text-sm text-ink-500">{x.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Fonctionnalités */}
      <section id="fonctionnalites" className="scroll-mt-20 py-16 sm:py-24">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-clay-600">Fonctionnalités</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-5xl">
              Tout ce qu’il faut pour vendre en ligne, sans superflu.
            </h2>
            <p className="mt-4 text-ink-700">
              Loryflow Fashion réunit votre vitrine, votre catalogue, vos commandes et vos encaissements Mobile Money dans un seule
              espace simple à utiliser depuis un téléphone.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="card p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-clay-50 text-clay-600">
                  <f.icon size={21} />
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold leading-snug">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Étapes */}
      <section id="etapes" className="scroll-mt-20 border-y border-ink-950/10 bg-ink-950 py-16 text-cream-50 sm:py-24">
        <div className="container-page">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-clay-200">Comment ça marche</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-5xl">De l’idée à la première vente en trois temps.</h2>
            </div>
            <Link to="/inscription" className="btn btn-accent btn-lg self-start md:self-auto">
              Commencer maintenant <ArrowRight size={18} />
            </Link>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-3xl border border-cream-50/10 bg-cream-50/5 p-6">
                <span className="font-display text-4xl font-semibold text-clay-500">{s.n}</span>
                <h3 className="mt-4 font-display text-2xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-cream-50/70">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tarifs */}
      <section id="tarifs" className="scroll-mt-20 py-16 sm:py-24">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-clay-600">Tarifs</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-5xl">Pendant le lancement, on ne prend pas de commission cachée.</h2>
            <p className="mt-4 text-ink-700">
              Créez votre boutique, publiez vos produits et partagez votre lien sans frais d’entrée. Vous ne payez que les frais habituels
              de votre opérateur Mobile Money sur les paiements reçus.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-ink-700">
              {['Boutique en ligne et adresse dédiée', 'Produits illimités avec photos et stock', 'Commandes et statuts de livraison', 'Paiements Mobile Money et à la livraison'].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-moss-100 text-moss-700">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative overflow-hidden rounded-[2rem] border border-ink-950/10 bg-white p-8 shadow-lift">
            <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-clay-50 blur-2xl" />
            <p className="relative text-xs font-semibold uppercase tracking-[0.24em] text-clay-600">Offre lancement</p>
            <div className="relative mt-3 flex items-end gap-2">
              <span className="font-display text-6xl font-semibold leading-none">0</span>
              <span className="pb-1 text-lg font-semibold text-ink-700">FCFA / mois</span>
            </div>
            <p className="relative mt-3 text-sm text-ink-500">
              Accès complet à Loryflow Fashion pour ouvrir votre boutique et recevoir vos premières commandes.
            </p>
            <Link to="/inscription" className="btn btn-primary btn-lg relative mt-6 w-full">
              Ouvrir ma boutique <ArrowRight size={18} />
            </Link>
            <p className="relative mt-3 text-center text-xs text-ink-400">Aucune carte bancaire demandée.</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-ink-950/10 bg-white py-16 sm:py-24">
        <div className="container-page max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-clay-600">Questions fréquentes</p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Vous vous demandez peut-être…</h2>
          <div className="mt-8 space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-ink-950/10 bg-cream-50 px-5 py-4 open:bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold sm:text-base">
                  {f.q}
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-ink-950/20 text-ink-500 transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-700">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Appel final */}
      <section className="py-16 sm:py-20">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-[2rem] bg-clay-600 px-6 py-12 text-center text-white sm:px-12 sm:py-16">
            <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-20 -right-10 h-64 w-64 rounded-full bg-ink-950/10" />
            <p className="relative text-xs font-semibold uppercase tracking-[0.24em] text-white/70">Prêt·e à vendre ?</p>
            <h2 className="relative mx-auto mt-3 max-w-2xl font-display text-3xl font-semibold tracking-tight sm:text-5xl">
              Votre première commande en ligne est à portée de lien.
            </h2>
            <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/inscription" className="btn btn-lg bg-white text-clay-700 hover:bg-cream-100">
                Créer ma boutique <ArrowRight size={18} />
              </Link>
              <Link to={`/boutique/${demoSlug}`} className="btn btn-lg border border-white/40 text-white hover:bg-white/10">
                Explorer la démo
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink-950/10 bg-white">
        <div className="container-page flex flex-col items-start justify-between gap-6 py-10 sm:flex-row sm:items-center">
          <div>
            <Logo />
            <p className="mt-2 max-w-sm text-sm text-ink-500">La plateforme des boutiques de mode au Cameroun. Produits en FCFA, paiements Mobile Money, commandes suivies.</p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-700">
            <Link to="/inscription" className="hover:text-clay-600">Créer ma boutique</Link>
            <Link to="/connexion" className="hover:text-clay-600">Se connecter</Link>
            <Link to={`/boutique/${demoSlug}`} className="hover:text-clay-600">Boutique de démo</Link>
          </div>
        </div>
        <div className="border-t border-ink-950/5 py-4 text-center text-xs text-ink-400">
          © {new Date().getFullYear()} Loryflow Fashion — Made in Cameroun, avec style.
        </div>
      </footer>
    </div>
  );
}
