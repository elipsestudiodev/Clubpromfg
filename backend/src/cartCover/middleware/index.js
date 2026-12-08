const jwt = require('jsonwebtoken');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const env = require('../config/env');
const db = require('../db');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Validate req.body / req.query with a zod schema; replaces req.body with the parsed (stripped) value. */
const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return next(
        new HttpError(
          400,
          'Validation failed',
          result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        )
      );
    }
    if (source === 'body') req.body = result.data;
    else req.validated = result.data;
    next();
  };

/** Remove Mongo operator injection ($ keys / dotted keys) from body & params in place. */
function stripKeys(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) delete obj[key];
    else stripKeys(obj[key]);
  }
}
const sanitize = (req, _res, next) => {
  stripKeys(req.body);
  stripKeys(req.params);
  next();
};

/** CSRF defence for cookie auth: state-changing requests must carry a custom header (forces CORS preflight). */
const csrfGuard = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'cartcovers') return next(new HttpError(403, 'Forbidden'));
  next();
};

const COOKIE_NAME = 'cc_admin';
const cookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'lax',
  path: '/',
  maxAge: 8 * 60 * 60 * 1000,
};
const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

const requireAdmin = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) throw new HttpError(401, 'Authentication required');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Session expired');
  }
  const user = await db.users.findById(String(payload.sub));
  if (!user || user.role !== 'admin') throw new HttpError(401, 'Authentication required');
  // a password change signs out every session created before it
  if (user.passwordChangedAt && payload.iat * 1000 < new Date(user.passwordChangedAt).getTime()) throw new HttpError(401, 'Session expired');
  req.user = { id: String(user._id), name: user.name, email: user.email, role: user.role };
  next();
});

/**
 * Visitor IP. Requests arrive through the Next.js proxy, so req.ip is the proxy's address.
 * The proxy forwards the real visitor IP in x-cc-client-ip, signed with a shared secret;
 * we only trust it when the secret matches (constant-time compare).
 */
const crypto = require('crypto');
function clientIp(req) {
  const key = req.get('x-cc-proxy-key');
  const ip = req.get('x-cc-client-ip');
  if (env.proxySecret && key && ip && key.length === env.proxySecret.length &&
      crypto.timingSafeEqual(Buffer.from(key), Buffer.from(env.proxySecret)) && /^[\da-f:.]{2,45}$/i.test(ip)) {
    return ip;
  }
  return req.ip;
}

const mkLimiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: message },
    keyGenerator: (req) => ipKeyGenerator(clientIp(req)),
  });

const apiLimiter = mkLimiter(15 * 60 * 1000, 600, 'Too many requests, please try again later.');
const authLimiter = mkLimiter(15 * 60 * 1000, 10, 'Too many login attempts, please try again later.');
const formLimiter = mkLimiter(60 * 60 * 1000, 20, 'Too many submissions, please try again later.');

const notFound = (_req, _res, next) => next(new HttpError(404, 'Not found'));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message;
  if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid identifier';
  } else if (err.code === 11000 || err.name === 'SequelizeUniqueConstraintError') {
    status = 409;
    message = 'A record with that value already exists';
  } else if (err.name === 'ValidationError' || err.name === 'SequelizeValidationError') {
    status = 400;
    message = 'Validation failed';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Payload too large';
  }
  if (status >= 500 && !err.expose) {
    console.error(err);
    message = 'Internal server error';
  }
  res.status(status).json({ error: message, details: err.details });
};

module.exports = {
  clientIp,
  HttpError,
  asyncHandler,
  validate,
  sanitize,
  csrfGuard,
  requireAdmin,
  signToken,
  cookieOptions,
  COOKIE_NAME,
  apiLimiter,
  authLimiter,
  formLimiter,
  notFound,
  errorHandler,
};
