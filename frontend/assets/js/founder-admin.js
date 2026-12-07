import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase.js";

const tableBody = document.getElementById("founder-artisan-list");

if (tableBody) {
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = String(value);
  };

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const formatDate = (value) => {
    if (!value?.toDate) return "Live Firestore record";
    return value.toDate().toLocaleDateString("en-NG", {
      day: "numeric", month: "short", year: "numeric"
    });
  };

  let professionals = [];
  let applications = [];
  let professionalsReady = false;
  let applicationsReady = false;

  function renderFounderDirectory() {
    if (!professionalsReady || !applicationsReady) return;

    const approved = professionals
      .filter((item) => item.verificationStatus === "approved" && item.accountStatus === "active")
      .sort((a, b) => String(a.businessName || "").localeCompare(String(b.businessName || "")));

    const pendingCount = applications.filter((item) => item.status === "pending").length;
    setText("founder-total-count", approved.length);
    setText("founder-verified-count", approved.length);
    setText("founder-pending-count", pendingCount);

    if (!approved.length) {
      tableBody.innerHTML = '<tr><td colspan="8">No approved professionals have been published yet.</td></tr>';
      return;
    }

    tableBody.innerHTML = approved.map((item) => {
      const rating = Number(item.averageRating || 0);
      const reviews = Number(item.totalReviews || 0);
      const ratingLabel = reviews > 0 ? `${rating.toFixed(1)} / 5 · ${reviews} reviews` : "No reviews yet";
      return `
        <tr>
          <td><strong>${escapeHTML(item.businessName || item.fullName || "Unnamed business")}</strong></td>
          <td>${escapeHTML(item.category || "—")}</td>
          <td>${escapeHTML(item.location || "—")}</td>
          <td>${escapeHTML(ratingLabel)}</td>
          <td>${Number(item.profileViews || 0).toLocaleString("en-NG")}</td>
          <td><span class="record-badge">Firestore</span></td>
          <td><span class="status-badge">Approved · Active</span></td>
          <td><span class="muted">${escapeHTML(formatDate(item.createdAt))}</span></td>
        </tr>`;
    }).join("");
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    try {
      const token = await user.getIdTokenResult();
      if (token.claims.role !== "founder_admin") {
        tableBody.innerHTML = '<tr><td colspan="8">Founder access could not be verified.</td></tr>';
        return;
      }

      tableBody.innerHTML = '<tr><td colspan="8">Connecting to live professional records…</td></tr>';

      onSnapshot(collection(db, "professionals"), (snapshot) => {
        professionals = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
        professionalsReady = true;
        renderFounderDirectory();
      }, (error) => {
        console.error("Live professional updates failed:", error);
        tableBody.innerHTML = '<tr><td colspan="8">Could not receive live professional updates.</td></tr>';
      });

      onSnapshot(collection(db, "professionalApplications"), (snapshot) => {
        applications = snapshot.docs.map((entry) => entry.data());
        applicationsReady = true;
        renderFounderDirectory();
      }, (error) => {
        console.error("Live application updates failed:", error);
        tableBody.innerHTML = '<tr><td colspan="8">Could not receive live application updates.</td></tr>';
      });
    } catch (error) {
      console.error("Founder directory access check failed:", error);
      tableBody.innerHTML = '<tr><td colspan="8">Founder access could not be verified.</td></tr>';
    }
  });
}
