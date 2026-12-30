import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { Store } from './store.js';
import { seedDemo } from './seed.js';
import { paymentConfig } from './payments.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const dbPath = process.env.DB_PATH || path.join(root, 'data', 'loryflow.json');
const store = new Store(dbPath);
seedDemo(store);

const app = createApp({ store, distDir: path.join(root, 'dist') });
const port = Number(process.env.PORT) || 3000;

app.listen(port, '0.0.0.0', () => {
  const cfg = paymentConfig();
  console.log(`Loryflow Fashion à l'écoute sur http://0.0.0.0:${port}`);
  console.log(
    cfg.live
      ? `Mobile Money : Campay actif (environnement ${cfg.env}).`
      : 'Mobile Money : mode démonstration (CAMPAY_USERNAME / CAMPAY_PASSWORD non configurés).'
  );
});
