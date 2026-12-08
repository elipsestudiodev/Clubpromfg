const express = require('express');
const { z } = require('zod');
const bcrypt = require('bcryptjs');
const db = require('../db');
const {
  asyncHandler, validate, HttpError, signToken, cookieOptions, COOKIE_NAME, authLimiter, requireAdmin,
} = require('../middleware');

const router = express.Router();
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

router.post(
  '/login',
  authLimiter,
  validate(z.object({ email: z.string().trim().email().max(200), password: z.string().min(1).max(200) })),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await db.users.findByEmail(email);
    const fail = () => new HttpError(401, 'Invalid email or password');
    if (!user) throw fail();
    if (user.lockUntil && new Date(user.lockUntil) > new Date()) throw new HttpError(423, 'Account temporarily locked. Try again later.');
    if (!(await db.checkPassword(user, password))) {
      const attempts = (user.loginAttempts || 0) + 1;
      await db.users.update(
        user._id,
        attempts >= MAX_ATTEMPTS ? { loginAttempts: 0, lockUntil: new Date(Date.now() + LOCK_MS) } : { loginAttempts: attempts }
      );
      throw fail();
    }
    await db.users.update(user._id, { loginAttempts: 0, lockUntil: null });
    res.cookie(COOKIE_NAME, signToken(user), cookieOptions);
    res.json({ user: { id: String(user._id), name: user.name, email: user.email } });
  })
);

router.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: undefined });
  res.json({ ok: true });
});

router.get('/me', requireAdmin, (req, res) => {
  res.json({ user: { id: req.user.id, name: req.user.name, email: req.user.email } });
});

// Logged-in admin updates their own name, email (login) and/or password. Always requires the current password.
router.put(
  '/account',
  requireAdmin,
  authLimiter,
  validate(z.object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    email: z.string().trim().toLowerCase().email('Enter a valid email').max(200),
    currentPassword: z.string().min(1, 'Enter your current password').max(200),
    newPassword: z.union([z.literal(''), z.string().min(10, 'New password must be at least 10 characters').max(200)]).default(''),
  }).strict()),
  asyncHandler(async (req, res) => {
    const { name, email, currentPassword, newPassword } = req.body;
    const user = await db.users.findByEmail(req.user.email);
    if (!user || !(await db.checkPassword(user, currentPassword))) {
      throw new HttpError(400, 'Validation failed', [{ path: 'currentPassword', message: 'Current password is incorrect' }]);
    }
    if (email !== user.email) {
      const taken = await db.users.findByEmail(email);
      if (taken && String(taken._id) !== String(user._id)) {
        throw new HttpError(409, 'Validation failed', [{ path: 'email', message: 'This email is already used by another account' }]);
      }
    }
    const patch = { name, email };
    if (newPassword) {
      patch.password = await bcrypt.hash(newPassword, 12);
      // 1s back-dated so the fresh cookie below (iat has 1s precision) stays valid while older sessions are signed out
      patch.passwordChangedAt = new Date(Date.now() - 1000);
    }
    await db.users.update(user._id, patch);
    res.cookie(COOKIE_NAME, signToken(user), cookieOptions);
    res.json({ user: { id: String(user._id), name, email }, passwordChanged: !!newPassword });
  })
);

module.exports = router;
