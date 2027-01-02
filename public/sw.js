/* Tressle OS WebPush Service Worker */
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: 'Tressle', body: event.data.text() };
  }

  const title = typeof data.title === 'string' && data.title ? data.title : 'Tressle';
  const options = {
    body: typeof data.body === 'string' ? data.body : 'New message on Tressle',
    icon: data.icon || '/assets/tressle-app-icon-192.png?v=2',
    badge: data.badge || '/assets/tressle-favicon.png?v=2',
    tag: data.tag || 'tressle-msg',
    renotify: true,
    data: {
      url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/messages',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/messages';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
