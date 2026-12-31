import { doc, getDocFromServer } from "firebase/firestore";
import { db } from "./firebase.js";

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
  const whatsappLink = byId("profile-whatsapp");
  const description = byId("profile-description");
  const services = byId("profile-services");
  const price = byId("profile-price");
  const bookingRating = byId("profile-booking-rating");
  const bookingReviews = byId("profile-booking-reviews");
  const modalBusinessName = byId("profile-modal-business-name");
  const modal = byId("booking-modal");
  const bookingForm = byId("booking-form");
  const serviceDescriptionInput = byId("service-description");
  if (serviceDescriptionInput) {
    const cleanServiceDescription = () => {
      const input = serviceDescriptionInput;
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const leadingWhitespace = input.value.match(/^\s+/)?.[0].length || 0;
      if (leadingWhitespace) input.value = input.value.slice(leadingWhitespace);
      if (input.value) input.value = input.value.charAt(0).toLocaleUpperCase() + input.value.slice(1);
      input.setSelectionRange(Math.max(0, start - leadingWhitespace), Math.max(0, end - leadingWhitespace));
    };
    serviceDescriptionInput.addEventListener("focus", cleanServiceDescription);
    serviceDescriptionInput.addEventListener("input", cleanServiceDescription);
  }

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

  // Keep an anonymous visitor ID so refreshes do not inflate profile views.
  const getVisitorId = () => {
    try { let id = localStorage.getItem("ib-connect-visitor-id"); if (!id) { id = crypto.randomUUID().replace(/-/g, ""); localStorage.setItem("ib-connect-visitor-id", id); } return id; }
    catch { return crypto.randomUUID().replace(/-/g, ""); }
  };

  // Record activity through the Vercel API; no customer sign-in is required.
  const sendActivity = (eventType, eventId = crypto.randomUUID().replace(/-/g, "")) => {
    return fetch("/api/record-professional-activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ professionalId: artisan.id, eventId, eventType, ...(eventType === "profile_view" ? { visitorId: getVisitorId() } : {}) })
    }).then(response => {
      if (!response.ok) throw new Error("Activity API returned " + response.status);
      return response.json();
    }).catch(error => {
      console.warn("Activity tracking is temporarily unavailable:", error);
      throw error;
    });
  };

  // Count one unique visitor per professional profile within a rolling 24-hour window.
  sendActivity("profile_view").catch(() => {});

  const recordEngagement = (eventType) => sendActivity(eventType);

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
  if (artisan.phone) {
    phone.href = `tel:${String(artisan.phone).replace(/[^\d+]/g, "")}`;
    phone.setAttribute("aria-label", `Call ${artisan.businessName}`);
    phone.addEventListener("click", () => recordEngagement("phone_click"));
  } else {
    phone.hidden = true;
  }
  const whatsappNumber = (value) => {
    let digits = String(value || "").replace(/\D/g, "");
    if (digits.startsWith("0")) digits = "234" + digits.slice(1);
    if (digits.length === 10) digits = "234" + digits;
    return digits;
  };
  const whatsappMessage = "Hello " + artisan.businessName + ", I found your profile on IB Connect. I am interested in your " + artisan.category + " services. Please let me know how I can make an enquiry.";
  const whatsappUrl = () => {
    const digits = whatsappNumber(artisan.whatsapp || artisan.phone);
    return digits ? "https://wa.me/" + digits + "?text=" + encodeURIComponent(whatsappMessage) : "";
  };

  if (whatsappLink) {
    const url = whatsappUrl();
    if (url) {
      whatsappLink.href = url;
      whatsappLink.target = "_blank";
      whatsappLink.rel = "noopener noreferrer";
      whatsappLink.hidden = false;
      whatsappLink.addEventListener("click", () => recordEngagement("whatsapp_click"));
    }
  }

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

  requestBtn?.addEventListener("click", () => {
    recordEngagement("booking_form_open");
    openModal();
  });
  // Contact Artisan prioritizes a direct phone call. WhatsApp remains available
  // through the separate Chat on WhatsApp link in the profile details.
  contactBtn?.addEventListener("click", () => {
    if (artisan.phone) {
      const phoneNumber = String(artisan.phone).replace(/[^\d+]/g, "");
      recordEngagement("phone_click");
      window.location.href = `tel:${phoneNumber}`;
    } else if (artisan.whatsapp) {
      const digits = whatsappNumber(artisan.whatsapp);
      recordEngagement("whatsapp_click");
      window.open(`https://wa.me/${digits}`, "_blank", "noopener,noreferrer");
    } else {
      alert("Contact details are not available for this professional yet.");
    }
  });
  closeBtn?.addEventListener("click", closeModal);
  modal?.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  if (bookingForm) {
    const feedback = document.createElement("p");
    feedback.id = "booking-form-message";
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");
    feedback.style.marginTop = "12px";
    bookingForm.append(feedback);
    const dateInput = bookingForm.elements.serviceDate;
    if (dateInput) dateInput.min = new Date().toISOString().slice(0, 10);
    bookingForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!bookingForm.reportValidity()) return;
      const button = bookingForm.querySelector('button[type="submit"]');
      const originalLabel = button?.textContent || "Send Request";
      if (button) { button.disabled = true; button.textContent = "Sending…"; }
      feedback.textContent = "Sending your request…";
      feedback.className = "";
      const values = new FormData(bookingForm);
      try {
        const response = await fetch("/api/request-service", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            professionalId: artisan.id,
            customerName: values.get("customerName"),
            customerPhone: values.get("customerPhone"),
            customerEmail: values.get("customerEmail"),
            serviceDate: values.get("serviceDate"),
            serviceDescription: values.get("serviceDescription"),
            turnstileToken: window.turnstile?.getResponse() || ""
          })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "Your request could not be sent. Please try again.");
        bookingForm.reset();
        window.turnstile?.reset();
        feedback.textContent = "Request sent! Reference: " + result.reference + ". " + (result.emailSent ? "A confirmation email has been sent." : "Keep this reference to track your request.");
        const trackLink = document.createElement("a");
        trackLink.href = "track-request.html";
        trackLink.className = "track-request-success-link";
        trackLink.innerHTML = '<i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i><span>Track request status</span>';
        feedback.append(trackLink);
        feedback.className = "is-success";
      } catch (error) {
        console.error("Service request submission failed:", error);
        feedback.textContent = error.message || "We couldn't send your request. Please try again.";
        feedback.className = "is-error";
        window.turnstile?.reset();
      } finally {
        if (button) { button.disabled = false; button.textContent = originalLabel; }
      }
    });
  }
});

// Profile-page photo preview: opens each selected image in-place.
document.addEventListener("DOMContentLoaded", () => {
  const gallery = document.getElementById("profile-gallery");
  if (!gallery) return;

  const installViewer = () => {
    const tiles = [...gallery.querySelectorAll(".profile-gallery-tile")];
    if (!tiles.length || gallery.dataset.viewerReady === "true") return;
    gallery.dataset.viewerReady = "true";
    const photos = tiles.map(tile => ({
      url: tile.querySelector("img")?.src,
      alt: tile.querySelector("img")?.alt || "Professional work photo"
    })).filter(photo => photo.url);
    if (!photos.length) return;

    const viewer = document.createElement("div");
    viewer.className = "gallery-lightbox profile-photo-lightbox";
    viewer.hidden = true;
    viewer.setAttribute("role", "dialog");
    viewer.setAttribute("aria-modal", "true");
    viewer.setAttribute("aria-label", "Work photo preview");
    viewer.innerHTML = `
      <button class="gallery-lightbox-close" type="button" aria-label="Close photo viewer">&times;</button>
      <button class="gallery-lightbox-prev" type="button" aria-label="Previous photo"><i class="fa-solid fa-chevron-left"></i></button>
      <div class="gallery-lightbox-content">
        <div class="gallery-lightbox-image-stage"><img class="gallery-lightbox-image" alt="" draggable="false"></div>
        <div class="gallery-lightbox-toolbar">
          <button class="gallery-zoom-out" type="button" aria-label="Zoom out">−</button>
          <button class="gallery-zoom-reset" type="button" aria-label="Reset zoom">100%</button>
          <button class="gallery-zoom-in" type="button" aria-label="Zoom in">+</button>
        </div>
        <p class="gallery-lightbox-counter" aria-live="polite"></p>
      </div>
      <button class="gallery-lightbox-next" type="button" aria-label="Next photo"><i class="fa-solid fa-chevron-right"></i></button>`;
    document.body.append(viewer);

    const image = viewer.querySelector(".gallery-lightbox-image");
    const counter = viewer.querySelector(".gallery-lightbox-counter");
    const close = viewer.querySelector(".gallery-lightbox-close");
    const prev = viewer.querySelector(".gallery-lightbox-prev");
    const next = viewer.querySelector(".gallery-lightbox-next");
    const zoomIn = viewer.querySelector(".gallery-zoom-in");
    const zoomOut = viewer.querySelector(".gallery-zoom-out");
    const zoomReset = viewer.querySelector(".gallery-zoom-reset");
    let active = 0, trigger = null, scale = 1, x = 0, y = 0;
    let pinchDistance = 0, pinchScale = 1, startX = 0, startY = 0, originX = 0, originY = 0;

    const applyZoom = () => {
      image.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      image.style.cursor = scale > 1 ? "grab" : "zoom-in";
      zoomReset.textContent = `${Math.round(scale * 100)}%`;
      zoomOut.disabled = scale <= 1;
      zoomIn.disabled = scale >= 4;
    };
    const setZoom = value => {
      scale = Math.min(4, Math.max(1, value));
      if (scale === 1) x = y = 0;
      applyZoom();
    };
    const render = () => {
      image.src = photos[active].url;
      image.alt = photos[active].alt;
      counter.textContent = `${active + 1} / ${photos.length}`;
      prev.disabled = next.disabled = photos.length < 2;
      setZoom(1);
    };
    const open = (index, element) => {
      active = index; trigger = element; render();
      viewer.hidden = false;
      document.body.classList.add("gallery-viewer-open");
      close.focus();
    };
    const shut = () => {
      viewer.hidden = true;
      document.body.classList.remove("gallery-viewer-open");
      image.removeAttribute("src");
      setZoom(1);
      trigger?.focus();
    };
    const move = direction => {
      active = (active + direction + photos.length) % photos.length;
      render();
    };

    tiles.forEach((tile, index) => {
      tile.style.cursor = "zoom-in";
      tile.setAttribute("role", "button");
      tile.setAttribute("tabindex", "0");
      tile.setAttribute("aria-label", `Preview work photo ${index + 1} of ${photos.length}`);
      tile.addEventListener("click", event => {
        if (event.target.closest(".profile-gallery-more")) return;
        event.preventDefault();
        open(index, tile);
      });
      tile.addEventListener("keydown", event => {
        if (event.target !== tile || !["Enter", " "].includes(event.key)) return;
        event.preventDefault();
        open(index, tile);
      });
    });

    close.addEventListener("click", shut);
    prev.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));
    zoomIn.addEventListener("click", () => setZoom(scale + .5));
    zoomOut.addEventListener("click", () => setZoom(scale - .5));
    zoomReset.addEventListener("click", () => setZoom(1));
    viewer.addEventListener("click", event => { if (event.target === viewer) shut(); });
    document.addEventListener("keydown", event => {
      if (viewer.hidden) return;
      if (event.key === "Escape") shut();
      if (event.key === "ArrowLeft" && scale === 1) move(-1);
      if (event.key === "ArrowRight" && scale === 1) move(1);
      if ((event.key === "+" || event.key === "=") && !event.ctrlKey && !event.metaKey) setZoom(scale + .5);
      if (event.key === "-" && !event.ctrlKey && !event.metaKey) setZoom(scale - .5);
      if (event.key === "0") setZoom(1);
    });
    viewer.addEventListener("wheel", event => {
      if (viewer.hidden) return;
      event.preventDefault();
      setZoom(scale + (event.deltaY < 0 ? .2 : -.2));
    }, { passive: false });

    image.addEventListener("touchstart", event => {
      if (event.touches.length === 2) {
        pinchDistance = Math.hypot(event.touches[0].clientX - event.touches[1].clientX, event.touches[0].clientY - event.touches[1].clientY);
        pinchScale = scale;
      } else if (event.touches.length === 1 && scale > 1) {
        startX = event.touches[0].clientX; startY = event.touches[0].clientY; originX = x; originY = y;
      }
    }, { passive: true });
    image.addEventListener("touchmove", event => {
      if (event.touches.length === 2 && pinchDistance) {
        event.preventDefault();
        const distance = Math.hypot(event.touches[0].clientX - event.touches[1].clientX, event.touches[0].clientY - event.touches[1].clientY);
        setZoom(pinchScale * distance / pinchDistance);
      } else if (event.touches.length === 1 && scale > 1) {
        event.preventDefault();
        x = originX + event.touches[0].clientX - startX;
        y = originY + event.touches[0].clientY - startY;
        applyZoom();
      }
    }, { passive: false });
    image.addEventListener("touchend", event => { if (event.touches.length < 2) pinchDistance = 0; }, { passive: true });
    image.addEventListener("dblclick", () => setZoom(scale > 1 ? 1 : 2));
    image.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch" || scale <= 1) return;
      image.setPointerCapture(event.pointerId);
      startX = event.clientX; startY = event.clientY; originX = x; originY = y;
    });
    image.addEventListener("pointermove", event => {
      if (!image.hasPointerCapture(event.pointerId) || scale <= 1) return;
      x = originX + event.clientX - startX;
      y = originY + event.clientY - startY;
      applyZoom();
    });
  };

  const observer = new MutationObserver(installViewer);
  observer.observe(gallery, { childList: true });
  installViewer();
});
