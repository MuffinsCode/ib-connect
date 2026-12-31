import {
  onAuthStateChanged
} from "firebase/auth";
import {
  auth
} from "./firebase.js";

const fields = {
  profileViews: "analytics-profile-views",
  whatsappClicks: "analytics-whatsapp-clicks",
  phoneClicks: "analytics-phone-clicks",
  bookingFormOpens: "analytics-booking-opens"
};
const setText = (id, value) => {
  const element = document.getElementById(id);
  if (element) element.textContent = String(value);
};
const formatCount = value => Math.max(0, Number(value) || 0).toLocaleString("en-NG");

function renderTrend(days) {
  const host = document.getElementById("professional-analytics-trend");
  if (!host) return;
  host.replaceChildren();
  const max = Math.max(1, ...(days || []).map(day => Number(day.profileViews) || 0));
  (days || []).forEach(day => {
    const column = document.createElement("div");
    column.style.cssText = "flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:5px";
    const bar = document.createElement("div");
    const value = Number(day.profileViews) || 0;
    bar.style.cssText = `width:100%;max-width:28px;min-height:3px;height:${Math.max(3, value / max * 100)}%;background:var(--primary,#2563eb);border-radius:5px 5px 0 0`;
    bar.title = `${day.date}: ${formatCount(value)} profile views`;
    const label = document.createElement("small");
    label.textContent = day.date.slice(8);
    label.style.cssText = "font-size:10px;opacity:.7";
    column.append(bar, label);
    host.append(column);
  });
}

async function loadAnalytics(user) {
  if (!user) return;
  try {
    const token = await user.getIdToken();
    const response = await fetch("/api/professional-analytics", {
      headers: {
        Authorization: `Bearer ${token}`
      },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      Object.values(fields).forEach(id => setText(id, "—"));
      setText("analytics-updated", data.error || "Analytics are not available right now.");
      return;
    }
    Object.entries(fields).forEach(([field, id]) => setText(id, formatCount(data[field])));
    const reviews = Number(data.totalReviews) || 0;
    const rating = Number(data.averageRating) || 0;
    setText("analytics-rating", reviews ? `${rating.toFixed(1)} / 5 · ${formatCount(reviews)} reviews` : "New");
    setText("analytics-updated", data.updatedAt ? `Updated ${new Date(data.updatedAt).toLocaleString("en-NG")}` : "Live totals · Updated automatically");
    renderTrend(data.dailyTrend);
  } catch (error) {
    console.error("Professional analytics could not be loaded:", error);
    setText("analytics-updated", "Analytics could not be loaded. Please refresh the page.");
  }
}
onAuthStateChanged(auth, user => {
  if (!user) return;
  loadAnalytics(user);
  window.addEventListener("focus", () => loadAnalytics(user));
  window.setInterval(() => loadAnalytics(user), 60000);
});