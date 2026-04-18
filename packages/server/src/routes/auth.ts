import crypto from 'crypto';
import { Router } from 'express';
import { eq, or } from 'drizzle-orm';
import { Resend } from 'resend';
import { db } from '../db/index.js';
import { users, passwordResetTokens, trips, tripMembers } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../validators/authSchemas.js';
import {
  hashPassword,
  comparePassword,
  generateToken,
  verifyToken,
  getCookieOptions,
  getClearCookieOptions,
  COOKIE_NAME,
} from '../services/auth.js';

const router = Router();

// POST /api/auth/register
router.post('/register', validateRequest(registerSchema), async (req, res) => {
  const { username, email, password } = req.body as {
    username: string;
    email: string;
    password: string;
  };

  const existing = db
    .select()
    .from(users)
    .where(or(eq(users.username, username), eq(users.email, email)))
    .get();

  if (existing) {
    if (existing.username === username) {
      res.status(409).json({ error: 'Username already exists' });
      return;
    }
    res.status(409).json({ error: 'Email already exists' });
    return;
  }

  const now = Math.floor(Date.now() / 1000);
  const passwordHash = await hashPassword(password);
  const user = db
    .insert(users)
    .values({ username, email, passwordHash, createdAt: now, updatedAt: now })
    .returning()
    .get();

  const token = generateToken(user.id);
  res.cookie(COOKIE_NAME, token, getCookieOptions());
  res.status(201).json({
    data: { user: { id: user.id, username: user.username, email: user.email, createdAt: user.createdAt } },
  });

  // Send welcome email (fire-and-forget — don't delay registration response)
  if (process.env.RESEND_API_KEY) {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

    resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'PackLight <onboarding@resend.dev>',
      to: email,
      subject: 'Welcome to PackLight!',
      html: [
        `<h2>Welcome to PackLight, ${user.username}!</h2>`,
        `<p>Your account is ready. Here's what you can do:</p>`,
        `<ul>`,
        `<li>Create trips and organize packing lists with drag-and-drop sections</li>`,
        `<li>Build a personal gear catalog and track weights</li>`,
        `<li>Get weather forecasts for your destinations</li>`,
        `<li>Share trip lists with friends — no account required to view</li>`,
        `</ul>`,
        `<p><a href="${clientUrl}/trips">Start packing</a></p>`,
      ].join(''),
    }).catch((err) => {
      console.error('[Register] Failed to send welcome email:', err);
    });
  } else if (process.env.NODE_ENV !== 'production') {
    console.log(`[Register] Welcome email would be sent to ${email} (RESEND_API_KEY not set)`);
  }
});

// POST /api/auth/login
router.post('/login', validateRequest(loginSchema), async (req, res) => {
  const { username, password } = req.body as { username: string; password: string };

  const user = db.select().from(users).where(eq(users.username, username)).get();
  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const match = await comparePassword(password, user.passwordHash);
  if (!match) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = generateToken(user.id);
  res.cookie(COOKIE_NAME, token, getCookieOptions());
  res.json({
    data: { user: { id: user.id, username: user.username, email: user.email, createdAt: user.createdAt } },
  });
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, getClearCookieOptions());
  res.json({ data: { message: 'Logged out' } });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const user = db.select().from(users).where(eq(users.id, req.userId!)).get();
  if (!user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  res.json({
    data: { user: { id: user.id, username: user.username, email: user.email, createdAt: user.createdAt } },
  });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', validateRequest(forgotPasswordSchema), async (req, res) => {
  const { email } = req.body as { email: string };

  const user = db.select().from(users).where(eq(users.email, email)).get();

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60; // 1 hour

    // Remove any existing unused tokens for this user
    db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id)).run();

    db.insert(passwordResetTokens)
      .values({ userId: user.id, tokenHash, expiresAt })
      .run();

    // Log reset link in development for testing
    if (process.env.NODE_ENV !== 'production') {
      const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      console.log(`[ForgotPassword] Reset link: ${clientUrl}/reset-password/${rawToken}`);
    }

    // Send email via Resend
    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      const resetLink = `${clientUrl}/reset-password/${rawToken}`;

      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || 'PackLight <onboarding@resend.dev>',
        to: email,
        subject: 'Reset your PackLight password',
        html: `<p>Click the link below to reset your password. This link expires in 1 hour.</p><p><a href="${resetLink}">${resetLink}</a></p>`,
      }).catch((err) => {
        console.error('[ForgotPassword] Failed to send email:', err);
      });
    } else {
      console.log('[ForgotPassword] RESEND_API_KEY not set, skipping email send');
    }
  }

  // Always return 200 to prevent email enumeration
  res.json({ data: { message: 'If that email exists, a reset link has been sent.' } });
});

// POST /api/auth/reset-password
router.post('/reset-password', validateRequest(resetPasswordSchema), async (req, res) => {
  const { token: rawToken, newPassword } = req.body as { token: string; newPassword: string };

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const now = Math.floor(Date.now() / 1000);

  const record = db
    .select()
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.tokenHash, tokenHash))
    .get();

  if (!record || record.usedAt || record.expiresAt < now) {
    res.status(400).json({ error: 'Invalid or expired reset token' });
    return;
  }

  const passwordHash = await hashPassword(newPassword);

  db.update(users).set({ passwordHash, updatedAt: now }).where(eq(users.id, record.userId)).run();
  db.update(passwordResetTokens).set({ usedAt: now }).where(eq(passwordResetTokens.id, record.id)).run();

  res.json({ data: { message: 'Password reset successfully' } });
});

// DELETE /api/auth/account
router.delete('/account', requireAuth, (_req, res) => {
  const userId = _req.userId!;

  // Capture email before deletion for the notification email
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  const userEmail = user?.email;

  // Delete trips owned by this user first — trips.createdByUserId FK lacks ON DELETE CASCADE,
  // so deleting the user directly would violate the constraint. Deleting trips cascades to
  // packing_lists, list_sections, list_items, and trip_members via their own cascade rules.
  const userTripIds = db
    .select({ id: trips.id })
    .from(trips)
    .where(eq(trips.createdByUserId, userId))
    .all()
    .map((t) => t.id);

  for (const tripId of userTripIds) {
    db.delete(trips).where(eq(trips.id, tripId)).run();
  }

  db.delete(users).where(eq(users.id, userId)).run();
  res.clearCookie(COOKIE_NAME, getClearCookieOptions());
  res.json({ data: { message: 'Account deleted' } });

  // Send account deletion notification email (fire-and-forget)
  if (userEmail && process.env.RESEND_API_KEY) {
    const resend = new Resend(process.env.RESEND_API_KEY);

    resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'PackLight <onboarding@resend.dev>',
      to: userEmail,
      subject: 'Your PackLight account has been deleted',
      html: [
        `<h2>Account deleted</h2>`,
        `<p>Your PackLight account and all associated data (trips, packing lists, items, and API keys) have been permanently deleted.</p>`,
        `<p>If you did not request this deletion, please contact us immediately.</p>`,
        `<p>You're always welcome to create a new account at any time.</p>`,
      ].join(''),
    }).catch((err) => {
      console.error('[DeleteAccount] Failed to send notification email:', err);
    });
  } else if (process.env.NODE_ENV !== 'production') {
    console.log(`[DeleteAccount] Deletion notification would be sent to ${userEmail} (RESEND_API_KEY not set)`);
  }
});

export { router as authRouter };
