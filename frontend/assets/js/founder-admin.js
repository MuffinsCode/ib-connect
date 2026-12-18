import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, doc, updateDoc, serverTimestamp } from "firebase/firestore";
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

    const featuredCount = approved.filter((item) => item.featuredOnHomepage === true).length;
    const pendingCount = applications.filter((item) => item.status === "pending").length;
    setText("founder-total-count", approved.length);
    setText("founder-verified-count", approved.length);
    setText("founder-pending-count", pendingCount);

    if (!approved.length) {
      tableBody.innerHTML = '<tr><td colspan="9">No approved professionals have been published yet.</td></tr>';
      return;
    }

    tableBody.innerHTML = approved.map((item) => {
      const rating = Number(item.averageRating || 0);
      const reviews = Number(item.totalReviews || 0);
      const ratingLabel = reviews > 0 ? `${rating.toFixed(1)} / 5 · ${reviews} reviews` : "No reviews yet";
      const isFeatured = item.featuredOnHomepage === true;
      return `
        <tr>
          <td><strong>${escapeHTML(item.businessName || item.fullName || "Unnamed business")}</strong></td>
          <td>${escapeHTML(item.category || "—")}</td>
          <td>${escapeHTML(item.location || "—")}</td>
          <td>${escapeHTML(ratingLabel)}</td>
          <td>${Number(item.profileViews || 0).toLocaleString("en-NG")}</td>
          <td><span class="record-badge">Firestore</span></td>
          <td><span class="status-badge">Approved · Active</span></td>
          <td>
            <button class="btn ${isFeatured ? "btn-primary" : "btn-outline"}" type="button"
              data-homepage-feature-toggle data-uid="${escapeHTML(item.id)}" data-featured="${isFeatured}"
              aria-pressed="${isFeatured}">
              <i class="fa-solid ${isFeatured ? "fa-star" : "fa-star"}"></i>
              ${isFeatured ? "Featured" : "Feature"}
            </button>
          </td>
          <td><span class="muted">${escapeHTML(formatDate(item.createdAt))}</span></td>
        </tr>`;
    }).join("");

    setText("homepage-featured-count", `${featuredCount} / 3`);
  }

  tableBody.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-homepage-feature-toggle]");
    if (!button || button.disabled) return;

    const uid = button.dataset.uid;
    const currentlyFeatured = button.dataset.featured === "true";
    const featuredCount = professionals.filter((item) =>
      item.verificationStatus === "approved" &&
      item.accountStatus === "active" &&
      item.featuredOnHomepage === true
    ).length;

    if (!currentlyFeatured && featuredCount >= 3) {
      window.alert("You can feature a maximum of 3 professionals on the homepage. Unfeature one first.");
      return;
    }

    button.disabled = true;
    button.textContent = currentlyFeatured ? "Removing…" : "Featuring…";
    try {
      await updateDoc(doc(db, "professionals", uid), {
        featuredOnHomepage: !currentlyFeatured,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Homepage feature update failed:", error);
      window.alert("Could not update this homepage feature. Please try again.");
      button.disabled = false;
      button.textContent = currentlyFeatured ? "Featured" : "Feature";
    }
  });

  onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    try {
      const token = await user.getIdTokenResult();
      if (token.claims.role !== "founder_admin") {
        tableBody.innerHTML = '<tr><td colspan="9">Founder access could not be verified.</td></tr>';
        return;
      }

      tableBody.innerHTML = '<tr><td colspan="9">Connecting to live professional records…</td></tr>';

      onSnapshot(collection(db, "professionals"), (snapshot) => {
        professionals = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
        professionalsReady = true;
        renderFounderDirectory();
      }, (error) => {
        console.error("Live professional updates failed:", error);
        tableBody.innerHTML = '<tr><td colspan="9">Could not receive live professional updates.</td></tr>';
      });

      onSnapshot(collection(db, "professionalApplications"), (snapshot) => {
        applications = snapshot.docs.map((entry) => entry.data());
        applicationsReady = true;
        renderFounderDirectory();
      }, (error) => {
        console.error("Live application updates failed:", error);
        tableBody.innerHTML = '<tr><td colspan="9">Could not receive live application updates.</td></tr>';
      });
    } catch (error) {
      console.error("Founder directory access check failed:", error);
      tableBody.innerHTML = '<tr><td colspan="9">Founder access could not be verified.</td></tr>';
    }
  });
}
