/* SmartSchoolBD Call & Push Notification Service Worker */

const CALL_ICON = '/favicon.svg';
const CALL_VIBRATE = [500, 200, 500, 200, 500, 200, 800];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

async function displayCallNotification(payload) {
  const callId = String(payload.callId || 'active');
  const tag = `incoming-call-${callId}`;
  const isVideo = payload.callType === 'video';
  const title = payload.title || (isVideo ? 'ইনকামিং ভিডিও কল' : 'ইনকামিং ভয়েস কল');
  const body =
    payload.body ||
    `${payload.callerName || 'স্কুল'} থেকে ${isVideo ? 'ভিডিও' : 'ভয়েস'} কল আসছে...`;

  const options = {
    body,
    icon: payload.icon || CALL_ICON,
    badge: payload.badge || CALL_ICON,
    tag,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: CALL_VIBRATE,
    timestamp: Date.now(),
    data: {
      type: 'call',
      callId,
      callType: payload.callType || 'audio',
      callerName: payload.callerName || '',
      schoolName: payload.schoolName || '',
      url: payload.url || `/?incomingCall=${encodeURIComponent(callId)}`,
    },
    actions: [
      { action: 'accept', title: 'রিসিভ করুন' },
      { action: 'decline', title: 'কেটে দিন' },
    ],
  };

  await self.registration.showNotification(title, options);
}

async function closeCallNotification(callId) {
  if (!callId) return;
  const tag = `incoming-call-${callId}`;
  try {
    const list = await self.registration.getNotifications({ tag });
    for (const n of list) n.close();
  } catch {
    // Ignore unsupported filter options
  }
}

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  if (payload.type === 'call_cancel') {
    event.waitUntil(closeCallNotification(payload.callId));
    return;
  }

  if (payload.type === 'call') {
    event.waitUntil(displayCallNotification(payload));
    return;
  }

  // Generic notice / message push fallback
  const title = payload.title || 'SmartSchoolBD';
  const options = {
    body: payload.body || 'নতুন নোটিফিকেশন এসেছে।',
    icon: payload.icon || CALL_ICON,
    badge: payload.badge || CALL_ICON,
    tag: payload.tag || 'smartschool-general',
    data: { url: payload.url || '/' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SHOW_CALL_NOTIFICATION' && data.payload) {
    event.waitUntil(displayCallNotification(data.payload));
  } else if (data.type === 'CLOSE_CALL_NOTIFICATION' && data.callId) {
    event.waitUntil(closeCallNotification(data.callId));
  }
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const data = (notification && notification.data) || {};
  const action = event.action || 'open';
  const callId = data.callId || '';

  notification.close();

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      const message = {
        type: 'INCOMING_CALL_ACTION',
        action,
        callId,
      };

      // Always prefer focusing an existing logged-in tab so sessionStorage auth is preserved
      if (windowClients.length > 0) {
        const targetClient =
          windowClients.find((c) => 'focused' in c && c.focused) ||
          windowClients.find((c) => c.visibilityState === 'visible') ||
          windowClients[0];
        try {
          if (action !== 'decline' && 'focus' in targetClient) {
            await targetClient.focus();
          }
          targetClient.postMessage(message);
          return;
        } catch {
          // Fallback to opening a new window if focusing fails
        }
      }

      if (action === 'decline') {
        return;
      }

      const targetUrl =
        data.url ||
        (callId
          ? `/?incomingCall=${encodeURIComponent(callId)}&callAction=${encodeURIComponent(action)}`
          : '/');

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
