# TinyBakery

Built with Agent Bera on BERAHOST from the prompt:

> Tiny test: a one-page site for a Nairobi bakery with a products resource (name, price) with list and create endpoints.

## API

- `GET /api/health`
- `GET /api/products`
- `POST /api/products`
- `GET /api/products/1`

## Run

```
npm install
npm start
```

The server listens on `process.env.PORT`. Data is stored in Postgres when DATABASE_URL is set, otherwise in memory (resetting on restart).
