import { getFreshIdToken } from './firebase';

export type CallNotificationPermission = 'granted' | 'denied' | 'default' | 'unsupported';

const API_BASE = (() => {
  try {
    const raw = (import.meta as any).env?.VITE_SAAS_API_BASE;
    if (typeof raw === 'string' && raw.trim()) return raw.trim().replace(/\/+$/, '');
  } catch {
    // ignore
  }
  return '';
})();

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export function getNotificationPermissionState(): CallNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as CallNotificationPermission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export async function registerCallServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(async (reg) => {
        try {
          await navigator.serviceWorker.ready;
        } catch {
          // ignore
        }
        return reg;
      })
      .catch((err) => {
        console.warn('Call Service Worker registration skipped:', err);
        swRegistrationPromise = null;
        return null;
      });
  }
  return swRegistrationPromise;
}

export async function fetchPushServerConfig(): Promise<{
  configured: boolean;
  publicKey: string | null;
}> {
  try {
    const res = await fetch(apiUrl('/api/push/config'));
    if (!res.ok) return { configured: false, publicKey: null };
    const data = await res.json();
    return {
      configured: Boolean(data?.configured && data?.publicKey),
      publicKey: data?.publicKey || null,
    };
  } catch {
    return { configured: false, publicKey: null };
  }
}

async function authHeaders(): Promise<Record<string, string> | null> {
  try {
    const token = await getFreshIdToken(false);
    if (!token) return null;
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  } catch {
    return null;
  }
}

export async function syncPushSubscriptionIfGranted(params: {
  schoolId?: string | null;
  role?: string | null;
  senderKeys: string[];
}): Promise<{ subscribed: boolean; configured: boolean }> {
  if (getNotificationPermissionState() !== 'granted') {
    return { subscribed: false, configured: false };
  }

  const reg = await registerCallServiceWorker();
  if (!reg || !('pushManager' in reg)) {
    return { subscribed: false, configured: false };
  }

  const cfg = await fetchPushServerConfig();
  if (!cfg.configured || !cfg.publicKey) {
    return { subscribed: false, configured: false };
  }

  try {
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(cfg.publicKey),
      });
    }

    const headers = await authHeaders();
    if (!headers) return { subscribed: false, configured: true };

    const res = await fetch(apiUrl('/api/push/subscribe'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        schoolId: params.schoolId || 'PLATFORM',
        role: params.role || 'user',
        senderKeys: params.senderKeys,
        subscription: sub.toJSON(),
      }),
    });

    return { subscribed: res.ok, configured: true };
  } catch (err) {
    console.warn('Web Push subscription failed:', err);
    return { subscribed: false, configured: true };
  }
}

export async function enableCallPushNotifications(params: {
  schoolId?: string | null;
  role?: string | null;
  senderKeys: string[];
}): Promise<{
  permission: CallNotificationPermission;
  subscribed: boolean;
  configured: boolean;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { permission: 'unsupported', subscribed: false, configured: false };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }

  if (permission !== 'granted') {
    return {
      permission: permission as CallNotificationPermission,
      subscribed: false,
      configured: false,
    };
  }

  const sync = await syncPushSubscriptionIfGranted(params);
  return {
    permission: 'granted',
    subscribed: sync.subscribed,
    configured: sync.configured,
  };
}

export async function showLocalCallNotification(payload: {
  callId: string;
  callType: 'audio' | 'video';
  title: string;
  body: string;
  callerName?: string;
  schoolName?: string;
}): Promise<void> {
  if (getNotificationPermissionState() !== 'granted') return;

  const reg = await registerCallServiceWorker();
  if (reg) {
    const worker = reg.active || navigator.serviceWorker?.controller;
    if (worker) {
      worker.postMessage({ type: 'SHOW_CALL_NOTIFICATION', payload });
      return;
    }
    try {
      await reg.showNotification(payload.title, {
        body: payload.body,
        icon: '/favicon.svg',
        badge: '/favicon.svg',
        tag: `incoming-call-${payload.callId}`,
        renotify: true,
        requireInteraction: true,
        data: {
          type: 'call',
          callId: payload.callId,
          callType: payload.callType,
          url: `/?incomingCall=${encodeURIComponent(payload.callId)}`,
        },
        actions: [
          { action: 'accept', title: 'রিসিভ করুন' },
          { action: 'decline', title: 'কেটে দিন' },
        ],
      } as NotificationOptions);
      return;
    } catch {
      // Fallback to standard Notification API below
    }
  }

  try {
    const n = new Notification(payload.title, {
      body: payload.body,
      icon: '/favicon.svg',
      tag: `incoming-call-${payload.callId}`,
      requireInteraction: true,
    });
    n.onclick = () => {
      try {
        window.focus();
      } catch {}
      n.close();
    };
  } catch {
    // Ignore notification restrictions
  }
}

export async function closeLocalCallNotification(callId?: string | null): Promise<void> {
  if (!callId || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await registerCallServiceWorker();
    const worker = reg?.active || navigator.serviceWorker.controller;
    if (worker) {
      worker.postMessage({ type: 'CLOSE_CALL_NOTIFICATION', callId });
    }
  } catch {
    // ignore
  }
}

export async function sendCallPushAlert(payload: {
  callId: string;
  schoolId: string;
  calleeUid?: string;
  calleeKey?: string;
  callType: 'audio' | 'video';
  callerName: string;
  schoolName: string;
}): Promise<void> {
  try {
    const headers = await authHeaders();
    if (!headers) return;
    await fetch(apiUrl('/api/push/call-alert'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  } catch {
    // Never block WebRTC call setup if push alert fails
  }
}

export async function sendCallCancelPush(payload: {
  callId: string;
  schoolId: string;
  calleeUid?: string;
  calleeKey?: string;
}): Promise<void> {
  try {
    const headers = await authHeaders();
    if (!headers) return;
    await fetch(apiUrl('/api/push/call-cancel'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  } catch {
    // ignore
  }
}
