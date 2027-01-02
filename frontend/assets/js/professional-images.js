import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase.js";

const CLOUD_NAME = "kqwy7v2f";
const UPLOAD_PRESET = "ibconnect_business_images";
const UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_GALLERY = 30;

const profileInput = document.getElementById("dashboard-profile-upload");
const coverInput = document.getElementById("dashboard-cover-upload");
const galleryInput = document.getElementById("dashboard-gallery-upload");
const profilePreview = document.getElementById("dashboard-profile-preview");
const coverPreview = document.getElementById("dashboard-cover-preview");
const galleryPreview = document.getElementById("dashboard-gallery-preview");
const message = document.getElementById("dashboard-image-message");
const profileAvatar = document.getElementById("dashboard-avatar");

let currentUser = null;
let images = { profileImage: null, coverImage: null, galleryImages: [] };
let busy = false;
let stopImagesListener = null;

function feedback(text, type = "") {
  if (!message) return;
  message.textContent = text;
  message.className = "dashboard-feedback" + (type ? " " + type : "");
}

function validate(file) {
  if (!ALLOWED_TYPES.includes(file.type)) return "Choose a JPG, PNG or WebP image.";
  if (file.size > MAX_BYTES) return "Each image must be 5MB or smaller.";
  return "";
}

function imageElement(record, alt) {
  const img = document.createElement("img");
  img.src = record.url;
  img.alt = alt;
  img.loading = "eager";
  img.referrerPolicy = "no-referrer";
  img.addEventListener("error", () => {
    img.classList.add("image-load-failed");
    img.alt = "Image preview unavailable";
  }, { once: true });
  return img;
}

function removeButton(label, action, publicId) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dashboard-image-remove";
  button.dataset.removeImage = action;
  button.dataset.publicId = publicId;
  button.textContent = "Delete permanently";
  button.setAttribute("aria-label", "Permanently delete " + label);
  button.disabled = busy;
  return button;
}

function renderImages() {
  if (profilePreview) {
    profilePreview.replaceChildren();
    if (images.profileImage?.url) {
      profilePreview.append(imageElement(images.profileImage, "Business profile image"));
      profilePreview.append(removeButton("profile image", "profileImage", images.profileImage.publicId));
    } else profilePreview.innerHTML = '<i class="fa-regular fa-image"></i>';
  }
  if (profileAvatar) {
    profileAvatar.replaceChildren();
    if (images.profileImage?.url) profileAvatar.append(imageElement(images.profileImage, "Business profile image"));
    else profileAvatar.innerHTML = '<i class="fa-solid fa-store"></i>';
  }
  if (coverPreview) {
    coverPreview.replaceChildren();
    if (images.coverImage?.url) {
      coverPreview.append(imageElement(images.coverImage, "Business cover image"));
      coverPreview.append(removeButton("cover image", "coverImage", images.coverImage.publicId));
    } else coverPreview.innerHTML = '<i class="fa-regular fa-images"></i>';
  }
  if (galleryPreview) {
    galleryPreview.replaceChildren();
    if (!images.galleryImages.length) {
      galleryPreview.textContent = "Your saved work photos will appear here.";
    } else {
      images.galleryImages.forEach((item, index) => {
        const wrapper = document.createElement("div");
        wrapper.className = "dashboard-gallery-item";
        wrapper.append(imageElement(item, "Business gallery image " + (index + 1)));
        wrapper.append(removeButton("gallery image " + (index + 1), "galleryImages", item.publicId));
        galleryPreview.append(wrapper);
      });
    }
  }
  if (galleryInput) galleryInput.disabled = busy || images.galleryImages.length >= MAX_GALLERY;
  [profileInput, coverInput].forEach(input => { if (input) input.disabled = busy; });
}

async function saveImageFields(fields) {
  if (!currentUser) throw new Error("Your session has expired. Please sign in again.");
  const nextImages = { ...images, ...fields };
  const idToken = await currentUser.getIdToken();
  const response = await fetch("/api/save-professional-images", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({
      profileImage: nextImages.profileImage || null,
      coverImage: nextImages.coverImage || null,
      galleryImages: nextImages.galleryImages || []
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.saved) {
    const error = new Error(result.error || "We couldn't save your images. Please try again.");
    if (response.status === 403) error.code = "permission-denied";
    throw error;
  }
  images = nextImages;
  renderImages();
}
async function uploadToCloudinary(file) {
  const data = new FormData();
  data.append("file", file);
  data.append("upload_preset", UPLOAD_PRESET);
  const response = await fetch(UPLOAD_URL, { method: "POST", body: data });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.secure_url || !result.public_id) {
    throw new Error(result.error?.message || "The image upload failed. Please try again.");
  }
  return { url: result.secure_url, publicId: result.public_id };
}

async function withBusy(task) {
  if (busy) return;
  busy = true;
  renderImages();
  try {
    await task();
  } catch (error) {
    console.error("Business image operation failed:", error);
    const code = error?.code || "";
    const reason = code.includes("permission-denied")
      ? "IB Connect could not save this image to your account. Confirm your professional account is approved and active, then try again."
      : error.message || "We couldn't save that image. Please try again.";
    feedback(reason, "is-error");
  } finally {
    busy = false;
    renderImages();
  }
}

async function handleSingleUpload(input, field, label) {
  const file = input?.files?.[0];
  if (!file) return;
  const error = validate(file);
  if (error) {
    input.value = "";
    feedback(error, "is-error");
    return;
  }
  await withBusy(async () => {
    feedback("Uploading " + label.toLowerCase() + "...");
    const uploaded = await uploadToCloudinary(file);
    await saveImageFields({ [field]: uploaded });
    feedback(label + " uploaded and synced to your IB Connect account.", "is-success");
    input.value = "";
  });
}

profileInput?.addEventListener("change", () => handleSingleUpload(profileInput, "profileImage", "Profile image"));
coverInput?.addEventListener("change", () => handleSingleUpload(coverInput, "coverImage", "Cover image"));

galleryInput?.addEventListener("change", async () => {
  const files = Array.from(galleryInput.files || []);
  galleryInput.value = "";
  if (!files.length) return;
  if (files.length + images.galleryImages.length > MAX_GALLERY) {
    feedback("Your gallery can contain up to 30 images in total. Remove an image before adding more.", "is-error");
    return;
  }
  const invalid = files.map(validate).find(Boolean);
  if (invalid) {
    feedback(invalid, "is-error");
    return;
  }
  await withBusy(async () => {
    feedback(`Uploading ${files.length} selected ${files.length === 1 ? "photo" : "photos"}...`);
    let completed = 0;
    const uploaded = await Promise.all(files.map(async (file) => {
      const image = await uploadToCloudinary(file);
      completed += 1;
      feedback("Uploaded " + completed + " of " + files.length + " photos. Saving your gallery...");
      return image;
    }));
    await saveImageFields({ galleryImages: [...images.galleryImages, ...uploaded] });
    feedback(`${uploaded.length} ${uploaded.length === 1 ? "photo" : "photos"} added to your gallery.`, "is-success");
  });
});

async function deleteImageOnServer(publicId, slot) {
  if (!currentUser) throw new Error("Your session has expired. Please sign in again.");
  const idToken = await currentUser.getIdToken();
  const response = await fetch("/api/delete-professional-image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({ publicId, slot })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.deleted) {
    throw new Error(result.error || "The image could not be deleted. Please try again.");
  }
}
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-remove-image]");
  if (!button || busy) return;
  const slot = button.dataset.removeImage;
  const publicId = button.dataset.publicId;
  if (!publicId || !["profileImage", "coverImage", "galleryImages"].includes(slot)) return;

  if (!window.confirm("Permanently delete this image from Cloudinary and remove it from your IB Connect profile? This cannot be undone.")) return;

  await withBusy(async () => {
    feedback("Permanently deleting image...");
    await deleteImageOnServer(publicId, slot);
    if (slot === "galleryImages") {
      images.galleryImages = images.galleryImages.filter(image => image.publicId !== publicId);
    } else images[slot] = null;
    renderImages();
    feedback("Image permanently deleted from Cloudinary and removed from your profile.", "is-success");
  });
});

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  stopImagesListener?.();
  stopImagesListener = null;
  images = { profileImage: null, coverImage: null, galleryImages: [] };
  renderImages();
  if (!user) return;

  feedback("Syncing your saved business images...");
  stopImagesListener = onSnapshot(
    doc(db, "professionals", user.uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        feedback("Your professional profile could not be found.", "is-error");
        return;
      }
      const data = snapshot.data();
      images = {
        profileImage: data.profileImage || null,
        coverImage: data.coverImage || null,
        galleryImages: Array.isArray(data.galleryImages) ? data.galleryImages.slice(0, MAX_GALLERY) : []
      };
      renderImages();
    },
    (error) => {
      console.error("Could not sync saved business images:", error);
      feedback(error.code === "permission-denied"
        ? "Your account cannot read its professional profile. Check that you are signed into the approved professional account."
        : "We couldn't sync your saved images. Check your connection and refresh.", "is-error");
    }
  );
});
