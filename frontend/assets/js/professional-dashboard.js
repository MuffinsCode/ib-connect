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

  onAuthStateChanged(auth, loadProfessionalDashboard);

  const form = document.getElementById("professional-profile-form");
  const message = document.getElementById("dashboard-profile-message");
  const imageMessage = document.getElementById("dashboard-image-message");
  const maxBytes = 5 * 1024 * 1024;
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  const objectUrls = [];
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

  function validateFile(file) {
    if (!allowed.includes(file.type)) return "Choose a JPG, PNG or WebP image.";
    if (file.size > maxBytes) return "Each image must be 5MB or smaller.";
    return "";
  }

  function previewFile(inputId, previewId, label) {
    const input = document.getElementById(inputId);
    const target = document.getElementById(previewId);
    if (!input || !target || !imageMessage) return;
    input.addEventListener("change", () => {
      imageMessage.textContent = "";
      imageMessage.className = "dashboard-feedback";
      const file = input.files && input.files[0];
      if (!file) return;
      const error = validateFile(file);
      if (error) {
        input.value = "";
        imageMessage.textContent = error;
        imageMessage.classList.add("is-error");
        return;
      }
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      const img = document.createElement("img");
      img.src = url;
      img.alt = label + " preview";
      target.replaceChildren(img);
      if (inputId === "dashboard-profile-upload") {
        const avatar = document.getElementById("dashboard-avatar");
        if (avatar) {
          const avatarImage = document.createElement("img");
          avatarImage.src = url;
          avatarImage.alt = "Business profile image";
          avatar.replaceChildren(avatarImage);
        }
      }
      imageMessage.textContent = label + " preview updated. It has not been uploaded or saved.";
    });
  }

  previewFile("dashboard-profile-upload", "dashboard-profile-preview", "Profile image");
  previewFile("dashboard-cover-upload", "dashboard-cover-preview", "Cover image");

  const galleryInput = document.getElementById("dashboard-gallery-upload");
  if (galleryInput && imageMessage) galleryInput.addEventListener("change", () => {
    const files = Array.from(galleryInput.files || []);
    const target = document.getElementById("dashboard-gallery-preview");
    if (!target) return;
    target.replaceChildren();
    imageMessage.textContent = "";
    if (files.length > 6) {
      galleryInput.value = "";
      target.textContent = "Select no more than 6 images.";
      imageMessage.textContent = "You can select up to 6 gallery images.";
      imageMessage.classList.add("is-error");
      return;
    }
    for (const file of files) {
      const error = validateFile(file);
      if (error) {
        galleryInput.value = "";
        target.textContent = error;
        imageMessage.textContent = error;
        imageMessage.classList.add("is-error");
        return;
      }
    }
    if (!files.length) {
      target.textContent = "Your selected portfolio images will appear here.";
      return;
    }
    files.forEach(file => {
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      const img = document.createElement("img");
      img.src = url;
      img.alt = "Portfolio image preview";
      target.append(img);
    });
    imageMessage.textContent = files.length + " gallery image preview(s) selected. They have not been uploaded.";
  });

  window.addEventListener("beforeunload", () => objectUrls.forEach(url => URL.revokeObjectURL(url)));
})();
