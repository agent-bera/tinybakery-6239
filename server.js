const express = require('express');
const path = require('path');
const store = require('./lib/store');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PRODUCT_SEED = [
  { name: 'Chocolate Cake', price: 2500 },
  { name: 'Croissant', price: 350 },
  { name: 'Brownie', price: 450 }
];

const products = store.collection('products');

async function start() {
  await products.init(PRODUCT_SEED);

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/products', async (req, res) => {
    try {
      const items = await products.list();
      res.json(items);
    } catch (e) {
      res.status(500).json({ error: 'internal error' });
    }
  });

  app.post('/api/products', async (req, res) => {
    try {
      const item = await products.create(req.body);
      res.status(201).json(item);
    } catch (e) {
      res.status(500).json({ error: 'internal error' });
    }
  });

  app.get('/api/products/:id', async (req, res) => {
    try {
      const item = await products.get(Number(req.params.id));
      if (!item) {
        return res.status(404).json({ error: 'Product not found' });
      }
      res.json(item);
    } catch (e) {
      res.status(500).json({ error: 'internal error' });
    }
  });

  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: 'Unknown endpoint' });
  });

  app.use((err, req, res, next) => {
    res.status(500).json({ error: 'internal error' });
  });

  app.listen(process.env.PORT || 3000, () => {
    console.log(`App listening on port ${process.env.PORT || 3000}`);
  });
}

start().catch(err => {
  console.error(err);
  process.exit(1);
});

module.exports = app;

// Safety net added by Agent Bera: a throwing handler must not kill the app.
process.on('unhandledRejection', (e) => { console.error('[unhandledRejection]', e && e.message); });
