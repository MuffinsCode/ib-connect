/* IB Connect professional workspace: live approval, Firestore profile and image previews. */
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase.js";

(() => {
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };

  function renderApproval(account, professional, application) {
    const isApproved = professional.verificationStatus === "approved" &&
      professional.accountStatus === "active" &&
      account.accountStatus === "active";
    const isRejected = application.status === "rejected" ||
      account.accountStatus === "rejected" ||
      professional.verificationStatus === "rejected";
    const label = isApproved ? "Approved" : isRejected ? "Rejected" : "Pending approval";
    const title = isApproved
      ? "Your professional listing is approved!"
      : isRejected ? "Your application was not approved" : "Your listing is awaiting review";
    const description = isApproved
      ? "Your business is approved and eligible to appear in the IB Connect directory."
      : isRejected ? "Please contact IB Connect support if you would like more information."
      : "Your business profile will appear publicly after the IB Connect team approves it.";

    document.querySelectorAll(".dashboard-side-status").forEach((node) => {
      node.textContent = label;
    });
    document.querySelectorAll(".dashboard-status-banner").forEach((banner) => {
      const heading = banner.querySelector("strong");
      const copy = banner.querySelector("p");
      const pill = banner.querySelector(".dashboard-status-pill");
      const icon = banner.querySelector(".dashboard-status-icon");
      if (heading) heading.textContent = title;
      if (copy) copy.textContent = description;
      if (pill) pill.textContent = label;
      if (icon) icon.innerHTML = isApproved
        ? '<i class="fa-solid fa-circle-check"></i>'
        : isRejected ? '<i class="fa-solid fa-circle-xmark"></i>'
        : '<i class="fa-solid fa-hourglass-half"></i>';
      banner.classList.toggle("is-approved", isApproved);
      banner.classList.toggle("is-rejected", isRejected);
    });

    setText("dashboard-side-business-name", professional.businessName || application.businessName || "Your business");
    setText("dashboard-side-category", professional.category || application.category || "Business category");
  }

  function fillProfileForm(professional) {
    const form = document.getElementById("professional-profile-form");
    if (!form) return;
    const values = {
      businessName: professional.businessName,
      category: professional.category,
      location: professional.location,
      phone: professional.phone,
      whatsapp: professional.whatsapp,
      description: professional.description,
      services: Array.isArray(professional.services)
        ? professional.services.join(", ")
        : professional.services
    };
    Object.entries(values).forEach(([name, value]) => {
      if (form.elements[name] && value !== undefined && value !== null) {
        form.elements[name].value = value;
      }
    });
    updateBusinessIdentity();
  }

  async function loadProfessionalDashboard(user) {
    if (!user) return;
    try {
      const [userSnap, professionalSnap, applicationSnap] = await Promise.all([
        getDoc(doc(db, "users", user.uid)),
        getDoc(doc(db, "professionals", user.uid)),
        getDoc(doc(db, "professionalApplications", user.uid))
      ]);
      const account = userSnap.exists() ? userSnap.data() : {};
      const professional = professionalSnap.exists() ? professionalSnap.data() : {};
      const application = applicationSnap.exists() ? applicationSnap.data() : {};
      renderApproval(account, professional, application);
      fillProfileForm(professional);
    } catch (error) {
      console.error("Could not load professional dashboard details:", error);
      document.querySelectorAll(".dashboard-status-banner").forEach((banner) => {
        const heading = banner.querySelector("strong");
        const copy = banner.querySelector("p");
        const pill = banner.querySelector(".dashboard-status-pill");
        if (heading) heading.textContent = "Approval status unavailable";
        if (copy) copy.textContent = "Please refresh the page to retrieve your latest account status.";
        if (pill) pill.textContent = "Unavailable";
      });
    }
  }

  async function loadServiceRequestCount(user) {
    const navCounts = document.querySelectorAll('a[href="professional-requests.html"] .dashboard-nav-count');
    const overviewCount = document.getElementById("overview-service-request-count");
    if (!user) {
      navCounts.forEach(node => { node.hidden = true; node.textContent = "0"; });
      if (overviewCount) overviewCount.textContent = "Sign in to view requests";
      return;
    }
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/professional-service-requests", {
        headers: { Authorization: "Bearer " + token }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load service requests");
      const requests = data.requests || [];
      const pending = requests.filter(request => request.status === "pending").length;
      navCounts.forEach(node => {
        node.textContent = String(pending);
        node.hidden = pending === 0;
      });
      if (overviewCount) {
        overviewCount.textContent = pending + " pending request" + (pending === 1 ? "" : "s");
      }
    } catch (error) {
      console.error("Could not load service request count:", error);
      navCounts.forEach(node => { node.hidden = true; });
      if (overviewCount) overviewCount.textContent = "Count unavailable";
    }
  }

  document.querySelectorAll('a[href="professional-requests.html"] .dashboard-nav-count').forEach(node => { node.hidden = true; node.textContent = "0"; });
  let activeDashboardUser = null;
  onAuthStateChanged(auth, user => {
    activeDashboardUser = user;
    loadProfessionalDashboard(user);
    loadServiceRequestCount(user);
  });

  window.addEventListener("focus", () => loadServiceRequestCount(activeDashboardUser));
  window.addEventListener("pageshow", () => loadServiceRequestCount(activeDashboardUser));
  window.addEventListener('ib-connect:service-requests-updated', () => loadServiceRequestCount(activeDashboardUser));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") loadServiceRequestCount(activeDashboardUser);
  });
  window.setInterval(() => loadServiceRequestCount(activeDashboardUser), 60000);

  const form = document.getElementById("professional-profile-form");
  const message = document.getElementById("dashboard-profile-message");
  let currentUser = null;
  let savedProfessional = {};

  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    if (!user) return;
    try {
      const snapshot = await getDoc(doc(db, "professionals", user.uid));
      savedProfessional = snapshot.exists() ? snapshot.data() : {};
      fillProfileForm(savedProfessional);
    } catch (error) {
      console.error("Could not load saved business profile:", error);
    }
  });

  const safeText = value => String(value || "").trim();

  function updateBusinessIdentity() {
    if (!form) return;
    const name = safeText(form.elements.businessName.value) || "Your business";
    const category = safeText(form.elements.category.value) || "Business category";
    setText("dashboard-side-business-name", name);
    setText("dashboard-side-category", category);
  }

  if (form) {
    form.addEventListener("input", updateBusinessIdentity);
    form.addEventListener("change", updateBusinessIdentity);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!message) return;
      message.textContent = "";
      message.className = "";
      if (!form.reportValidity()) {
        message.textContent = "Please complete the required fields before saving.";
        message.className = "is-error";
        return;
      }
      if (!currentUser) {
        message.textContent = "Your session has expired. Please sign in again.";
        message.className = "is-error";
        return;
      }

      const phone = safeText(form.elements.phone.value).replace(/[\s()-]/g, "");
      const whatsapp = safeText(form.elements.whatsapp.value).replace(/[\s()-]/g, "");
      if (!/^\+?[0-9]{10,15}$/.test(phone) || (whatsapp && !/^\+?[0-9]{10,15}$/.test(whatsapp))) {
        message.textContent = "Enter a valid phone and WhatsApp number.";
        message.className = "is-error";
        return;
      }

      const data = {
        businessName: safeText(form.elements.businessName.value),
        category: safeText(form.elements.category.value),
        location: safeText(form.elements.location.value),
        phone,
        whatsapp: whatsapp || phone,
        description: safeText(form.elements.description.value),
        services: safeText(form.elements.services.value).split(",").map(item => item.trim()).filter(Boolean),
        updatedAt: serverTimestamp()
      };

      const submitButton = form.querySelector('button[type="submit"]');
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.setAttribute("aria-busy", "true");
      }
      try {
        await updateDoc(doc(db, "professionals", currentUser.uid), data);
        savedProfessional = { ...savedProfessional, ...data };
        message.textContent = "Your business profile has been saved to IB Connect. Your public listing will show the updated details.";
        message.className = "is-success";
        updateBusinessIdentity();
      } catch (error) {
        console.error("Business profile save failed:", error);
        message.textContent = error.code === "permission-denied"
          ? "Your profile could not be saved because Firestore permissions blocked the update. Please check your security rules."
          : "We couldn't save your profile right now. Please try again.";
        message.className = "is-error";
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.removeAttribute("aria-busy");
        }
      }
    });
  }

})();
