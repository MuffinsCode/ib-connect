/* IB Connect professional dashboard: live account identity and approval status. */
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase.js";

(() => {
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };

  function renderApproval(status, businessName, category) {
    const normalized = String(status || "").toLowerCase();
    const approved = normalized === "approved" || normalized === "active";
    const rejected = normalized === "rejected";
    const label = approved ? "Approved" : rejected ? "Rejected" : "Pending approval";

    setText("dashboard-side-business-name", businessName || "Your business");
    setText("dashboard-side-category", category || "Business category");
    setText("dashboard-side-approval-status", label);
    setText("professional-approval-pill", label);
    setText("professional-approval-title", approved
      ? "Your professional listing is approved!"
      : rejected ? "Your application was not approved" : "Your listing is awaiting review");
    setText("professional-approval-description", approved
      ? "Your business is approved and eligible to appear in the IB Connect directory."
      : rejected ? "Please contact IB Connect support if you would like more information."
      : "Your business profile will appear publicly after the IB Connect team approves it.");
    const icon = document.getElementById("professional-approval-icon");
    if (icon) icon.innerHTML = approved
      ? '<i class="fa-solid fa-circle-check"></i>'
      : rejected ? '<i class="fa-solid fa-circle-xmark"></i>'
      : '<i class="fa-solid fa-hourglass-half"></i>';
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
      const businessName = professional.businessName || application.businessName || "Your business";
      const category = professional.category || application.category || "Business category";
      const status = professional.verificationStatus || application.status || account.accountStatus || "pending";
      renderApproval(status, businessName, category);
    } catch (error) {
      console.error("Could not load professional dashboard details:", error);
      setText("professional-approval-title", "We couldn't load your approval status");
      setText("professional-approval-description", "Please refresh the page. Your account access is still protected.");
      setText("professional-approval-pill", "Status unavailable");
    }
  }

  onAuthStateChanged(auth, loadProfessionalDashboard);
  const form = document.getElementById('professional-profile-form');
  const storageKey = 'ibconnect_professional_profile';
  const message = document.getElementById('dashboard-profile-message');
  const imageMessage = document.getElementById('dashboard-image-message');
  const maxBytes = 5 * 1024 * 1024;
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  const objectUrls = [];

  const readProfile = () => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; }
    catch { return {}; }
  };
  const profile = readProfile();
  const safeText = value => String(value || '').trim();

  if (form) {
  ['businessName', 'category', 'location', 'phone', 'whatsapp', 'description', 'services'].forEach(name => {
    if (form.elements[name] && profile[name]) form.elements[name].value = profile[name];
  });
  updateBusinessIdentity();

  function updateBusinessIdentity() {
    const name = safeText(form.elements.businessName.value) || 'Your business';
    const category = safeText(form.elements.category.value) || 'Business category';
    document.getElementById('dashboard-side-business-name').textContent = name;
    document.getElementById('dashboard-side-category').textContent = category;
  }

  form.addEventListener('input', updateBusinessIdentity);
  form.addEventListener('change', updateBusinessIdentity);
  form.addEventListener('submit', event => {
    event.preventDefault();
    message.textContent = '';
    message.className = '';
    if (!form.reportValidity()) {
      message.textContent = 'Please complete the required fields before saving.';
      message.className = 'is-error';
      return;
    }
    const phone = safeText(form.elements.phone.value).replace(/[\s()-]/g, '');
    const whatsapp = safeText(form.elements.whatsapp.value).replace(/[\s()-]/g, '');
    if (!/^\+?[0-9]{10,15}$/.test(phone) || (whatsapp && !/^\+?[0-9]{10,15}$/.test(whatsapp))) {
      message.textContent = 'Enter a valid phone and WhatsApp number.';
      message.className = 'is-error';
      return;
    }
    const data = {};
    ['businessName', 'category', 'location', 'phone', 'whatsapp', 'description', 'services'].forEach(name => {
      data[name] = safeText(form.elements[name].value);
    });
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
      message.textContent = 'Your business details have been saved in this browser demo.';
      updateBusinessIdentity();
    } catch {
      message.textContent = 'Could not save these details in this browser. Please try again.';
      message.className = 'is-error';
    }
  });
  }

  function validateFile(file) {
    if (!allowed.includes(file.type)) return 'Choose a JPG, PNG or WebP image.';
    if (file.size > maxBytes) return 'Each image must be 5MB or smaller.';
    return '';
  }
  function previewFile(inputId, previewId, label) {
    const input = document.getElementById(inputId);
    const target = document.getElementById(previewId);
    if (!input || !target || !imageMessage) return;
    input.addEventListener('change', () => {
      imageMessage.textContent = '';
      imageMessage.className = 'dashboard-feedback';
      const file = input.files && input.files[0];
      if (!file) return;
      const error = validateFile(file);
      if (error) {
        input.value = '';
        imageMessage.textContent = error;
        imageMessage.classList.add('is-error');
        return;
      }
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      const img = document.createElement('img');
      img.src = url;
      img.alt = label + ' preview';
      target.replaceChildren(img);
      if (inputId === 'dashboard-profile-upload') {
        const avatar = document.getElementById('dashboard-avatar');
        if (avatar) {
          const avatarImage = document.createElement('img');
          avatarImage.src = url;
          avatarImage.alt = 'Business profile image';
          avatar.replaceChildren(avatarImage);
        }
      }
      imageMessage.textContent = label + ' preview updated. It has not been uploaded or saved.';
    });
  }
  previewFile('dashboard-profile-upload', 'dashboard-profile-preview', 'Profile image');
  previewFile('dashboard-cover-upload', 'dashboard-cover-preview', 'Cover image');

  const galleryInput = document.getElementById('dashboard-gallery-upload');
  if (galleryInput && imageMessage) galleryInput.addEventListener('change', () => {
    const files = Array.from(galleryInput.files || []);
    const target = document.getElementById('dashboard-gallery-preview');
    if (!target) return;
    target.replaceChildren();
    imageMessage.textContent = '';
    if (files.length > 6) {
      galleryInput.value = '';
      target.textContent = 'Select no more than 6 images.';
      imageMessage.textContent = 'You can select up to 6 gallery images.';
      imageMessage.classList.add('is-error');
      return;
    }
    for (const file of files) {
      const error = validateFile(file);
      if (error) {
        galleryInput.value = '';
        target.textContent = error;
        imageMessage.textContent = error;
        imageMessage.classList.add('is-error');
        return;
      }
    }
    if (!files.length) {
      target.textContent = 'Your selected portfolio images will appear here.';
      return;
    }
    files.forEach(file => {
      const url = URL.createObjectURL(file);
      objectUrls.push(url);
      const img = document.createElement('img');
      img.src = url;
      img.alt = 'Portfolio image preview';
      target.append(img);
    });
    imageMessage.textContent = files.length + ' gallery image preview(s) selected. They have not been uploaded.';
  });

  document.querySelectorAll('.dashboard-side-nav a').forEach(link => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.dashboard-side-nav a').forEach(item => item.classList.remove('active'));
      link.classList.add('active');
    });
  });
  window.addEventListener('beforeunload', () => objectUrls.forEach(url => URL.revokeObjectURL(url)));
})();
