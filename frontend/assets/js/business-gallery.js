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

    grid.replaceChildren();
    photos.forEach((photo, index) => {
      const figure = document.createElement("figure");
      const image = document.createElement("img");
      image.src = photo.url;
      image.alt = `${business.businessName || "Business"} work sample ${index + 1}`;
      image.loading = "lazy";
      image.referrerPolicy = "no-referrer";
      figure.append(image);
      grid.append(figure);
    });

    showStatus(`${photos.length} work photo${photos.length === 1 ? "" : "s"}`);
  } catch (error) {
    console.error("Could not load business gallery:", error);
    showStatus("We could not load this gallery. Please refresh the page.", true);
  }
});
