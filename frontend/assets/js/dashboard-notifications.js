import {
  onAuthStateChanged
} from "firebase/auth";
import {
  auth
} from "./firebase.js";

(() => {
  const list = document.getElementById("dashboard-notification-list");
  const unreadTotal = document.getElementById("notification-unread-total");
  const overviewCount = document.getElementById("overview-unread-count");
  const recentHost = document.getElementById("dashboard-recent-list");
  const navCounts = document.querySelectorAll("#dashboard-unread-count");
  const markAllButton = document.getElementById("mark-all-notifications-read");
  const message = document.getElementById("dashboard-notification-message");
  let activeUser = null;
  let notifications = [];
  let loading = false;
  let lastLoadedAt = 0;
  let readNotificationIds = new Set();

  const readIds = () => new Set(readNotificationIds);
  async function saveReadIds(ids) {
    if (!activeUser) throw new Error("Please sign in again.");
    const previous = readNotificationIds;
    readNotificationIds = new Set(ids);
    render();
    renderRecentActivity();
    try {
      const token = await activeUser.getIdToken();
      const response = await fetch("/api/professional-notification-reads", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          notificationIds: [...readNotificationIds]
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not save notification read status.");
    } catch (error) {
      readNotificationIds = previous;
      render();
      renderRecentActivity();
      throw error;
    }
  }
  const formatDate = value => {
    if (!value) return "Date unavailable";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ?
      "Date unavailable" :
      date.toLocaleString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });
  };
  const currentUnread = () => {
    const read = readIds();
    return notifications.filter(item => !read.has(item.id)).length;
  };

  function render() {
    const read = readIds();
    const unread = currentUnread();
    navCounts.forEach(node => {
      node.textContent = String(unread);
      node.hidden = unread === 0;
    });
    if (unreadTotal) unreadTotal.textContent = String(unread);
    if (overviewCount) overviewCount.textContent = unread + " unread";
    if (!list) return;

    list.replaceChildren();
    if (!notifications.length) {
      const empty = document.createElement("p");
      empty.className = "dashboard-empty-activity";
      empty.textContent = "You're all caught up. New service request updates will appear here.";
      list.append(empty);
      return;
    }

    notifications.forEach(item => {
      const isRead = read.has(item.id);
      const row = document.createElement("article");
      row.className = "dashboard-notification-item" + (isRead ? "" : " unread");

      const icon = document.createElement("span");
      icon.className = "dashboard-notification-icon " + (item.status === "pending" ? "request" : "info");
      icon.innerHTML = item.status === "pending" ?
        '<i class="fa-regular fa-calendar-check"></i>' :
        '<i class="fa-solid fa-circle-info"></i>';

      const copy = document.createElement("div");
      copy.className = "dashboard-notification-copy";
      const title = document.createElement("strong");
      title.textContent = item.title;
      const body = document.createElement("p");
      body.textContent = item.body;
      const time = document.createElement("small");
      time.textContent = formatDate(item.date);
      copy.append(title, body, time);
      row.append(icon, copy);

      if (!isRead) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Mark read";
        button.addEventListener("click", () => {
          const next = readIds();
          next.add(item.id);
          saveReadIds(next).catch(error => setMessage(error.message, "error"));
        });
        row.append(button);
      }
      list.append(row);
    });
  }

  function renderRecentActivity() {
    if (!recentHost) return;
    recentHost.replaceChildren();
    if (!notifications.length) {
      const empty = document.createElement("p");
      empty.className = "dashboard-empty-activity";
      empty.textContent = "No recent customer activity yet.";
      recentHost.append(empty);
      return;
    }
    notifications.slice(0, 3).forEach(item => {
      const link = document.createElement("a");
      link.href = "professional-requests.html";
      link.className = "dashboard-recent-item";
      const dot = document.createElement("span");
      dot.className = "dashboard-recent-dot" + (readIds().has(item.id) ? "" : " unread");
      const copy = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = item.title;
      const detail = document.createElement("small");
      detail.textContent = item.body;
      copy.append(title, detail);
      const time = document.createElement("time");
      time.textContent = formatDate(item.date);
      link.append(dot, copy, time);
      recentHost.append(link);
    });
  }

  function setMessage(text, type = "") {
    if (!message) return;
    message.textContent = text;
    message.className = "dashboard-request-message" + (type ? " " + type : "");
  }

  async function loadNotifications(force = false) {
    if (!activeUser || loading || (!force && Date.now() - lastLoadedAt < 15000)) return;
    loading = true;
    if (list && !notifications.length) {
      list.replaceChildren();
      const loadingState = document.createElement("p");
      loadingState.className = "dashboard-empty-activity";
      loadingState.textContent = "Loading your notifications…";
      list.append(loadingState);
    }
    try {
      const token = await activeUser.getIdToken();
      const response = await fetch("/api/professional-service-requests", {
        headers: {
          Authorization: "Bearer " + token
        },
        cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load notifications.");

      const readResponse = await fetch("/api/professional-notification-reads", {
        headers: {
          Authorization: "Bearer " + token
        },
        cache: "no-store"
      });
      const readData = await readResponse.json().catch(() => ({}));
      if (!readResponse.ok) throw new Error(readData.error || "Could not load notification read status.");
      readNotificationIds = new Set(readData.readIds || []);

      notifications = (data.requests || []).map(request => {
        const status = ["pending", "accepted", "declined"].includes(request.status) ? request.status : "pending";
        const title = status === "pending" ?
          "New service request received" :
          status === "accepted" ? "Service request accepted" : "Service request declined";
        const customer = request.customerName || "A customer";
        const description = request.serviceDescription || "Service details not provided";
        return {
          id: request.id + ":" + status + ":" + (request.updatedAt || request.createdAt || ""),
          status,
          title,
          body: customer + " · " + description,
          date: status === "pending" ? request.createdAt : (request.updatedAt || request.createdAt)
        };
      });
      lastLoadedAt = Date.now();
      setMessage("");
      render();
      renderRecentActivity();
    } catch (error) {
      console.error("Professional notifications could not be loaded:", error);
      setMessage(error.message || "Notifications could not be loaded. Please try again.", "error");
      if (list) {
        list.replaceChildren();
        const failure = document.createElement("p");
        failure.className = "dashboard-empty-activity";
        failure.textContent = "We couldn't load your notifications. Check your connection and try again.";
        list.append(failure);
      }
      navCounts.forEach(node => {
        node.hidden = true;
      });
      if (unreadTotal) unreadTotal.textContent = "—";
    } finally {
      loading = false;
    }
  }

  markAllButton ?.addEventListener("click", () => {
    saveReadIds(new Set([...readIds(), ...notifications.map(item => item.id)]))
      .then(() => setMessage("All notifications marked as read."))
      .catch(error => setMessage(error.message, "error"));
  });

  onAuthStateChanged(auth, user => {
    activeUser = user;
    notifications = [];
    readNotificationIds = new Set();
    lastLoadedAt = 0;
    if (user) loadNotifications(true);
    else {
      navCounts.forEach(node => {
        node.hidden = true;
      });
      if (unreadTotal) unreadTotal.textContent = "0";
    }
  });

  window.addEventListener("focus", () => loadNotifications(true));
  window.addEventListener("pageshow", () => loadNotifications(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") loadNotifications(true);
  });
  window.addEventListener("ib-connect:service-requests-updated", () => loadNotifications(true));
  window.setInterval(() => loadNotifications(true), 60000);

  const preferenceKey = uid => "ibconnect_notification_preferences_" + uid;
  const preferenceIds = ["pref-whatsapp", "pref-sms", "pref-email"];
  onAuthStateChanged(auth, user => {
    if (!user) return;
    let preferences = {};
    try {
      preferences = JSON.parse(localStorage.getItem(preferenceKey(user.uid)) || "{}");
    } catch {}
    preferenceIds.forEach(id => {
      const input = document.getElementById(id);
      if (input && Object.hasOwn(preferences, id)) input.checked = Boolean(preferences[id]);
    });
  });

  document.getElementById("save-notification-preferences") ?.addEventListener("click", () => {
    if (!activeUser) return;
    const preferences = {};
    preferenceIds.forEach(id => {
      preferences[id] = Boolean(document.getElementById(id) ?.checked);
    });
    const status = document.getElementById("notification-preference-message");
    try {
      localStorage.setItem(preferenceKey(activeUser.uid), JSON.stringify(preferences));
      if (status) status.textContent = "WhatsApp and SMS preferences saved on this device. Browser push is managed above.";
    } catch {
      if (status) status.textContent = "Could not save preferences on this device.";
    }
  });
})();