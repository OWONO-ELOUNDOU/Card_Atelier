import type {User} from 'firebase/auth';

export type NotificationEventType =
  | 'signin'
  | 'signup'
  | 'card_exported'
  | 'card_printed';

export interface NotificationPayload {
  eventType: NotificationEventType;
  displayName?: string;
  cardId?: string;
  cardTitle?: string;
  companyName?: string;
  exportFormat?: string;
  dimensionLabel?: string;
}

export interface NotificationResult {
  delivered: boolean;
  configured?: boolean;
  skipped?: boolean;
  reason?: string;
  error?: string;
}

/**
 * Dispatches an authenticated transactional email request to the server API.
 * Uses the signed-in user's Firebase ID token so the server resolves and trusts only the token's email.
 */
export async function sendEmailNotification(
  user: User,
  payload: NotificationPayload,
): Promise<NotificationResult> {
  try {
    const idToken = await user.getIdToken();
    const response = await fetch('/api/notifications/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => ({}))) as NotificationResult;
    return {
      delivered: Boolean(data.delivered),
      configured: data.configured,
      skipped: data.skipped,
      reason: data.reason,
      error: data.error,
    };
  } catch {
    return {
      delivered: false,
      error: 'Unable to reach notification service.',
    };
  }
}
