import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification,
  signOut,
  updateProfile
} from "firebase/auth";
import {
  doc,
  serverTimestamp,
  writeBatch
} from "firebase/firestore";
import {
  auth,
  db
} from "./firebase.js";

(() => {
  const form = document.getElementById("professional-registration-form");
  if (!form) return;

  const message = document.getElementById("registration-form-message");
  const submitButton = form.querySelector('button[type="submit"]');
  const profileInput = document.getElementById("business-profile-image");
  const coverInput = document.getElementById("business-cover-image");
  const galleryInput = document.getElementById("business-gallery-images");
  const password = document.getElementById("register-password");
  const confirmPassword = document.getElementById("register-password-confirm");
  const maxBytes = 5 * 1024 * 1024;
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  const previewUrls = [];

  function showMessage(text, type = "") {
    message.textContent = text;
    message.className = "register-form-message" + (type ? " is-" + type : "");
  }

  function validateImage(file) {
    if (!allowedTypes.includes(file.type)) return "Please select a JPG, PNG or WebP image.";
    if (file.size > maxBytes) return "Each image must be 5MB or smaller.";
    return "";
  }

  function previewSingle(input, targetId, emptyIcon, emptyText) {
    const target = document.getElementById(targetId);
    input.addEventListener("change", () => {
      target.replaceChildren();
      const file = input.files && input.files[0];
      if (!file) {
        target.innerHTML = '<i class="' + emptyIcon + '"></i><span>' + emptyText + "</span>";
        return;
      }
      const error = validateImage(file);
      if (error) {
        input.value = "";
        target.textContent = error;
        showMessage(error, "error");
        return;
      }
      const url = URL.createObjectURL(file);
      previewUrls.push(url);
      const image = document.createElement("img");
      image.src = url;
      image.alt = "Selected image preview";
      target.append(image);
      showMessage("Image preview ready. Image storage will be enabled in the next setup stage.", "info");
    });
  }

  previewSingle(profileInput, "profile-image-preview", "fa-regular fa-image", "Image preview");
  previewSingle(coverInput, "cover-image-preview", "fa-regular fa-images", "Cover preview");

  galleryInput.addEventListener("change", () => {
    const target = document.getElementById("gallery-image-preview");
    target.replaceChildren();
    const files = Array.from(galleryInput.files || []);
    if (files.length > 6) {
      galleryInput.value = "";
      target.textContent = "Please choose no more than 6 gallery images.";
      showMessage("You can upload a maximum of 6 gallery images.", "error");
      return;
    }
    for (const file of files) {
      const error = validateImage(file);
      if (error) {
        galleryInput.value = "";
        target.textContent = error;
        showMessage(error, "error");
        return;
      }
    }
    if (!files.length) {
      target.textContent = "Your selected work images will appear here.";
      return;
    }
    files.forEach((file) => {
      const url = URL.createObjectURL(file);
      previewUrls.push(url);
      const image = document.createElement("img");
      image.src = url;
      image.alt = "Portfolio image preview";
      target.append(image);
    });
    showMessage("Gallery previews ready. Images are not uploaded or saved yet.", "info");
  });

  function validatePasswords() {
    confirmPassword.setCustomValidity(
      confirmPassword.value && confirmPassword.value !== password.value ?
      "Your passwords do not match." :
      ""
    );
  }

  confirmPassword.addEventListener("input", validatePasswords);
  password.addEventListener("input", validatePasswords);

  function friendlyAuthError(error) {
    const messages = {
      "auth/email-already-in-use": "An account already exists with this email. Please log in instead.",
      "auth/invalid-email": "Please enter a valid email address.",
      "auth/weak-password": "Choose a stronger password with at least 8 characters.",
      "auth/network-request-failed": "Network connection failed. Check your internet and try again.",
      "auth/too-many-requests": "Too many attempts. Please wait a while and try again."
    };
    return messages[error.code] || "We couldn't complete your registration. Please try again.";
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage("");
    validatePasswords();

    if (!form.reportValidity()) {
      showMessage("Please check the highlighted fields and complete the form.", "error");
      return;
    }

    const phone = form.elements.phone.value.trim().replace(/[\s()-]/g, "");
    const whatsapp = form.elements.whatsapp.value.trim().replace(/[\s()-]/g, "");
    if (!/^\+?[0-9]{10,15}$/.test(phone) || (whatsapp && !/^\+?[0-9]{10,15}$/.test(whatsapp))) {
      showMessage("Enter a valid phone and WhatsApp number, including the country code where possible.", "error");
      return;
    }

    const services = form.elements.services.value
      .split(",")
      .map((service) => service.trim())
      .filter(Boolean);

    if (!services.length || services.length > 20) {
      showMessage("Enter between 1 and 20 services, separated by commas.", "error");
      return;
    }

    for (const input of [profileInput, coverInput]) {
      const file = input.files && input.files[0];
      if (file) {
        const error = validateImage(file);
        if (error) {
          showMessage(error, "error");
          input.focus();
          return;
        }
      }
    }

    const galleryFiles = Array.from(galleryInput.files || []);
    if (galleryFiles.length > 6 || galleryFiles.some((file) => validateImage(file))) {
      showMessage("Please check your gallery images. Maximum 6 images, 5MB each, JPG/PNG/WebP only.", "error");
      return;
    }

    const turnstileToken = window.turnstile ?.getResponse() || "";
    if (!turnstileToken) {
      showMessage("Please complete the security check before submitting your application.", "error");
      return;
    }

    submitButton.disabled = true;
    submitButton.setAttribute("aria-busy", "true");
    submitButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating your account...';

    let createdUser = null;
    let applicationSaved = false;

    try {
      const securityResponse = await fetch("/api/verify-turnstile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          token: turnstileToken
        })
      });
      const securityResult = await securityResponse.json().catch(() => ({}));
      if (!securityResponse.ok) {
        window.turnstile ?.reset();
        throw new Error(securityResult.error || "Please complete the security check and try again.");
      }

      const credential = await createUserWithEmailAndPassword(
        auth,
        form.elements.email.value.trim(),
        password.value
      );
      createdUser = credential.user;

      await updateProfile(createdUser, {
        displayName: form.elements.fullName.value.trim()
      });

      const batch = writeBatch(db);
      const userRef = doc(db, "users", createdUser.uid);
      const applicationRef = doc(db, "professionalApplications", createdUser.uid);

      batch.set(userRef, {
        uid: createdUser.uid,
        fullName: form.elements.fullName.value.trim(),
        email: createdUser.email,
        phone,
        role: "professional",
        accountStatus: "pending",
        createdAt: serverTimestamp()
      });

      batch.set(applicationRef, {
        uid: createdUser.uid,
        fullName: form.elements.fullName.value.trim(),
        email: createdUser.email,
        phone,
        whatsapp,
        businessName: form.elements.businessName.value.trim(),
        category: form.elements.category.value,
        location: form.elements.location.value.trim(),
        description: form.elements.description.value.trim(),
        services,
        status: "pending",
        termsAccepted: true,
        submittedAt: serverTimestamp()
      });

      await batch.commit();
      applicationSaved = true;

      let verificationSent = true;
      try {
        await sendEmailVerification(createdUser);
      } catch (emailError) {
        console.error("Verification email could not be sent:", emailError);
        verificationSent = false;
      }

      let signedOut = true;
      try {
        await signOut(auth);
      } catch (signOutError) {
        console.error("Registration was saved, but automatic sign-out failed:", signOutError);
        signedOut = false;
      }

      form.reset();
      window.turnstile ?.reset();
      document.getElementById("profile-image-preview").textContent = "Image preview";
      document.getElementById("cover-image-preview").textContent = "Cover preview";
      document.getElementById("gallery-image-preview").textContent = "Your selected work images will appear here.";

      const imageNote = " Your selected images were only previewed; image uploads will be enabled after secure Storage setup.";
      const verificationNote = verificationSent ?
        " Check your inbox for the email verification link." :
        " We couldn't send the verification email. Contact support for help verifying your address.";
      const sessionNote = signedOut ?
        " You can now return to the professional login page." :
        " Your account is still signed in on this device; sign out before using another account.";

      showMessage(
        "Your professional account and application have been saved successfully. Your application is pending founder review and your business is not public yet." +
        verificationNote + sessionNote + imageNote,
        "success"
      );
    } catch (error) {
      window.turnstile ?.reset();
      console.error("Professional registration failed:", error);

      if (createdUser && !applicationSaved) {
        try {
          await deleteUser(createdUser);
        } catch (cleanupError) {
          console.error("Could not roll back the newly created auth account:", cleanupError);
        }
      }

      showMessage(error.message && !error.code ? error.message : friendlyAuthError(error), "error");
    } finally {
      submitButton.disabled = false;
      submitButton.removeAttribute("aria-busy");
      submitButton.innerHTML = 'Submit for review <i class="fa-solid fa-arrow-right"></i>';
    }
  });

  window.addEventListener("beforeunload", () => {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
  });
})();