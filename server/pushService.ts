import { Express, Request, Response } from 'express';
import crypto from 'crypto';
import * as webpush from 'web-push';
import { AuthenticatedRequest } from './saas/middleware';
import { getAdminFirestoreOrNull } from './saas/providers/firebaseProvider';

interface StoredPushSubscription {
  id: string;
  uid: string;
  schoolId: string;
  role: string;
  senderKeys: string[];
  subscription: {
    endpoint: string;
    expirationTime: number | null;
    keys: {
      p256dh: string;
      auth: string;
    };
  };
  updatedAt: string;
}

const COLLECTION = 'push_subscriptions';
const inMemorySubs = new Map<string, StoredPushSubscription>();

let vapidInitialized = false;
let vapidConfigured = false;
let cachedPublicKey = '';

function initVapid(): boolean {
  if (vapidInitialized) return vapidConfigured;
  vapidInitialized = true;
  const pub = String(process.env.VAPID_PUBLIC_KEY || '').trim();
  const priv = String(process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = String(process.env.VAPID_SUBJECT || 'mailto:support@smartschoolbd.app').trim();

  if (pub && priv) {
    try {
      webpush.setVapidDetails(subject, pub, priv);
      cachedPublicKey = pub;
      vapidConfigured = true;
      return true;
    } catch (err) {
      console.warn('Invalid VAPID configuration, Web Push disabled:', err);
    }
  }
  vapidConfigured = false;
  return false;
}

function hashEndpoint(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 40);
}

function sanitizeEndpointUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function clampString(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

async function saveSubscription(rec: StoredPushSubscription): Promise<void> {
  const db = getAdminFirestoreOrNull();
  if (db) {
    try {
      await db.collection(COLLECTION).doc(rec.id).set(rec);
      return;
    } catch (err) {
      console.warn('Failed to persist push subscription to Firestore, falling back to memory:', err);
    }
  }
  inMemorySubs.set(rec.id, rec);
}

async function deleteSubscription(id: string, requesterUid: string, isMaster: boolean): Promise<void> {
  const db = getAdminFirestoreOrNull();
  if (db) {
    try {
      const ref = db.collection(COLLECTION).doc(id);
      const snap = await ref.get();
      if (snap.exists) {
        const data = snap.data() as StoredPushSubscription | undefined;
        if (isMaster || data?.uid === requesterUid) {
          await ref.delete();
        }
      }
    } catch (err) {
      console.warn('Failed to delete push subscription from Firestore:', err);
    }
  }
  const mem = inMemorySubs.get(id);
  if (mem && (isMaster || mem.uid === requesterUid)) {
    inMemorySubs.delete(id);
  }
}

async function forceDeleteSubscription(id: string): Promise<void> {
  const db = getAdminFirestoreOrNull();
  if (db) {
    try {
      await db.collection(COLLECTION).doc(id).delete();
    } catch {
      // ignore cleanup errors
    }
  }
  inMemorySubs.delete(id);
}

async function findTargetSubscriptions(params: {
  callerUid: string;
  schoolId: string;
  calleeUid?: string;
  calleeKey?: string;
}): Promise<StoredPushSubscription[]> {
  const { callerUid, schoolId, calleeUid, calleeKey } = params;
  const results = new Map<string, StoredPushSubscription>();

  const matchesTarget = (rec: StoredPushSubscription): boolean => {
    if (!rec || !rec.subscription?.endpoint) return false;
    if (rec.uid === callerUid) return false;
    if (calleeUid && rec.uid === calleeUid) return true;
    if (calleeKey === 'master_admin') {
      return rec.role === 'master_admin' || rec.senderKeys.includes('master_admin');
    }
    if (schoolId && rec.schoolId && rec.schoolId !== schoolId) return false;
    if (calleeKey === 'school_admin') {
      return (
        rec.role === 'super_admin' ||
        rec.role === 'admin' ||
        rec.senderKeys.includes('school_admin')
      );
    }
    if (calleeKey && rec.senderKeys.includes(calleeKey)) return true;
    return false;
  };

  const db = getAdminFirestoreOrNull();
  if (db) {
    try {
      if (calleeUid) {
        const snap = await db.collection(COLLECTION).where('uid', '==', calleeUid).limit(10).get();
        snap.docs.forEach((d) => {
          const rec = d.data() as StoredPushSubscription;
          if (matchesTarget(rec)) results.set(rec.id, rec);
        });
      }
      if (calleeKey === 'master_admin') {
        const snap = await db
          .collection(COLLECTION)
          .where('role', '==', 'master_admin')
          .limit(20)
          .get();
        snap.docs.forEach((d) => {
          const rec = d.data() as StoredPushSubscription;
          if (matchesTarget(rec)) results.set(rec.id, rec);
        });
      } else if (schoolId) {
        const snap = await db
          .collection(COLLECTION)
          .where('schoolId', '==', schoolId)
          .limit(100)
          .get();
        snap.docs.forEach((d) => {
          const rec = d.data() as StoredPushSubscription;
          if (matchesTarget(rec)) results.set(rec.id, rec);
        });
      }
    } catch (err) {
      console.warn('Firestore push lookup failed, checking memory store:', err);
    }
  }

  for (const rec of inMemorySubs.values()) {
    if (matchesTarget(rec)) results.set(rec.id, rec);
  }

  return Array.from(results.values());
}

async function dispatchWebPush(
  targets: StoredPushSubscription[],
  payload: Record<string, any>,
  ttlSeconds: number
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  const serialized = JSON.stringify(payload);

  await Promise.all(
    targets.map(async (target) => {
      try {
        await webpush.sendNotification(target.subscription, serialized, {
          TTL: ttlSeconds,
          urgency: 'high',
        });
        sent += 1;
      } catch (err: any) {
        failed += 1;
        const statusCode = Number(err?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          await forceDeleteSubscription(target.id);
        }
      }
    })
  );

  return { sent, failed };
}

export function registerPushRoutes(
  app: Express,
  saasMw: { requireAuth: any }
): void {
  // Public capability check (returns ONLY the public VAPID key, never private key)
  app.get('/api/push/config', (_req: Request, res: Response) => {
    const configured = initVapid();
    return res.json({
      success: true,
      configured,
      publicKey: configured ? cachedPublicKey : null,
    });
  });

  // Register or refresh the signed-in device's Web Push subscription
  app.post('/api/push/subscribe', saasMw.requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.principal?.uid;
      if (!uid) return res.status(401).json({ success: false, error: 'Unauthorized' });

      const body = req.body || {};
      const sub = body.subscription || {};
      const endpoint = sanitizeEndpointUrl(sub.endpoint);
      const p256dh = clampString(sub?.keys?.p256dh, 256);
      const authKey = clampString(sub?.keys?.auth, 128);
      if (!endpoint || !p256dh || !authKey) {
        return res.status(400).json({ success: false, error: 'Invalid push subscription payload.' });
      }

      const isMaster = Boolean(req.principal?.isMasterAdmin || req.principal?.schoolRole === 'master_admin');
      const role = String(
        isMaster ? 'master_admin' : req.principal?.schoolRole || clampString(body.role, 40) || 'user'
      ).slice(0, 40);
      const requestedSchoolId = clampString(body.schoolId, 128);
      const principalSchoolId = req.principal?.schoolId || '';
      const schoolId = isMaster
        ? requestedSchoolId || 'PLATFORM'
        : principalSchoolId || requestedSchoolId || 'PLATFORM';

      const rawKeys: unknown[] = Array.isArray(body.senderKeys) ? body.senderKeys : [];
      const senderKeys: string[] = Array.from(
        new Set<string>(rawKeys.map((k: unknown) => clampString(k, 128)).filter((k): k is string => Boolean(k)))
      ).slice(0, 20);
      if (!senderKeys.includes(`uid_${uid}`)) {
        senderKeys.push(`uid_${uid}`);
      }

      const id = hashEndpoint(endpoint);
      await saveSubscription({
        id,
        uid,
        schoolId,
        role,
        senderKeys,
        subscription: {
          endpoint,
          expirationTime: typeof sub.expirationTime === 'number' ? sub.expirationTime : null,
          keys: { p256dh, auth: authKey },
        },
        updatedAt: new Date().toISOString(),
      });

      return res.json({ success: true, id });
    } catch (err) {
      console.error('Push subscribe error:', err);
      return res.status(500).json({ success: false, error: 'Failed to save push subscription.' });
    }
  });

  // Remove push subscription on logout / opt-out
  app.post('/api/push/unsubscribe', saasMw.requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.principal?.uid;
      if (!uid) return res.status(401).json({ success: false, error: 'Unauthorized' });
      const endpoint = sanitizeEndpointUrl(req.body?.endpoint);
      if (!endpoint) {
        return res.status(400).json({ success: false, error: 'Invalid endpoint.' });
      }
      await deleteSubscription(hashEndpoint(endpoint), uid, Boolean(req.principal?.isMasterAdmin));
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to remove subscription.' });
    }
  });

  // Send high-urgency incoming call push to target device(s)
  app.post('/api/push/call-alert', saasMw.requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const callerUid = req.principal?.uid;
      if (!callerUid) return res.status(401).json({ success: false, error: 'Unauthorized' });

      if (!initVapid()) {
        return res.json({ success: true, configured: false, sent: 0, failed: 0 });
      }

      const body = req.body || {};
      const callId = clampString(body.callId, 128);
      if (!callId) {
        return res.status(400).json({ success: false, error: 'Missing callId.' });
      }

      const isMaster = Boolean(req.principal?.isMasterAdmin || req.principal?.schoolRole === 'master_admin');
      const requestedSchoolId = clampString(body.schoolId, 128);
      const principalSchoolId = req.principal?.schoolId || '';
      const schoolId = isMaster
        ? requestedSchoolId || 'PLATFORM'
        : principalSchoolId || requestedSchoolId;

      if (!isMaster && principalSchoolId && requestedSchoolId && requestedSchoolId !== principalSchoolId) {
        return res.status(403).json({ success: false, error: 'Cross-school push denied.' });
      }

      const calleeUid = clampString(body.calleeUid, 128);
      const calleeKey = clampString(body.calleeKey, 128);
      const callType = body.callType === 'video' ? 'video' : 'audio';
      const callerName = clampString(body.callerName, 120) || 'স্কুল';
      const schoolName = clampString(body.schoolName, 160) || 'SmartSchoolBD';

      const targets = await findTargetSubscriptions({
        callerUid,
        schoolId,
        calleeUid,
        calleeKey,
      });

      if (targets.length === 0) {
        return res.json({ success: true, configured: true, sent: 0, failed: 0 });
      }

      const payload = {
        type: 'call',
        callId,
        callType,
        callerName,
        schoolName,
        title: callType === 'video' ? `ইনকামিং ভিডিও কল — ${callerName}` : `ইনকামিং ভয়েস কল — ${callerName}`,
        body: `${schoolName} থেকে আপনার কাছে একটি ${callType === 'video' ? 'ভিডিও' : 'ভয়েস'} কল আসছে। রিসিভ করতে ট্যাপ করুন।`,
        url: `/?incomingCall=${encodeURIComponent(callId)}`,
      };

      const stats = await dispatchWebPush(targets, payload, 45);
      return res.json({ success: true, configured: true, ...stats });
    } catch (err) {
      console.error('Push call alert error:', err);
      return res.status(500).json({ success: false, error: 'Failed to dispatch call push.' });
    }
  });

  // Dismiss ringing notification on callee devices when caller cancels/misses
  app.post('/api/push/call-cancel', saasMw.requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const callerUid = req.principal?.uid;
      if (!callerUid) return res.status(401).json({ success: false, error: 'Unauthorized' });

      if (!initVapid()) {
        return res.json({ success: true, configured: false, sent: 0 });
      }

      const body = req.body || {};
      const callId = clampString(body.callId, 128);
      if (!callId) {
        return res.status(400).json({ success: false, error: 'Missing callId.' });
      }

      const isMaster = Boolean(req.principal?.isMasterAdmin || req.principal?.schoolRole === 'master_admin');
      const requestedSchoolId = clampString(body.schoolId, 128);
      const principalSchoolId = req.principal?.schoolId || '';
      const schoolId = isMaster ? requestedSchoolId || 'PLATFORM' : principalSchoolId || requestedSchoolId;
      const calleeUid = clampString(body.calleeUid, 128);
      const calleeKey = clampString(body.calleeKey, 128);

      const targets = await findTargetSubscriptions({
        callerUid,
        schoolId,
        calleeUid,
        calleeKey,
      });

      if (targets.length === 0) {
        return res.json({ success: true, configured: true, sent: 0 });
      }

      const stats = await dispatchWebPush(targets, { type: 'call_cancel', callId }, 30);
      return res.json({ success: true, configured: true, ...stats });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to cancel call push.' });
    }
  });
}
