import { Link } from 'react-router-dom';
import { Home, SearchX } from 'lucide-react';
import { Logo } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-cream-50 px-4 text-center">
      <Logo />
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-clay-50 text-clay-600">
        <SearchX size={30} />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-clay-600">Erreur 404</p>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Page introuvable</h1>
        <p className="mt-2 max-w-md text-sm text-ink-500">
          La page que vous cherchez n'existe pas ou a été déplacée. Vérifiez l'adresse ou revenez à l'accueil.
        </p>
      </div>
      <Link to="/" className="btn btn-primary">
        <Home size={16} /> Retour à l'accueil
      </Link>
    </div>
  );
}
