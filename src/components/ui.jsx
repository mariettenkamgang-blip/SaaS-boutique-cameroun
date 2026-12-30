import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Upload, Link2, Trash2, Loader2, ImageOff } from 'lucide-react';
import { fileToDataUrl } from '../lib/image.js';

export function Logo({ light = false, compact = false, to = '/' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5" aria-label="Loryflow Fashion — accueil">
      <span
        className={`grid h-9 w-9 place-items-center rounded-xl font-display text-lg font-semibold ${
          light ? 'bg-cream-50 text-clay-700' : 'bg-ink-950 text-cream-50'
        }`}
      >
        L
      </span>
      {!compact && (
        <span className="leading-none">
          <span className={`block font-display text-lg font-semibold tracking-tight ${light ? 'text-cream-50' : 'text-ink-950'}`}>
            Loryflow
          </span>
          <span className={`block text-[10px] font-semibold uppercase tracking-[0.24em] ${light ? 'text-cream-50/60' : 'text-clay-600'}`}>
            Fashion
          </span>
        </span>
      )}
    </Link>
  );
}

const TONES = {
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  sky: 'bg-sky-50 text-sky-800 border-sky-200',
  violet: 'bg-violet-50 text-violet-800 border-violet-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  stone: 'bg-stone-100 text-stone-700 border-stone-200',
  clay: 'bg-clay-50 text-clay-700 border-clay-200',
  moss: 'bg-moss-50 text-moss-700 border-moss-100',
};

export function Badge({ tone = 'stone', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TONES[tone] || TONES.stone} ${className}`}
    >
      {children}
    </span>
  );
}

export function Spinner({ className = '' }) {
  return <Loader2 className={`animate-spin ${className}`} size={22} aria-hidden="true" />;
}

export function PageLoader({ label = 'Chargement…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-ink-500">
      <Spinner className="text-clay-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = ImageOff, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-ink-950/15 bg-white/60 px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-cream-100 text-ink-500">
        <Icon size={22} />
      </span>
      <div>
        <p className="font-display text-lg font-semibold">{title}</p>
        {description && <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open || !onClose) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;
  const sizes = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <button className="absolute inset-0 cursor-default bg-ink-950/50 backdrop-blur-sm" onClick={onClose} aria-label="Fermer la fenêtre" />
      <div
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-cream-50 shadow-lift animate-sheet-up sm:rounded-3xl sm:animate-rise ${sizes[size]}`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-ink-950/10 bg-white px-5 py-4">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-ink-500 transition hover:bg-ink-950/5" aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="safe-bottom border-t border-ink-950/10 bg-white px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function ImageInput({ value, onChange, label = 'Image', hint = 'PNG, JPG ou WebP — redimensionnée automatiquement', aspect = 'aspect-[4/5]' }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showUrl, setShowUrl] = useState(false);
  const [url, setUrl] = useState('');

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const out = await fileToDataUrl(file);
      onChange(out);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function applyUrl() {
    const v = url.trim();
    if (!/^https?:\/\/[^\s"'<>]+$/i.test(v)) {
      setError('URL invalide : elle doit commencer par http(s)://');
      return;
    }
    setError('');
    onChange(v);
    setShowUrl(false);
    setUrl('');
  }

  return (
    <div>
      <span className="label">{label}</span>
      {value ? (
        <div className="flex items-start gap-3">
          <div className={`w-28 shrink-0 overflow-hidden rounded-xl border border-ink-950/10 bg-cream-100 ${aspect}`}>
            <img src={value} alt="" className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => inputRef.current?.click()}>
              <Upload size={14} /> Remplacer
            </button>
            <button type="button" className="btn btn-ghost btn-sm text-rose-600" onClick={() => onChange('')}>
              <Trash2 size={14} /> Retirer
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-ink-950/20 bg-white px-4 py-5 text-xs text-ink-500 transition hover:border-clay-500 hover:text-clay-700"
          >
            {busy ? <Spinner size={18} /> : <Upload size={18} />}
            <span className="font-semibold text-ink-700">{busy ? 'Traitement…' : 'Téléverser une image'}</span>
            <span>{hint}</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => setShowUrl((v) => !v)}>
            <Link2 size={14} /> Utiliser une URL d'image
          </button>
          {showUrl && (
            <div className="flex gap-2">
              <input className="input" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
              <button type="button" className="btn btn-outline btn-sm" onClick={applyUrl}>
                OK
              </button>
            </div>
          )}
        </div>
      )}
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
