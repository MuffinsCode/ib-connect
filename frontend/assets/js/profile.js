import { doc, getDocFromServer } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { app, db } from "./firebase.js";

"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const artisanId = params.get("id");
  const byId = (id) => document.getElementById(id);

  const businessName = byId("profile-business-name");
  const category = byId("profile-category");
  const verification = byId("profile-verification");
  const rating = byId("profile-rating");
  const reviews = byId("profile-reviews");
  const location = byId("profile-location");
  const phone = byId("profile-phone");
  const description = byId("profile-description");
  const services = byId("profile-services");
  const price = byId("profile-price");
  const bookingRating = byId("profile-booking-rating");
  const bookingReviews = byId("profile-booking-reviews");
  const modalBusinessName = byId("profile-modal-business-name");
  const modal = byId("booking-modal");
  const bookingForm = byId("booking-form");

  const showUnavailable = (message) => {
    if (businessName) businessName.textContent = "Professional Not Available";
    if (description) description.textContent = message;
    if (verification) verification.style.display = "none";
    if (byId("booking-card")) byId("booking-card").style.display = "none";
  };

  if (!artisanId) {
    showUnavailable("This professional profile could not be found.");
    return;
  }

  let artisan;
  try {
    const snapshot = await getDocFromServer(doc(db, "professionals", artisanId));
    if (!snapshot.exists()) {
      showUnavailable("This professional profile does not exist or is no longer available.");
      return;
    }
    const data = snapshot.data();
    if (data.verificationStatus !== "approved" || data.accountStatus !== "active") {
      showUnavailable("This professional profile is not currently available in the directory.");
      return;
    }
    artisan = {
      id: snapshot.id,
      businessName: data.businessName || "Professional business",
      category: data.category || "Other",
      location: data.location || "Ibadan, Oyo State",
      phone: data.phone || "",
      whatsapp: data.whatsapp || data.phone || "",
      description: data.description || "",
      services: Array.isArray(data.services) ? data.services : [],
      rating: Number(data.averageRating) || 0,
      reviews: Number(data.totalReviews) || 0,
      price: Number(data.startingPrice) || 0,
      profileImage: data.profileImage || null,
      coverImage: data.coverImage || null,
      galleryImages: Array.isArray(data.galleryImages) ? data.galleryImages : []
    };
  } catch (error) {
    console.error("Could not load professional profile:", error);
    showUnavailable("We could not load this profile right now. Please refresh the page.");
    return;
  }

  // Record one profile view per tab session. The server validates visibility
  // and uses an idempotent event record before incrementing the counter.
  try {
    const visitKey = `ibconnect-profile-view:${artisan.id}`;
    let visitId = sessionStorage.getItem(visitKey);
    if (!visitId) {
      visitId = crypto.randomUUID().replace(/-/g, "");
      sessionStorage.setItem(visitKey, visitId);
    }
    const functions = getFunctions(app, "africa-south1");
    const recordView = httpsCallable(functions, "recordProfessionalProfileView");
    // Do not delay profile rendering while the analytics request completes.
    recordView({ professionalId: artisan.id, visitId }).catch((error) => {
      console.warn("Profile view tracking is temporarily unavailable:", error);
    });
  } catch (error) {
    // Profile rendering must continue even if analytics is temporarily unavailable.
    console.warn("Profile view tracking is temporarily unavailable:", error);
  }

  businessName.textContent = artisan.businessName;
  category.textContent = artisan.category;

  // Load the professional's saved Cloudinary images from their Firestore profile.
  const profileImage = artisan.profileImage;
  const coverImage = artisan.coverImage;
  const galleryImages = artisan.galleryImages.filter((item) => item?.url).slice(0, 30);
  const avatar = byId("profile-image");
  if (avatar && profileImage?.url) {
    const image = document.createElement("img");
    image.src = profileImage.url;
    image.alt = artisan.businessName + " profile";
    image.loading = "eager";
    avatar.replaceChildren(image);
  }
  const cover = byId("profile-cover");
  if (cover && coverImage?.url) {
    cover.style.backgroundImage = `linear-gradient(180deg, rgba(0,0,0,.04), rgba(0,0,0,.08)), url("${coverImage.url}")`;
    cover.classList.add("has-business-cover");
  }
  const gallerySection = byId("profile-gallery-section");
  const gallery = byId("profile-gallery");
  if (gallerySection && gallery && galleryImages.length) {
    gallery.replaceChildren();
    galleryImages.slice(0, 4).forEach((item, index) => {
      const tile = document.createElement("div");
      tile.className = "profile-gallery-tile";
      const image = document.createElement("img");
      image.src = item.url;
      image.alt = artisan.businessName + " work sample " + (index + 1);
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      tile.append(image);

      if (index === 3 && galleryImages.length > 4) {
        const more = document.createElement("a");
        more.className = "profile-gallery-more";
        more.href = `business-gallery.html?id=${encodeURIComponent(artisan.id)}`;
        more.textContent = `View all ${galleryImages.length} photos`;
        more.setAttribute("aria-label", `View all ${galleryImages.length} work photos for ${artisan.businessName}`);
        tile.append(more);
      }
      gallery.append(tile);
    });
    gallerySection.hidden = gallery.children.length === 0;
  }
  const hasReviews = artisan.reviews > 0;
  rating.textContent = hasReviews ? artisan.rating.toFixed(1) : "New";
  reviews.textContent = hasReviews ? `(${artisan.reviews} reviews)` : "No reviews yet";
  bookingRating.textContent = hasReviews ? artisan.rating.toFixed(1) : "New";
  bookingReviews.textContent = hasReviews ? `(${artisan.reviews} reviews)` : "No reviews yet";

  if (!hasReviews) {
    rating.parentElement.querySelector(".fa-star")?.classList.add("hidden");
    bookingRating.parentElement.querySelector(".fa-star")?.classList.add("hidden");
  }

  location.querySelector("span").textContent = artisan.location;
  phone.querySelector("span").textContent = artisan.phone || "Contact details unavailable";
  description.textContent = artisan.description;
  price.textContent = artisan.price > 0 ? `₦${artisan.price.toLocaleString("en-NG")}` : "Contact for pricing";
  modalBusinessName.textContent = artisan.businessName;
  verification.style.display = "inline-flex";

  services.replaceChildren();
  artisan.services.forEach((service) => {
    const tag = document.createElement("span");
    tag.textContent = service;
    services.appendChild(tag);
  });

  const requestBtn = byId("request-service-btn");
  const contactBtn = byId("contact-artisan-btn");
  const closeBtn = byId("close-booking-modal");

  function openModal() {
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }
  function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  requestBtn?.addEventListener("click", openModal);
  contactBtn?.addEventListener("click", () => {
    const phoneNumber = String(artisan.phone || "").replace(/[^\d+]/g, "");
    if (phoneNumber) window.location.href = `tel:${phoneNumber}`;
    else if (artisan.whatsapp) {
      const digits = String(artisan.whatsapp).replace(/\D/g, "");
      window.open(`https://wa.me/${digits}`, "_blank", "noopener,noreferrer");
    } else {
      alert("Contact details are not available for this professional yet.");
    }
  });
  closeBtn?.addEventListener("click", closeModal);
  modal?.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  bookingForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    alert("The service request submission system is not connected yet. Please contact the professional directly for now.");
  });
});
