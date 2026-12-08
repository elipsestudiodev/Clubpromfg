const express = require('express');
const db = require('./db');
const helmet = require('helmet');
const cors = require('cors');
const hpp = require('hpp');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const compression = require('compression');
const env = require('./config/env');
const { sanitize, csrfGuard, apiLimiter, notFound, errorHandler, requireAdmin } = require('./middleware');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // uploads are consumed by the frontend origin
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  })
);
app.use(cors({ origin: env.clientUrl || false, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }));
app.use(compression());
if (!env.isProd) app.use(morgan('dev'));
// Bulk import needs a bigger body: authenticate BEFORE parsing so anonymous clients can't send large payloads.
app.use('/api/admin/products/import', cookieParser(), requireAdmin, express.json({ limit: '5mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(hpp());
app.use(sanitize);

app.get('/health', (_req, res) => res.json({ ok: true, db: db.name }));
// Uploaded images (stored in the database). Content type was verified by magic bytes on upload.
app.get('/uploads/:id', async (req, res, next) => {
  try {
    const file = await db.uploads.get(req.params.id.replace(/\.(mp4|webm)$/i, ''));
    if (!file) return res.status(404).end();
    res.set({
      'Content-Type': file.contentType,
      'Content-Length': file.data.length,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Disposition': 'inline',
      'Accept-Ranges': 'bytes',
    });
    if (req.headers.range) {
      const ranges = req.range(file.data.length);
      if (ranges === -1) return res.status(416).set({ 'Content-Range': `bytes */${file.data.length}`, 'Content-Length': '0' }).end();
      if (ranges !== -2 && ranges.type === 'bytes' && ranges.length === 1) {
        const { start, end } = ranges[0];
        return res.status(206).set({ 'Content-Range': `bytes ${start}-${end}/${file.data.length}`, 'Content-Length': end - start + 1 }).end(file.data.subarray(start, end + 1));
      }
    }
    res.end(file.data);
  } catch (e) {
    next(e);
  }
});

app.use('/api', apiLimiter, csrfGuard);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/catalog-sync', require('./routes/catalogSync'));
app.use('/api', require('./routes/public'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
