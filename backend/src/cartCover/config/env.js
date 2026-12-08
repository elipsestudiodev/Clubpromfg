require('dotenv').config({ quiet: true });

// Accept "host.onrender.com" as well as "https://host.onrender.com"
const toUrl = (v) => (!v ? '' : /^https?:\/\//i.test(v) ? v.replace(/\/$/, '') : `https://${v.replace(/\/$/, '')}`);

// "https://api.example.com/api/" -> "https://api.example.com"
const apiOrigin = (v) => toUrl(v).replace(/\/+$/, '').replace(/\/api$/, '');

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  // mongodb (default) | mysql   — MySQL also works with MariaDB (e.g. XAMPP)
  dbClient: 'mysql',
  mongoUri: process.env.MONGODB_URI || '',
  mysqlUrl: process.env.MYSQL_URL || process.env.DATABASE_URL || '',
  // true for hosted MySQL that requires TLS (PlanetScale, Aiven, TiDB, Azure, ...)
  mysqlSsl: process.env.MYSQL_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  // Only needed if browsers call the API directly. The storefront proxies /api same-origin,
  // so in production this can stay empty (CORS then rejects every cross-origin browser call).
  clientUrl: toUrl(process.env.CLIENT_URL) || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000'),
  // Shared secret with the frontend proxy; lets it pass the real visitor IP for rate limiting.
  proxySecret: process.env.PROXY_SECRET || '',
  seedOnStart: process.env.CART_COVER_SEED_ON_START !== 'false',
  adminEmail: process.env.CART_COVER_ADMIN_EMAIL || process.env.ADMIN_EMAIL,
  adminPassword: process.env.CART_COVER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD,
  // Admin "Image Sync": pull product images from other stores that serve /api/catalog-sync/feed.
  // Each source's key must be identical to CATALOG_SYNC_KEY on that store's backend.
  // A source without a URL is hidden.
  catalogSync: {
    key: process.env.CATALOG_SYNC_KEY || '',
    sources: [
      {
        id: 'clubpro',
        name: process.env.CATALOG_SYNC_SOURCE_NAME || 'Club Pro',
        url: apiOrigin(process.env.CATALOG_SYNC_SOURCE_URL),
        key: process.env.CATALOG_SYNC_KEY || '',
      },
      {
        id: 'mfg',
        name: process.env.MFG_SYNC_SOURCE_NAME || 'ClubPro MFG',
        url: apiOrigin(process.env.MFG_API_URL),
        key: process.env.MFG_SYNC_KEY || process.env.CATALOG_SYNC_KEY || '',
      },
    ].filter((s) => s.url),
  },
};
env.isProd = env.nodeEnv === 'production';

if (!env.jwtSecret || env.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be set and at least 32 characters long');
}
if (env.dbClient === 'mysql' && !env.mysqlUrl) {
  throw new Error('MYSQL_URL is required when DB_CLIENT=mysql');
}
if (env.isProd && env.dbClient === 'mongodb' && !env.mongoUri) {
  throw new Error('MONGODB_URI is required in production');
}
// Is there a persistent database? (false only for the in-memory dev MongoDB)
env.persistentDb = env.dbClient === 'mysql' || !!env.mongoUri;
if (env.isProd && env.adminPassword && env.adminPassword.length < 10) {
  throw new Error('ADMIN_PASSWORD must be at least 10 characters');
}

module.exports = env;
