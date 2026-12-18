import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase.js";

const CLOUD_NAME = "kqwy7v2f";
const UPLOAD_PRESET = "ibconnect_business_images";
const UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_GALLERY = 6;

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

function imageElement(record, alt, className = "") {
  const img = document.createElement("img");
  img.src = record.url;
  img.alt = alt;
  if (className) img.className = className;
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  return img;
}

function removeButton(label, action, index = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dashboard-image-remove";
  button.dataset.removeImage = action;
  if (index !== "") button.dataset.index = String(index);
  button.textContent = "Remove";
  button.setAttribute("aria-label", "Remove " + label);
  return button;
}

function renderImages() {
  if (profilePreview) {
    profilePreview.replaceChildren();
    if (images.profileImage?.url) {
      profilePreview.append(imageElement(images.profileImage, "Business profile image"));
      profilePreview.append(removeButton("profile image", "profile"));
    } else {
      profilePreview.innerHTML = '<i class="fa-regular fa-image"></i>';
    }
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
      coverPreview.append(removeButton("cover image", "cover"));
    } else {
      coverPreview.innerHTML = '<i class="fa-regular fa-images"></i>';
    }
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
        wrapper.append(removeButton("gallery image " + (index + 1), "gallery", index));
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
  await updateDoc(doc(db, "professionals", currentUser.uid), {
    profileImage: nextImages.profileImage || null,
    coverImage: nextImages.coverImage || null,
    galleryImages: nextImages.galleryImages || [],
    updatedAt: serverTimestamp()
  });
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
    feedback(error.message || "We couldn't save that image. Please try again.", "is-error");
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
    feedback("Uploading " + label.toLowerCase() + "…");
    const uploaded = await uploadToCloudinary(file);
    await saveImageFields({ [field]: uploaded });
    feedback(label + " uploaded and saved. It will now appear on your public artisan profile.", "is-success");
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
    feedback("Your gallery can contain up to 6 images in total. Remove an image before adding more.", "is-error");
    return;
  }
  const invalid = files.map(validate).find(Boolean);
  if (invalid) {
    feedback(invalid, "is-error");
    return;
  }
  await withBusy(async () => {
    const uploaded = [];
    for (let index = 0; index < files.length; index++) {
      feedback(`Uploading gallery image ${index + 1} of ${files.length}…`);
      uploaded.push(await uploadToCloudinary(files[index]));
    }
    await saveImageFields({ galleryImages: [...images.galleryImages, ...uploaded] });
    feedback(`${uploaded.length} gallery image(s) uploaded and saved.`, "is-success");
  });
});

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-remove-image]");
  if (!button || busy) return;
  const action = button.dataset.removeImage;
  const confirmed = window.confirm("Remove this image from your IB Connect profile?");
  if (!confirmed) return;
  await withBusy(async () => {
    if (action === "profile") {
      await saveImageFields({ profileImage: null });
    } else if (action === "cover") {
      await saveImageFields({ coverImage: null });
    } else if (action === "gallery") {
      const index = Number(button.dataset.index);
      const next = images.galleryImages.filter((_, itemIndex) => itemIndex !== index);
      await saveImageFields({ galleryImages: next });
    }
    feedback("Image removed from your profile. The hosted file remains in Cloudinary.", "is-success");
  });
});

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (!user) return;
  try {
    const snapshot = await getDoc(doc(db, "professionals", user.uid));
    if (snapshot.exists()) {
      const data = snapshot.data();
      images = {
        profileImage: data.profileImage || null,
        coverImage: data.coverImage || null,
        galleryImages: Array.isArray(data.galleryImages) ? data.galleryImages.slice(0, MAX_GALLERY) : []
      };
    }
    renderImages();
  } catch (error) {
    console.error("Could not load saved business images:", error);
    feedback("We couldn't load your saved images. Refresh the page to try again.", "is-error");
  }
});
