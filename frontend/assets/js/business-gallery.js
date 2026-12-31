import {
  doc,
  getDocFromServer
} from "firebase/firestore";
import {
  db
} from "./firebase.js";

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

    const photos = Array.isArray(business.galleryImages) ?
      business.galleryImages.filter((item) => item ?.url).slice(0, 30) :
      [];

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
        <div class="gallery-lightbox-image-stage">
          <img class="gallery-lightbox-image" alt="" draggable="false">
        </div>
        <div class="gallery-lightbox-toolbar" aria-label="Image zoom controls">
          <button class="gallery-zoom-out" type="button" aria-label="Zoom out" title="Zoom out">−</button>
          <button class="gallery-zoom-reset" type="button" aria-label="Reset zoom" title="Reset zoom">100%</button>
          <button class="gallery-zoom-in" type="button" aria-label="Zoom in" title="Zoom in">+</button>
        </div>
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
    const zoomInButton = viewer.querySelector(".gallery-zoom-in");
    const zoomOutButton = viewer.querySelector(".gallery-zoom-out");
    const zoomResetButton = viewer.querySelector(".gallery-zoom-reset");

    let activeIndex = 0;
    let lastTrigger = null;
    let scale = 1;
    let translateX = 0;
    let translateY = 0;
    let touchStartDistance = 0;
    let touchStartScale = 1;
    let panStartX = 0;
    let panStartY = 0;
    let panOriginX = 0;
    let panOriginY = 0;

    const applyZoom = () => {
      preview.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
      preview.style.cursor = scale > 1 ? "grab" : "zoom-in";
      zoomResetButton.textContent = `${Math.round(scale * 100)}%`;
      zoomOutButton.disabled = scale <= 1;
      zoomInButton.disabled = scale >= 4;
    };

    const setZoom = (nextScale) => {
      scale = Math.min(4, Math.max(1, nextScale));
      if (scale === 1) {
        translateX = 0;
        translateY = 0;
      }
      applyZoom();
    };

    const renderPhoto = () => {
      const photo = photos[activeIndex];
      preview.src = photo.url;
      preview.alt = `${business.businessName || "Business"} work sample ${activeIndex + 1}`;
      counter.textContent = `${activeIndex + 1} / ${photos.length}`;
      previousButton.disabled = photos.length < 2;
      nextButton.disabled = photos.length < 2;
      setZoom(1);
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
      setZoom(1);
      lastTrigger ?.focus();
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
    zoomInButton.addEventListener("click", () => setZoom(scale + 0.5));
    zoomOutButton.addEventListener("click", () => setZoom(scale - 0.5));
    zoomResetButton.addEventListener("click", () => setZoom(1));

    viewer.addEventListener("click", (event) => {
      if (event.target === viewer) closeViewer();
    });

    document.addEventListener("keydown", (event) => {
      if (viewer.hidden) return;
      if (event.key === "Escape") closeViewer();
      if (event.key === "ArrowLeft" && scale === 1) movePhoto(-1);
      if (event.key === "ArrowRight" && scale === 1) movePhoto(1);
      if ((event.key === "+" || event.key === "=") && !event.ctrlKey && !event.metaKey) setZoom(scale + 0.5);
      if (event.key === "-" && !event.ctrlKey && !event.metaKey) setZoom(scale - 0.5);
      if (event.key === "0") setZoom(1);
    });

    // Mouse wheel zoom on desktop; prevent page scrolling while the viewer is open.
    viewer.addEventListener("wheel", (event) => {
      if (viewer.hidden) return;
      event.preventDefault();
      setZoom(scale + (event.deltaY < 0 ? 0.2 : -0.2));
    }, {
      passive: false
    });

    // Pinch to zoom on touchscreens. A one-finger drag pans only when zoomed;
    // it never changes to another photo, preventing accidental gallery swipes.
    preview.addEventListener("touchstart", (event) => {
      if (event.touches.length === 2) {
        touchStartDistance = Math.hypot(
          event.touches[0].clientX - event.touches[1].clientX,
          event.touches[0].clientY - event.touches[1].clientY
        );
        touchStartScale = scale;
      } else if (event.touches.length === 1 && scale > 1) {
        panStartX = event.touches[0].clientX;
        panStartY = event.touches[0].clientY;
        panOriginX = translateX;
        panOriginY = translateY;
      }
    }, {
      passive: true
    });

    preview.addEventListener("touchmove", (event) => {
      if (event.touches.length === 2 && touchStartDistance) {
        event.preventDefault();
        const distance = Math.hypot(
          event.touches[0].clientX - event.touches[1].clientX,
          event.touches[0].clientY - event.touches[1].clientY
        );
        setZoom(touchStartScale * (distance / touchStartDistance));
      } else if (event.touches.length === 1 && scale > 1) {
        event.preventDefault();
        translateX = panOriginX + event.touches[0].clientX - panStartX;
        translateY = panOriginY + event.touches[0].clientY - panStartY;
        applyZoom();
      }
    }, {
      passive: false
    });

    preview.addEventListener("touchend", (event) => {
      if (event.touches.length < 2) touchStartDistance = 0;
    }, {
      passive: true
    });

    // Double-click / double-tap toggles a useful 2x view.
    preview.addEventListener("dblclick", () => setZoom(scale > 1 ? 1 : 2));

    // Drag to inspect a zoomed image with a mouse or trackpad.
    preview.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch" || scale <= 1) return;
      preview.setPointerCapture(event.pointerId);
      panStartX = event.clientX;
      panStartY = event.clientY;
      panOriginX = translateX;
      panOriginY = translateY;
      preview.style.cursor = "grabbing";
    });
    preview.addEventListener("pointermove", (event) => {
      if (!preview.hasPointerCapture(event.pointerId) || scale <= 1) return;
      translateX = panOriginX + event.clientX - panStartX;
      translateY = panOriginY + event.clientY - panStartY;
      applyZoom();
      preview.style.cursor = "grabbing";
    });
    preview.addEventListener("pointerup", () => {
      if (scale > 1) preview.style.cursor = "grab";
    });

    showStatus(`${photos.length} work photo${photos.length === 1 ? "" : "s"} · Select a photo to view it`);
  } catch (error) {
    console.error("Could not load business gallery:", error);
    showStatus("We could not load this gallery. Please refresh the page.", true);
  }
});