import {
  onAuthStateChanged
} from "firebase/auth";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  serverTimestamp
} from "firebase/firestore";
import {
  auth,
  db
} from "./firebase.js";

const tableBody = document.getElementById("founder-artisan-list");

if (tableBody) {
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = String(value);
  };

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

  const formatDate = (value) => {
    if (!value ?.toDate) return "—";
    return value.toDate().toLocaleDateString("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  };

  let professionals = [];
  let applications = [];
  let currentFounder = null;
  let professionalsReady = false;
  let applicationsReady = false;

  function renderFounderDirectory() {
    if (!professionalsReady || !applicationsReady) return;

    // Keep inactive approved profiles visible here so the Founder can reactivate them.
    const approved = professionals
      .filter((item) => item.verificationStatus === "approved")
      .sort((a, b) => String(a.businessName || "").localeCompare(String(b.businessName || "")));

    const active = approved.filter((item) => item.accountStatus === "active");
    const featuredCount = active.filter((item) => item.featuredOnHomepage === true).length;
    const pendingCount = applications.filter((item) => item.status === "pending").length;
    setText("founder-total-count", approved.length);
    setText("founder-verified-count", active.length);
    setText("founder-pending-count", pendingCount);

    if (!approved.length) {
      tableBody.innerHTML = '<tr><td colspan="10">No approved professionals have been published yet.</td></tr>';
      setText("homepage-featured-count", "0 / 3");
      return;
    }

    tableBody.innerHTML = approved.map((item) => {
      const rating = Number(item.averageRating || 0);
      const reviews = Number(item.totalReviews || 0);
      const ratingLabel = reviews > 0 ? `${rating.toFixed(1)} / 5 · ${reviews} reviews` : "No reviews yet";
      const isFeatured = item.featuredOnHomepage === true && item.accountStatus === "active";
      const isActive = item.accountStatus === "active";
      return `
        <tr class="${isActive ? "" : "founder-profile-inactive"}">
          <td><strong>${escapeHTML(item.businessName || item.fullName || "Unnamed business")}</strong></td>
          <td>${escapeHTML(item.category || "—")}</td>
          <td>${escapeHTML(item.location || "—")}</td>
          <td>${escapeHTML(ratingLabel)}</td>
          <td>${Number(item.profileViews || 0).toLocaleString("en-NG")}</td>
          <td><span class="record-badge">Firestore</span></td>
          <td><span class="status-badge ${isActive ? "" : "founder-inactive-badge"}">${isActive ? "Approved · Active" : "Approved · Inactive"}</span></td>
          <td>
            ${isActive ? `
              <button class="btn ${isFeatured ? "btn-primary" : "btn-outline"}" type="button"
                data-homepage-feature-toggle data-uid="${escapeHTML(item.id)}" data-featured="${isFeatured}"
                aria-pressed="${isFeatured}">
                <i class="fa-solid fa-star"></i> ${isFeatured ? "Featured" : "Feature"}
              </button>` : '<span class="muted">Not featured</span>'}
          </td>
          <td><span class="muted">${escapeHTML(formatDate(item.createdAt))}</span></td>
          <td>
            <div class="founder-directory-actions">
              <button class="founder-directory-btn founder-edit-btn" type="button" data-edit-profile="${escapeHTML(item.id)}">
                <i class="fa-solid fa-pen"></i> Edit
              </button>
              <button class="founder-directory-btn ${isActive ? "founder-deactivate-btn" : "founder-activate-btn"}"
                type="button" data-toggle-account-status data-uid="${escapeHTML(item.id)}" data-active="${isActive}">
                <i class="fa-solid ${isActive ? "fa-user-slash" : "fa-user-check"}"></i>
                ${isActive ? "Deactivate" : "Reactivate"}
              </button>
            </div>
          </td>
        </tr>`;
    }).join("");

    setText("homepage-featured-count", `${featuredCount} / 3`);
  }

  async function editProfessional(uid, button) {
    const profile = professionals.find((item) => item.id === uid);
    if (!profile) return;

    const businessName = window.prompt("Business name:", profile.businessName || "");
    if (businessName === null) return;
    const category = window.prompt("Category:", profile.category || "");
    if (category === null) return;
    const location = window.prompt("Business location:", profile.location || "");
    if (location === null) return;
    const phone = window.prompt("Phone number:", profile.phone || "");
    if (phone === null) return;
    const description = window.prompt("Business description:", profile.description || "");
    if (description === null) return;
    const services = window.prompt("Services (separate each with a comma):",
      Array.isArray(profile.services) ? profile.services.join(", ") : "");

    if (services === null) return;
    if (businessName.trim().length < 2 || !category.trim() || !location.trim() ||
      !phone.trim() || description.trim().length < 1 || description.trim().length > 600) {
      window.alert("Please provide a business name, category, location, phone number and a description (maximum 600 characters).");
      return;
    }

    button.disabled = true;
    try {
      const updates = {
        businessName: businessName.trim(),
        category: category.trim(),
        location: location.trim(),
        phone: phone.trim(),
        description: description.trim(),
        services: services.split(",").map((value) => value.trim()).filter(Boolean),
        updatedAt: serverTimestamp()
      };
      if (String(profile.whatsapp || "") === String(profile.phone || "")) {
        updates.whatsapp = phone.trim();
      }
      await updateDoc(doc(db, "professionals", uid), updates);
      window.alert("Professional profile updated successfully.");
    } catch (error) {
      console.error("Professional profile edit failed:", error);
      window.alert("Could not update this profile. Please try again.");
    } finally {
      button.disabled = false;
    }
  }

  async function toggleProfessionalStatus(uid, button) {
    const currentlyActive = button.dataset.active === "true";
    const nextStatus = currentlyActive ? "inactive" : "active";
    const profile = professionals.find((item) => item.id === uid);
    if (!profile) return;

    const action = currentlyActive ? "deactivate" : "reactivate";
    const confirmation = currentlyActive ?
      `Deactivate ${profile.businessName || "this professional"}? Their profile will be hidden from the public directory, but their record and data will be kept. You can reactivate them later.` :
      `Reactivate ${profile.businessName || "this professional"}? Their approved profile will become visible in the public directory again.`;

    if (!window.confirm(confirmation)) return;

    button.disabled = true;
    try {
      await updateDoc(doc(db, "professionals", uid), {
        accountStatus: nextStatus,
        featuredOnHomepage: currentlyActive ? false : (profile.featuredOnHomepage === true),
        deactivatedAt: currentlyActive ? serverTimestamp() : null,
        deactivatedBy: currentlyActive ? currentFounder.uid : null,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error(`Professional account ${action} failed:`, error);
      window.alert(`Could not ${action} this account. Please try again.`);
      button.disabled = false;
    }
  }

  tableBody.addEventListener("click", async (event) => {
    const editButton = event.target.closest("[data-edit-profile]");
    if (editButton && !editButton.disabled) {
      await editProfessional(editButton.dataset.editProfile, editButton);
      return;
    }

    const statusButton = event.target.closest("[data-toggle-account-status]");
    if (statusButton && !statusButton.disabled) {
      await toggleProfessionalStatus(statusButton.dataset.uid, statusButton);
      return;
    }

    const featureButton = event.target.closest("[data-homepage-feature-toggle]");
    if (!featureButton || featureButton.disabled) return;

    const uid = featureButton.dataset.uid;
    const currentlyFeatured = featureButton.dataset.featured === "true";
    const featuredCount = professionals.filter((item) =>
      item.verificationStatus === "approved" &&
      item.accountStatus === "active" &&
      item.featuredOnHomepage === true
    ).length;

    if (!currentlyFeatured && featuredCount >= 3) {
      window.alert("You can feature a maximum of 3 professionals on the homepage. Unfeature one first.");
      return;
    }

    featureButton.disabled = true;
    featureButton.textContent = currentlyFeatured ? "Removing…" : "Featuring…";
    try {
      await updateDoc(doc(db, "professionals", uid), {
        featuredOnHomepage: !currentlyFeatured,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Homepage feature update failed:", error);
      window.alert("Could not update this homepage feature. Please try again.");
      featureButton.disabled = false;
      featureButton.textContent = currentlyFeatured ? "Featured" : "Feature";
    }
  });

  onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    try {
      const token = await user.getIdTokenResult();
      if (token.claims.role !== "founder_admin") {
        tableBody.innerHTML = '<tr><td colspan="10">Founder access could not be verified.</td></tr>';
        return;
      }

      currentFounder = user;
      tableBody.innerHTML = '<tr><td colspan="10">Connecting to live professional records…</td></tr>';

      onSnapshot(collection(db, "professionals"), (snapshot) => {
        professionals = snapshot.docs.map((entry) => ({
          id: entry.id,
          ...entry.data()
        }));
        professionalsReady = true;
        renderFounderDirectory();
      }, (error) => {
        console.error("Live professional updates failed:", error);
        tableBody.innerHTML = '<tr><td colspan="10">Could not receive live professional updates.</td></tr>';
      });

      onSnapshot(collection(db, "professionalApplications"), (snapshot) => {
        applications = snapshot.docs.map((entry) => entry.data());
        applicationsReady = true;
        renderFounderDirectory();
      }, (error) => {
        console.error("Live application updates failed:", error);
        tableBody.innerHTML = '<tr><td colspan="10">Could not receive live application updates.</td></tr>';
      });
    } catch (error) {
      console.error("Founder directory access check failed:", error);
      tableBody.innerHTML = '<tr><td colspan="10">Founder access could not be verified.</td></tr>';
    }
  });
}