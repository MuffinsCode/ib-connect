/* Frontend-only notification, request and preference interactions. */
(() => {
  const storageKey = 'ibconnect_dashboard_notification_demo';
  const preferenceKey = 'ibconnect_notification_preferences_demo';
  const seed = [
    { id: 'n-1001', type: 'request', title: 'New service request received', body: 'Adeola A. requested kitchen sink pipe repair in Oluyole, Ibadan.', time: 'Today · 10:42 AM', read: false },
    { id: 'n-1002', type: 'info', title: 'Your profile is awaiting review', body: 'We will notify you when the IB Connect team reviews your business listing.', time: 'Yesterday · 4:15 PM', read: false },
    { id: 'n-1003', type: 'request', title: 'Service request accepted', body: 'Your request with Samuel O. has been marked as accepted.', time: '28 Nov · 1:20 PM', read: true }
  ];
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  let notifications = read(storageKey, seed);
  const list = document.getElementById('dashboard-notification-list');
  const unreadCount = document.getElementById('notification-unread-total');
  const navCount = document.getElementById('dashboard-unread-count');

  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(notifications)); } catch {}
  }

  function renderNotifications() {
    const unread = notifications.filter(item => !item.read).length;
    if (unreadCount) unreadCount.textContent = unread;
    if (navCount) navCount.textContent = unread;
    const overviewCount = document.getElementById('overview-unread-count');
    if (overviewCount) overviewCount.textContent = unread + ' unread';
    if (!list) return;

    list.replaceChildren();
    if (!notifications.length) {
      const empty = document.createElement('p');
      empty.className = 'dashboard-empty-activity';
      empty.textContent = 'You are all caught up. New updates will appear here.';
      list.append(empty);
      return;
    }

    notifications.forEach(item => {
      const row = document.createElement('article');
      row.className = 'dashboard-notification-item' + (item.read ? '' : ' unread');
      const icon = document.createElement('span');
      icon.className = 'dashboard-notification-icon ' + (item.type === 'request' ? 'request' : 'info');
      icon.innerHTML = item.type === 'request'
        ? '<i class="fa-regular fa-calendar-check"></i>'
        : '<i class="fa-solid fa-circle-info"></i>';
      const copy = document.createElement('div');
      copy.className = 'dashboard-notification-copy';
      const title = document.createElement('strong'); title.textContent = item.title;
      const body = document.createElement('p'); body.textContent = item.body;
      const time = document.createElement('small'); time.textContent = item.time;
      copy.append(title, body, time);
      row.append(icon, copy);

      if (!item.read) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Mark read';
        button.addEventListener('click', () => {
          item.read = true;
          persist();
          renderNotifications();
        });
        row.append(button);
      }
      list.append(row);
    });
  }

  document.getElementById('mark-all-notifications-read')?.addEventListener('click', () => {
    notifications = notifications.map(item => ({ ...item, read: true }));
    persist();
    renderNotifications();
  });

  document.querySelectorAll('.demo-request-action').forEach(button => {
    button.addEventListener('click', () => {
      const card = button.closest('.dashboard-request-card');
      const status = card?.querySelector('.dashboard-request-status');
      if (!status || status.textContent.trim() !== 'Pending') return;
      const accepted = button.dataset.action === 'accept';
      status.textContent = accepted ? 'Accepted' : 'Declined';
      status.className = 'dashboard-request-status ' + (accepted ? 'accepted' : 'rejected');
      const actions = card.querySelector('.dashboard-request-actions');
      actions.querySelectorAll('.demo-request-action').forEach(control => control.remove());
      const result = document.createElement('span');
      result.className = 'dashboard-request-complete';
      result.textContent = accepted ? 'Accepted in this preview' : 'Declined in this preview';
      actions.prepend(result);

      notifications.unshift({
        id: 'n-' + Date.now(),
        type: 'info',
        title: accepted ? 'Request accepted (preview)' : 'Request declined (preview)',
        body: 'Your response is only reflected in this browser demo. No customer has been notified.',
        time: 'Just now',
        read: false
      });
      persist();
      renderNotifications();
    });
  });

  const preferenceIds = ['pref-push', 'pref-whatsapp', 'pref-sms', 'pref-email'];
  const savedPreferences = read(preferenceKey, {});
  preferenceIds.forEach(id => {
    const input = document.getElementById(id);
    if (input && Object.hasOwn(savedPreferences, id)) input.checked = savedPreferences[id];
  });

  document.getElementById('save-notification-preferences')?.addEventListener('click', () => {
    const preferences = {};
    preferenceIds.forEach(id => {
      preferences[id] = Boolean(document.getElementById(id)?.checked);
    });
    const message = document.getElementById('notification-preference-message');
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(preferences));
      if (message) message.textContent = 'Your preferences have been saved in this browser preview.';
    } catch {
      if (message) message.textContent = 'Could not save preferences in this browser.';
    }
  });

  renderNotifications();
})();
