import { collection, getDocsFromServer, query, where } from "firebase/firestore";
import { db } from "./firebase.js";

document.addEventListener("DOMContentLoaded", async () => {
  const grid = document.getElementById("featured-artisan-grid");
  if (!grid) return;

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  try {
    const approvedQuery = query(
      collection(db, "professionals"),
      where("verificationStatus", "==", "approved"),
      where("accountStatus", "==", "active")
    );
    const snapshot = await getDocsFromServer(approvedQuery);
    const featured = snapshot.docs
      .map((entry) => ({ id: entry.id, ...entry.data() }))
      .filter((item) => item.featuredOnHomepage === true)
      .sort((a, b) => String(a.businessName || "").localeCompare(String(b.businessName || "")))
      .slice(0, 3);

    if (!featured.length) {
      grid.innerHTML = '<div class="featured-empty-state"><i class="fa-solid fa-store"></i><p>Featured professionals will appear here soon.</p></div>';
      return;
    }

    grid.innerHTML = featured.map((artisan) => {
      const image = artisan.profileImage?.url
        ? `<img class="homepage-featured-image" src="${escapeHTML(artisan.profileImage.url)}" alt="${escapeHTML(artisan.businessName)}" loading="lazy">`
        : '<div class="artisan-placeholder"><i class="fa-solid fa-user"></i></div>';
      const reviews = Number(artisan.totalReviews || 0);
      const rating = Number(artisan.averageRating || 0);
      const ratingMarkup = reviews
        ? `<i class="fa-solid fa-star"></i><strong>${rating.toFixed(1)}</strong><span>(${reviews} reviews)</span>`
        : '<span>No reviews yet</span>';

      return `
        <article class="artisan-card homepage-featured-card">
          <div class="artisan-image">
            ${image}
            <span class="verified-badge"><i class="fa-solid fa-circle-check"></i> Verified</span>
          </div>
          <div class="artisan-content">
            <span class="artisan-category">${escapeHTML(artisan.category || "Professional")}</span>
            <h3>${escapeHTML(artisan.businessName || "Local professional")}</h3>
            <div class="artisan-rating">${ratingMarkup}</div>
            <p class="artisan-location"><i class="fa-solid fa-location-dot"></i> ${escapeHTML(artisan.location || "Ibadan, Oyo State")}</p>
            <div class="artisan-footer">
              <a href="pages/artisan-profile.html?id=${encodeURIComponent(artisan.id)}" class="artisan-link">View Profile</a>
            </div>
          </div>
        </article>`;
    }).join("");
  } catch (error) {
    console.error("Could not load homepage featured professionals:", error);
    grid.innerHTML = '<p class="featured-load-error" role="status">Featured professionals could not be loaded right now.</p>';
  }
});
