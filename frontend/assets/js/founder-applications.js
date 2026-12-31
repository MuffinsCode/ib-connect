import {
  onAuthStateChanged
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp
} from "firebase/firestore";
import {
  auth,
  db
} from "./firebase.js";

const root = document.getElementById("founder-applications");
if (root) {
  const list = document.getElementById("founder-application-list");
  const feedback = document.getElementById("founder-application-feedback");
  const refreshButton = document.getElementById("refresh-founder-applications");
  const counts = {
    pending: document.getElementById("application-pending-count"),
    approved: document.getElementById("application-approved-count"),
    rejected: document.getElementById("application-rejected-count")
  };

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

  const dateLabel = (value) => {
    if (!value ?.toDate) return "Date unavailable";
    return value.toDate().toLocaleString("en-NG", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  };

  const setFeedback = (message, isError = false) => {
    feedback.textContent = message;
    feedback.classList.toggle("is-error", isError);
  };

  function renderApplications(applications) {
    const pending = applications.filter((item) => item.status === "pending");
    counts.pending.textContent = pending.length;
    counts.approved.textContent = applications.filter((item) => item.status === "approved").length;
    counts.rejected.textContent = applications.filter((item) => item.status === "rejected").length;

    if (!pending.length) {
      list.innerHTML = '<div class="founder-applications-empty"><i class="fa-regular fa-circle-check"></i><h3>All caught up</h3><p>There are no pending professional applications right now.</p></div>';
      return;
    }

    list.innerHTML = pending.map((application) => {
      const services = Array.isArray(application.services) ? application.services : [];
      return `
        <article class="founder-application-card" data-application-card="${escapeHTML(application.uid)}">
          <div class="founder-application-top">
            <div><span class="application-status pending">Pending review</span>
              <h3>${escapeHTML(application.businessName)}</h3>
              <p class="application-category">${escapeHTML(application.category)} · ${escapeHTML(application.location)}</p>
            </div>
            <span class="application-date">Submitted ${escapeHTML(dateLabel(application.submittedAt))}</span>
          </div>
          <div class="founder-application-details">
            <div><span>Applicant</span><strong>${escapeHTML(application.fullName)}</strong></div>
            <div><span>Email</span><strong><a href="mailto:${escapeHTML(application.email)}">${escapeHTML(application.email)}</a></strong></div>
            <div><span>Phone</span><strong>${escapeHTML(application.phone)}</strong></div>
            <div><span>WhatsApp</span><strong>${escapeHTML(application.whatsapp || "Not provided")}</strong></div>
          </div>
          <div class="application-description"><span>About the business</span><p>${escapeHTML(application.description)}</p></div>
          <div class="application-services"><span>Services offered</span><div>${services.map((service) => `<span>${escapeHTML(service)}</span>`).join("") || "No services listed"}</div></div>
          <div class="founder-application-actions">
            <button class="btn btn-primary" type="button" data-application-action="approve" data-uid="${escapeHTML(application.uid)}"><i class="fa-solid fa-check"></i> Approve & publish</button>
            <button class="btn btn-light application-reject-btn" type="button" data-application-action="reject" data-uid="${escapeHTML(application.uid)}"><i class="fa-solid fa-xmark"></i> Reject application</button>
          </div>
        </article>`;
    }).join("");
  }

  async function loadApplications() {
    list.innerHTML = '<p class="muted">Loading applications…</p>';
    refreshButton.disabled = true;
    try {
      const snapshot = await getDocs(collection(db, "professionalApplications"));
      const applications = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
      }));
      applications.sort((a, b) => {
        const aTime = a.submittedAt ?.toMillis ?.() ?? 0;
        const bTime = b.submittedAt ?.toMillis ?.() ?? 0;
        return bTime - aTime;
      });
      renderApplications(applications);
      setFeedback(`Loaded ${applications.length} application(s).`);
    } catch (error) {
      console.error("Could not load professional applications:", error);
      list.innerHTML = '<p class="application-load-error">Applications could not be loaded. Refresh the page or try again.</p>';
      setFeedback("Unable to retrieve applications. Check your connection and Founder access.", true);
    } finally {
      refreshButton.disabled = false;
    }
  }

  async function reviewApplication(uid, decision, button) {
    const approve = decision === "approve";
    const confirmation = approve ?
      "Approve this application and publish the professional profile in the directory?" :
      "Reject this professional application? The applicant account will remain unable to access the professional workspace.";
    if (!window.confirm(confirmation)) return;

    const card = button.closest("[data-application-card]");
    const buttons = card.querySelectorAll("button");
    buttons.forEach((item) => {
      item.disabled = true;
    });
    button.textContent = approve ? "Approving…" : "Rejecting…";
    setFeedback(approve ? "Approving application…" : "Rejecting application…");

    const applicationRef = doc(db, "professionalApplications", uid);
    const userRef = doc(db, "users", uid);
    const professionalRef = doc(db, "professionals", uid);

    try {
      await runTransaction(db, async (transaction) => {
        const applicationSnapshot = await transaction.get(applicationRef);
        const userSnapshot = await transaction.get(userRef);

        if (!applicationSnapshot.exists()) throw new Error("This application no longer exists.");
        if (!userSnapshot.exists()) throw new Error("The applicant user record is missing.");

        const application = applicationSnapshot.data();
        if (application.status !== "pending") {
          throw new Error("This application has already been reviewed. Refresh the list.");
        }

        const reviewedStatus = approve ? "approved" : "rejected";
        transaction.update(applicationRef, {
          status: reviewedStatus,
          reviewedAt: serverTimestamp(),
          reviewedBy: auth.currentUser.uid
        });
        transaction.update(userRef, {
          accountStatus: approve ? "active" : "rejected",
          updatedAt: serverTimestamp()
        });

        if (approve) {
          transaction.set(professionalRef, {
            uid,
            fullName: application.fullName,
            email: application.email,
            businessName: application.businessName,
            category: application.category,
            location: application.location,
            phone: application.phone,
            whatsapp: application.whatsapp || application.phone,
            description: application.description,
            services: Array.isArray(application.services) ? application.services : [],
            verificationStatus: "approved",
            accountStatus: "active",
            averageRating: 0,
            totalReviews: 0,
            profileViews: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        }
      });

      setFeedback(approve ?
        "Application approved. The professional profile has been published." :
        "Application rejected. The applicant account has been marked as rejected.");
      await loadApplications();
    } catch (error) {
      console.error("Application review failed:", error);
      setFeedback(error.message || "The application could not be updated. Please try again.", true);
      buttons.forEach((item) => {
        item.disabled = false;
      });
      button.textContent = approve ? "Approve & publish" : "Reject application";
    }
  }

  list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-application-action]");
    if (!button || button.disabled) return;
    reviewApplication(button.dataset.uid, button.dataset.applicationAction, button);
  });

  refreshButton.addEventListener("click", loadApplications);

  onAuthStateChanged(auth, async (user) => {
    if (!user) return;
    try {
      const token = await user.getIdTokenResult();
      if (token.claims.role !== "founder_admin") return;
      await loadApplications();
    } catch (error) {
      console.error("Founder application access check failed:", error);
      setFeedback("Could not verify Founder access.", true);
    }
  });
}