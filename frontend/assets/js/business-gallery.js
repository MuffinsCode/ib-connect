import { doc, getDocFromServer } from "firebase/firestore";
import { db } from "./firebase.js";

document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const professionalId = params.get("id");
  const title = document.getElementById("gallery-business-name");
  const category = document.getElementById("gallery-business-category");
  const grid = document.getElementById("business-gallery-grid");
  const status = document.getElementById("gallery-status");
  const back = document.getElementById("gallery-back-link");

  const showStatus = (message, isError = false) => {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  };

  if (!professionalId) {
    showStatus("This business gallery could not be found.", true);
    return;
  }

  try {
    const snapshot = await getDocFromServer(doc(db, "professionals", professionalId));
    if (!snapshot.exists()) {
      showStatus("This business is no longer available.", true);
      return;
    }

    const business = snapshot.data();
    if (business.verificationStatus !== "approved" || business.accountStatus !== "active") {
      showStatus("This business gallery is not currently available.", true);
      return;
    }

    const photos = Array.isArray(business.galleryImages)
      ? business.galleryImages.filter((item) => item?.url).slice(0, 30)
      : [];

    title.textContent = business.businessName || "Business gallery";
    category.textContent = business.category || "Professional";
    back.href = `artisan-profile.html?id=${encodeURIComponent(snapshot.id)}`;

    if (!photos.length) {
      showStatus("This professional has not added work photos yet.");
      return;
    }

    const viewer = document.createElement("div");
    viewer.className = "gallery-lightbox";
    viewer.hidden = true;
    viewer.setAttribute("role", "dialog");
    viewer.setAttribute("aria-modal", "true");
    viewer.setAttribute("aria-label", "Photo viewer");
    viewer.innerHTML = `
      <button class="gallery-lightbox-close" type="button" aria-label="Close photo viewer">&times;</button>
      <button class="gallery-lightbox-prev" type="button" aria-label="Previous photo"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
      <div class="gallery-lightbox-content">
        <img class="gallery-lightbox-image" alt="">
        <p class="gallery-lightbox-counter" aria-live="polite"></p>
      </div>
      <button class="gallery-lightbox-next" type="button" aria-label="Next photo"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
    `;
    document.body.append(viewer);

    const preview = viewer.querySelector(".gallery-lightbox-image");
    const counter = viewer.querySelector(".gallery-lightbox-counter");
    const closeButton = viewer.querySelector(".gallery-lightbox-close");
    const previousButton = viewer.querySelector(".gallery-lightbox-prev");
    const nextButton = viewer.querySelector(".gallery-lightbox-next");
    let activeIndex = 0;
    let lastTrigger = null;
    let touchStartX = 0;

    const renderPhoto = () => {
      const photo = photos[activeIndex];
      preview.src = photo.url;
      preview.alt = `${business.businessName || "Business"} work sample ${activeIndex + 1}`;
      counter.textContent = `${activeIndex + 1} / ${photos.length}`;
      previousButton.disabled = photos.length < 2;
      nextButton.disabled = photos.length < 2;
    };

    const openViewer = (index, trigger) => {
      activeIndex = index;
      lastTrigger = trigger;
      renderPhoto();
      viewer.hidden = false;
      document.body.classList.add("gallery-viewer-open");
      closeButton.focus();
    };

    const closeViewer = () => {
      viewer.hidden = true;
      document.body.classList.remove("gallery-viewer-open");
      preview.removeAttribute("src");
      lastTrigger?.focus();
    };

    const movePhoto = (direction) => {
      activeIndex = (activeIndex + direction + photos.length) % photos.length;
      renderPhoto();
    };

    photos.forEach((photo, index) => {
      const figure = document.createElement("figure");
      const trigger = document.createElement("button");
      const image = document.createElement("img");
      trigger.type = "button";
      trigger.className = "gallery-photo-trigger";
      trigger.setAttribute("aria-label", `View photo ${index + 1} of ${photos.length}`);
      image.src = photo.url;
      image.alt = `${business.businessName || "Business"} work sample ${index + 1}`;
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      trigger.append(image);
      trigger.addEventListener("click", () => openViewer(index, trigger));
      figure.append(trigger);
      grid.append(figure);
    });

    closeButton.addEventListener("click", closeViewer);
    previousButton.addEventListener("click", () => movePhoto(-1));
    nextButton.addEventListener("click", () => movePhoto(1));
    viewer.addEventListener("click", (event) => {
      if (event.target === viewer) closeViewer();
    });
    document.addEventListener("keydown", (event) => {
      if (viewer.hidden) return;
      if (event.key === "Escape") closeViewer();
      if (event.key === "ArrowLeft") movePhoto(-1);
      if (event.key === "ArrowRight") movePhoto(1);
    });
    viewer.addEventListener("touchstart", (event) => {
      touchStartX = event.changedTouches[0].clientX;
    }, { passive: true });
    viewer.addEventListener("touchend", (event) => {
      const delta = event.changedTouches[0].clientX - touchStartX;
      if (Math.abs(delta) > 55) movePhoto(delta < 0 ? 1 : -1);
    }, { passive: true });

    showStatus(`${photos.length} work photo${photos.length === 1 ? "" : "s"} · Select a photo to view it`);
  } catch (error) {
    console.error("Could not load business gallery:", error);
    showStatus("We could not load this gallery. Please refresh the page.", true);
  }
});
