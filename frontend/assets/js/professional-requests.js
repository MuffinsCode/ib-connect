import {
  auth
} from "./firebase.js";
import {
  onAuthStateChanged
} from "firebase/auth";

const list = document.getElementById("dashboard-request-list");
const summary = document.getElementById("requests-summary");
const message = document.getElementById("requests-message");
const countBadge = document.getElementById("requests-nav-count");
let activeUser = null;
let loadingRequests = false;

const safe = value => String(value ?? "");
const dateLabel = value => {
  if (!value) return "Date not specified";
  const date = new Date(value + "T00:00:00");
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
};
const setMessage = (text, type = "") => {
  if (!message) return;
  message.textContent = text;
  message.className = "dashboard-request-message" + (type ? " " + type : "");
};
async function api(path, options = {}) {
  const token = await activeUser.getIdToken();
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}

function render(requests) {
  if (!list) return;
  list.replaceChildren();
  const pending = requests.filter(item => item.status === "pending").length;
  if (summary) summary.textContent = requests.length + " request" + (requests.length === 1 ? "" : "s") + " · " + pending + " pending";
  if (countBadge) {
    countBadge.textContent = pending;
    countBadge.hidden = pending === 0;
  }
  if (!requests.length) {
    const empty = document.createElement("div");
    empty.className = "dashboard-empty-activity";
    empty.textContent = "No service requests yet. New customer requests will appear here.";
    list.append(empty);
    return;
  }
  requests.forEach(item => {
    const card = document.createElement("article");
    card.className = "dashboard-request-card";
    const top = document.createElement("div");
    top.className = "dashboard-request-top";
    const heading = document.createElement("div");
    const ref = document.createElement("span");
    ref.className = "dashboard-request-ref";
    ref.textContent = "REQUEST · " + safe(item.reference);
    const title = document.createElement("h3");
    title.textContent = "Service request";
    heading.append(ref, title);
    const status = document.createElement("span");
    status.className = "dashboard-request-status " + item.status;
    status.textContent = item.status.charAt(0).toUpperCase() + item.status.slice(1);
    top.append(heading, status);
    const meta = document.createElement("div");
    meta.className = "dashboard-request-meta";
    [
      ["fa-user", item.customerName],
      ["fa-phone", item.customerPhone],
      ["fa-envelope", item.customerEmail || "Email not provided"],
      ["fa-calendar", dateLabel(item.serviceDate)]
    ].forEach(([icon, value]) => {
      const span = document.createElement("span");
      const i = document.createElement("i");
      i.className = "fa-solid " + icon;
      span.append(i, document.createTextNode(" " + safe(value)));
      meta.append(span);
    });
    const description = document.createElement("p");
    description.className = "dashboard-request-description";
    description.textContent = item.serviceDescription;
    card.append(top, meta, description);
    const actions = document.createElement("div");
    actions.className = "dashboard-request-actions";
    const call = document.createElement("a");
    call.className = "dashboard-request-whatsapp";
    call.href = "tel:" + safe(item.customerPhone).replace(/[^+\d]/g, "");
    call.textContent = "Call customer";
    actions.append(call);
    if (item.status === "pending") {
      [
        ["accepted", "Accept request"],
        ["declined", "Decline"]
      ].forEach(([value, label]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = value === "accepted" ? "btn btn-primary" : "dashboard-request-secondary";
        button.textContent = label;
        button.addEventListener("click", async () => {
          button.disabled = true;
          setMessage("Updating request…");
          try {
            const result = await api("/api/update-service-request", {
              method: "PATCH",
              body: JSON.stringify({
                requestId: item.id,
                status: value
              })
            });
            await loadRequests();
            window.dispatchEvent(new Event("ib-connect:service-requests-updated"));
            setMessage("Request marked as " + value + (result.emailSent ? ". Customer email notification sent." : ". Email notification is not configured yet."), "success");
          } catch (error) {
            button.disabled = false;
            setMessage(error.message, "error");
          }
        });
        actions.append(button);
      });
    }
    card.append(actions);
    list.append(card);
  });
}
async function loadRequests() {
  if (!activeUser || loadingRequests) return;
  loadingRequests = true;
  if (list) list.setAttribute("aria-busy", "true");
  setMessage("Loading service requests...");
  try {
    const data = await api("/api/professional-service-requests");
    render(data.requests || []);
    setMessage("");
    window.dispatchEvent(new Event("ib-connect:service-requests-updated"));
  } catch (error) {
    setMessage(error.message, "error");
    if (list) {
      list.replaceChildren();
      const state = document.createElement("div");
      state.className = "dashboard-empty-activity";
      const copy = document.createElement("p");
      copy.textContent = "We couldn't load your service requests. Check your connection and try again.";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "dashboard-request-secondary";
      retry.textContent = "Try again";
      retry.addEventListener("click", loadRequests);
      state.append(copy, retry);
      list.append(state);
    }
    if (countBadge) countBadge.hidden = true;
    if (summary) summary.textContent = "Requests unavailable";
  } finally {
    loadingRequests = false;
    if (list) list.removeAttribute("aria-busy");
  }
}
onAuthStateChanged(auth, user => {
  activeUser = user;
  if (user) loadRequests();
});
window.addEventListener("focus", () => {
  if (activeUser) loadRequests();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && activeUser) loadRequests();
});
window.setInterval(() => {
  if (activeUser) loadRequests();
}, 60000);