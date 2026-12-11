import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import nodemailer from 'nodemailer';
import {getApp, getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';

type NotificationEventType =
  | 'signin'
  | 'signup'
  | 'card_exported'
  | 'card_printed';

interface NotificationRequestBody {
  eventType?: unknown;
  displayName?: unknown;
  cardId?: unknown;
  cardTitle?: unknown;
  companyName?: unknown;
  exportFormat?: unknown;
  dimensionLabel?: unknown;
}

const VALID_EVENTS = new Set<NotificationEventType>([
  'signin',
  'signup',
  'card_exported',
  'card_printed',
]);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
      projectId?: string;
    };
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      return raw.projectId;
    }
    return null;
  } catch {
    return null;
  }
}

const firebaseProjectId = loadFirebaseProjectId();
const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({projectId: firebaseProjectId})
  : null;

function cleanLine(value: unknown, maxLength = 120): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F\r\n]/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// In-memory sliding-window rate limiter & short-term event dedup
const rateWindowMap = new Map<string, number[]>();
const dedupMap = new Map<string, number>();

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;
const DEDUP_WINDOW_MS = 20 * 1000;

function checkRateAndDedup(
  uid: string,
  dedupKey: string,
): {allowed: boolean; reason?: string} {
  const now = Date.now();

  const lastSent = dedupMap.get(dedupKey);
  if (lastSent && now - lastSent < DEDUP_WINDOW_MS) {
    return {allowed: false, reason: 'duplicate_event'};
  }

  const timestamps = (rateWindowMap.get(uid) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS,
  );
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateWindowMap.set(uid, timestamps);
    return {allowed: false, reason: 'rate_limit_exceeded'};
  }

  timestamps.push(now);
  rateWindowMap.set(uid, timestamps);
  dedupMap.set(dedupKey, now);

  // Bound map memory cleanly
  if (dedupMap.size > 500) {
    for (const [k, ts] of dedupMap.entries()) {
      if (now - ts >= DEDUP_WINDOW_MS) dedupMap.delete(k);
    }
  }

  return {allowed: true};
}

function buildEmailContent(params: {
  eventType: NotificationEventType;
  displayName: string;
  recipientEmail: string;
  cardTitle: string;
  companyName: string;
  exportFormat: string;
  dimensionLabel: string;
}): {subject: string; text: string; html: string} {
  const name = params.displayName || params.recipientEmail.split('@')[0] || 'there';
  const safeName = escapeHtml(name);
  const cardTitle = params.cardTitle || 'Business Card';
  const safeCardTitle = escapeHtml(cardTitle);
  const company = params.companyName || 'Card Atelier';
  const safeCompany = escapeHtml(company);
  const format = params.exportFormat || 'Print-Ready File';
  const safeFormat = escapeHtml(format);
  const dimensions = params.dimensionLabel || 'Standard Format';
  const safeDimensions = escapeHtml(dimensions);
  const timestamp = new Date().toUTCString();

  let subject = 'Card Atelier Notification';
  let heading = 'Activity Update';
  let summary = '';
  let detailsRows = '';

  switch (params.eventType) {
    case 'signup':
      subject = 'Welcome to Card Atelier — Account Created';
      heading = 'Your Card Atelier account is ready';
      summary = `Hi ${name}, your Card Atelier workspace account (${params.recipientEmail}) has been created. You can create minimalist business cards, upload existing cards to redesign, and export print-ready files anytime.`;
      detailsRows = `
        <tr><td style="padding:6px 0;color:#5A626A;">Account Email</td><td style="padding:6px 0;color:#171A1D;font-weight:600;">${escapeHtml(params.recipientEmail)}</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Event</td><td style="padding:6px 0;color:#171A1D;font-weight:600;">Account Sign-Up</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Timestamp</td><td style="padding:6px 0;color:#171A1D;">${escapeHtml(timestamp)}</td></tr>
      `;
      break;
    case 'signin':
      subject = 'Card Atelier — New Sign-In Detected';
      heading = 'New sign-in to your account';
      summary = `Hi ${name}, a new sign-in session was started on your Card Atelier account (${params.recipientEmail}) at ${timestamp}. If this was not you, please reset your password or update your security settings.`;
      detailsRows = `
        <tr><td style="padding:6px 0;color:#5A626A;">Account Email</td><td style="padding:6px 0;color:#171A1D;font-weight:600;">${escapeHtml(params.recipientEmail)}</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Event</td><td style="padding:6px 0;color:#171A1D;font-weight:600;">Account Sign-In</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Timestamp</td><td style="padding:6px 0;color:#171A1D;">${escapeHtml(timestamp)}</td></tr>
      `;
      break;
    case 'card_exported':
      subject = `Card Atelier — Exported "${cardTitle}" (${format})`.slice(0, 140);
      heading = 'Your business card export is complete';
      summary = `Hi ${name}, you exported "${cardTitle}" (${company}) as ${format} calibrated to ${dimensions}.`;
      detailsRows = `
        <tr><td style="padding:6px 0;color:#5A626A;">Card Name</td><td style="padding:6px 0;color:#171A1D;font-weight:600;">${safeCardTitle}</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Organization</td><td style="padding:6px 0;color:#171A1D;">${safeCompany}</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Export Format</td><td style="padding:6px 0;color:#171A1D;font-weight:600;">${safeFormat}</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Dimensions</td><td style="padding:6px 0;color:#171A1D;">${safeDimensions}</td></tr>
      `;
      break;
    case 'card_printed':
      subject = `Card Atelier — Print Sheet Prepared for "${cardTitle}"`.slice(0, 140);
      heading = 'Print sheet prepared';
      summary = `Hi ${name}, you prepared a print sheet for "${cardTitle}" (${company}) using ${format} at ${dimensions}.`;
      detailsRows = `
        <tr><td style="padding:6px 0;color:#5A626A;">Card Name</td><td style="padding:6px 0;color:#171A1D;font-weight:600;">${safeCardTitle}</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Organization</td><td style="padding:6px 0;color:#171A1D;">${safeCompany}</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Sheet Layout</td><td style="padding:6px 0;color:#171A1D;font-weight:600;">${safeFormat}</td></tr>
        <tr><td style="padding:6px 0;color:#5A626A;">Dimensions</td><td style="padding:6px 0;color:#171A1D;">${safeDimensions}</td></tr>
      `;
      break;
  }

  const safeSummary = escapeHtml(summary);
  const text = `${heading}\n\n${summary}\n\nYou can manage email notifications anytime in your Card Atelier Account Settings.`;

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#F6F7F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#171A1D;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E6EA;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="padding:20px 28px;background:#1E2D2A;color:#FFFFFF;font-size:16px;font-weight:600;letter-spacing:-0.01em;">
          Card Atelier
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#171A1D;">${escapeHtml(heading)}</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4D555E;">${safeSummary}</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #ECEFF2;border-bottom:1px solid #ECEFF2;padding:10px 0;font-size:13px;">
            ${detailsRows}
          </table>
          <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#6B747D;">
            Hi ${safeName}, you can turn off or re-enable these email alerts anytime from your Account Settings modal in Card Atelier.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    subject: subject.replace(/[\r\n]/g, ' '),
    text,
    html,
  };
}

async function deliverEmailMessage(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{delivered: boolean; configured: boolean; provider?: string; error?: string}> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    smtpUser ||
    'Card Atelier <onboarding@resend.dev>';

  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject: params.subject,
        text: params.text,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const msg = await res.text().catch(() => 'Resend delivery failed');
      return {
        delivered: false,
        configured: true,
        provider: 'resend',
        error: msg.slice(0, 200),
      };
    }

    return {delivered: true, configured: true, provider: 'resend'};
  }

  if (smtpHost && smtpUser && smtpPass) {
    const port = Number(process.env.SMTP_PORT || '587');
    const secure =
      process.env.SMTP_SECURE === 'true' || port === 465;
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number.isFinite(port) ? port : 587,
      secure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    return {delivered: true, configured: true, provider: 'smtp'};
  }

  return {
    delivered: false,
    configured: false,
    error: 'Email delivery transport is not configured in server secrets.',
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '16kb'}));

  app.post(
    '/api/notifications/email',
    async (req: Request, res: Response) => {
      if (!adminApp) {
        res.status(503).json({
          delivered: false,
          configured: false,
          error: 'Authentication verification is unavailable.',
        });
        return;
      }

      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({delivered: false, error: 'Authentication required.'});
        return;
      }

      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        res.status(401).json({delivered: false, error: 'Missing token.'});
        return;
      }

      let uid: string;
      let recipientEmail: string | undefined;
      let tokenName: string | undefined;
      try {
        const decoded = await getAuth(adminApp).verifyIdToken(idToken);
        uid = decoded.uid;
        recipientEmail = decoded.email;
        tokenName =
          typeof decoded.name === 'string' ? decoded.name : undefined;
      } catch {
        res.status(401).json({delivered: false, error: 'Invalid or expired token.'});
        return;
      }

      if (!recipientEmail || !recipientEmail.includes('@')) {
        res.status(400).json({
          delivered: false,
          error: 'Authenticated account has no email address.',
        });
        return;
      }

      const body = (req.body ?? {}) as NotificationRequestBody;
      const eventType =
        typeof body.eventType === 'string' &&
        VALID_EVENTS.has(body.eventType as NotificationEventType)
          ? (body.eventType as NotificationEventType)
          : null;

      if (!eventType) {
        res.status(400).json({delivered: false, error: 'Invalid notification event type.'});
        return;
      }

      const cardId = cleanLine(body.cardId, 128);
      const exportFormat = cleanLine(body.exportFormat, 60);
      const dedupKey = `${uid}:${eventType}:${cardId}:${exportFormat}`;

      const guard = checkRateAndDedup(uid, dedupKey);
      if (!guard.allowed) {
        res.status(guard.reason === 'rate_limit_exceeded' ? 429 : 200).json({
          delivered: false,
          skipped: true,
          reason: guard.reason,
        });
        return;
      }

      const emailPayload = buildEmailContent({
        eventType,
        displayName: cleanLine(body.displayName, 80) || tokenName || '',
        recipientEmail,
        cardTitle: cleanLine(body.cardTitle, 100),
        companyName: cleanLine(body.companyName, 60),
        exportFormat,
        dimensionLabel: cleanLine(body.dimensionLabel, 40),
      });

      try {
        const result = await deliverEmailMessage({
          to: recipientEmail,
          ...emailPayload,
        });
        res.status(200).json(result);
      } catch {
        res.status(502).json({
          delivered: false,
          configured: true,
          error: 'Email delivery failed.',
        });
      }
    },
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || '3000');
  app.listen(port, '0.0.0.0', () => {
    console.info(`Card Atelier server listening on port ${port}`);
  });
}

void startServer();
