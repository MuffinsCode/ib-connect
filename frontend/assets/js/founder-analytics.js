import {
  onAuthStateChanged
} from "firebase/auth";
import {
  auth
} from "./firebase.js";
const number = value => Math.max(0, Number(value) || 0).toLocaleString("en-NG");
const set = (id, value) => {
  const node = document.getElementById(id);
  if (node) node.textContent = String(value);
};

function renderList(id, items, metric) {
  const host = document.getElementById(id);
  if (!host) return;
  host.replaceChildren();
  if (!items ?.length) {
    host.textContent = "No activity recorded yet.";
    return;
  }
  const list = document.createElement("ol");
  list.style.paddingLeft = "22px";
  list.style.marginTop = "10px";
  items.forEach(item => {
    const row = document.createElement("li");
    row.style.marginBottom = "9px";
    const name = document.createElement("strong");
    name.textContent = item.businessName;
    const details = document.createElement("span");
    const count = metric === "contactClicks" ? (Number(item.whatsappClicks) || 0) + (Number(item.phoneClicks) || 0) : item[metric];
    details.textContent = ` — ${number(count)} ${metric === "profileViews" ? "views" : "contacts"}`;
    row.append(name, details);
    list.append(row);
  });
  host.append(list);
}

function renderTrend(days) {
  const host = document.getElementById("founder-analytics-trend");
  if (!host) return;
  host.replaceChildren();
  const max = Math.max(1, ...(days || []).map(day => Number(day.profileViews) || 0));
  (days || []).forEach(day => {
    const column = document.createElement("div");
    column.style.cssText = "flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:5px";
    const value = Number(day.profileViews) || 0;
    const bar = document.createElement("div");
    bar.style.cssText = `width:100%;max-width:28px;min-height:3px;height:${Math.max(3,value/max*100)}%;background:var(--primary,#2563eb);border-radius:5px 5px 0 0`;
    bar.title = `${day.date}: ${number(value)} profile views`;
    const label = document.createElement("small");
    label.textContent = day.date.slice(8);
    label.style.cssText = "font-size:10px;opacity:.7";
    column.append(bar, label);
    host.append(column);
  });
}
async function load(user) {
  try {
    const token = await user.getIdToken();
    const response = await fetch("/api/founder-analytics", {
      headers: {
        Authorization: `Bearer ${token}`
      },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Founder analytics could not be loaded.");
    set("founder-analytics-views", number(data.totals.profileViews));
    set("founder-analytics-whatsapp", number(data.totals.whatsappClicks));
    set("founder-analytics-phone", number(data.totals.phoneClicks));
    set("founder-analytics-forms", number(data.totals.bookingFormOpens));
    renderTrend(data.dailyTrend);
    renderList("founder-most-viewed", data.mostViewed, "profileViews");
    renderList("founder-most-contacted", data.mostContacted, "contactClicks");
    set("founder-analytics-updated", `Updated ${new Date(data.updatedAt).toLocaleString("en-NG")}`);
  } catch (error) {
    console.error("Founder analytics failed:", error);
    set("founder-analytics-updated", error.message);
    renderList("founder-most-viewed", [], "profileViews");
    renderList("founder-most-contacted", [], "contactClicks");
  }
}
onAuthStateChanged(auth, user => {
  if (!user) return;
  load(user);
  window.setInterval(() => load(user), 60000);
});