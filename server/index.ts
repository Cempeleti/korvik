import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCachedCatalog, refreshCatalog } from './syncPrices';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/catalog', async (_req, res) => {
  try {
    let catalog = await readCachedCatalog();
    if (!catalog) {
      catalog = await refreshCatalog();
    }
    res.json(catalog);
  } catch (err) {
    res.status(500).json({ error: 'Не удалось загрузить каталог цен', details: String(err) });
  }
});

app.post('/api/catalog/refresh', async (_req, res) => {
  try {
    const catalog = await refreshCatalog();
    res.json(catalog);
  } catch (err) {
    const cached = await readCachedCatalog();
    if (cached) {
      res.status(200).json(cached);
      return;
    }
    res.status(500).json({ error: 'Не удалось обновить цены магазинов', details: String(err) });
  }
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Korvik API server running on http://localhost:${PORT}`);
});
