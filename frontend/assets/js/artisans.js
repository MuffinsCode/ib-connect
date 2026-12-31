import {
  collection,
  getDocsFromServer,
  query,
  where
} from "firebase/firestore";
import {
  db
} from "./firebase.js";

"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  const artisanGrid = document.getElementById("artisan-grid");
  const searchInput = document.getElementById("artisan-search-input");
  const locationFilter = document.getElementById("artisan-location-filter");
  const categoryFilter = document.getElementById("artisan-category-filter");
  const searchButton = document.getElementById("artisan-search-btn");
  const clearButton = document.getElementById("artisan-clear-btn");
  const artisanCount = document.getElementById("artisan-count");
  const emptyState = document.getElementById("artisan-empty-state");
  const locationSuggestions = document.getElementById("artisan-location-suggestions");

  if (!artisanGrid) return;

  let directoryArtisans = [];

  const categoryAliases = {
    electrician: ["electrician", "electrical", "electrical services"],
    plumbing: ["plumbing", "plumber", "plumbers"],
    mechanic: ["mechanic", "mechanics", "auto mechanic", "automotive"],
    photography: ["photography", "photographer", "photographers"],
    "fashion designer": ["fashion designer", "fashion design", "tailor", "tailoring"],
    "makeup artist": ["makeup artist", "makeup", "make-up", "mua"]
  };

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    } [char]));
  }

  function normalize(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function whatsappNumber(phone) {
    let digits = String(phone || "").replace(/\D/g, "");
    if (digits.startsWith("0")) digits = "234" + digits.slice(1);
    if (digits.length === 10) digits = "234" + digits;
    return digits;
  }

  function whatsappLink(artisan) {
    const number = whatsappNumber(artisan.whatsapp || artisan.phone);
    const message = `Hello ${artisan.businessName}, I found your profile on IB Connect. I am interested in your ${artisan.category} services. Please let me know how I can make an enquiry.`;
    return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
  }

  function createArtisanCard(artisan) {
    const card = document.createElement("article");
    card.className = "artisan-card directory-artisan-card";
    card.dataset.artisanId = artisan.id;
    card.dataset.category = normalize(artisan.category);

    const imageMarkup = artisan.profileImage ?.url ?
      `<img class="directory-profile-image" src="${escapeHTML(artisan.profileImage.url)}" alt="${escapeHTML(artisan.businessName)} profile" loading="lazy">` :
      '<div class="artisan-placeholder"><i class="fa-solid fa-user"></i></div>';

    const contactNumber = whatsappNumber(artisan.whatsapp || artisan.phone);
    const whatsappMarkup = contactNumber ?
      `<a href="${whatsappLink(artisan)}" class="whatsapp-enquiry" target="_blank" rel="noopener noreferrer" aria-label="Enquire with ${escapeHTML(artisan.businessName)} on WhatsApp"><i class="fa-brands fa-whatsapp"></i> WhatsApp</a>` :
      "";

    card.innerHTML = `
      <div class="artisan-image directory-artisan-image">
        ${imageMarkup}
        <span class="verified-badge" aria-label="Verified professional"><i class="fa-solid fa-circle-check" aria-hidden="true"></i><span class="verified-label">Verified</span></span>
      </div>
      <div class="artisan-content directory-artisan-content">
        <span class="artisan-category">${escapeHTML(artisan.category)}</span>
        <h3>${escapeHTML(artisan.businessName)}</h3>
        <div class="artisan-rating">
          ${Number(artisan.reviews) > 0
            ? `<i class="fa-solid fa-star"></i><strong>${escapeHTML(Number(artisan.rating).toFixed(1))}</strong><span>(${escapeHTML(artisan.reviews)} reviews)</span>`
            : `<span>No reviews yet</span>`}
        </div>
        <p class="artisan-location"><i class="fa-solid fa-location-dot"></i> ${escapeHTML(artisan.location)}</p>
        <div class="directory-card-actions">
          <a href="artisan-profile.html?id=${encodeURIComponent(artisan.id)}" class="artisan-link">View Profile</a>
          ${whatsappMarkup}
        </div>
      </div>`;
    return card;
  }

  function renderArtisans(list) {
    artisanGrid.replaceChildren(...list.map(createArtisanCard));
    if (artisanCount) {
      artisanCount.textContent = `${list.length} professional${list.length === 1 ? "" : "s"} found`;
    }
    if (emptyState) {
      emptyState.classList.toggle("hidden", list.length !== 0);
      if (!list.length) {
        emptyState.textContent = directoryArtisans.length ?
          "No professionals match these filters. Try a different service or location, or clear your filters." :
          "There are currently no approved professionals available. Please check back soon.";
      }
    }
  }

  function filterArtisans() {
    const stopWords = new Set(["in", "near", "at", "the", "and", "for", "a", "an", "of"]);
    const terms = normalize(searchInput ?.value).split(" ").filter((term) => term && !stopWords.has(term));
    const locationTerm = normalize(locationFilter ?.value);
    const selectedCategory = normalize(categoryFilter ?.value || "all");

    const filtered = directoryArtisans.filter((artisan) => {
      const category = normalize(artisan.category);
      const aliases = categoryAliases[selectedCategory] || [selectedCategory];
      const categoryMatch = selectedCategory === "all" || aliases.some((alias) =>
        category === normalize(alias) || category.includes(normalize(alias))
      );
      const artisanAliases = categoryAliases[category] || Object.values(categoryAliases)
        .flat()
        .filter((alias) => category.includes(normalize(alias)) || normalize(alias).includes(category));

      const searchableText = normalize([
        artisan.businessName,
        artisan.category,
        artisan.location,
        artisan.description,
        ...artisanAliases,
        ...(artisan.services || [])
      ].join(" "));
      const searchMatch = terms.every((term) => searchableText.includes(term));
      const locationMatch = !locationTerm || normalize(artisan.location).includes(locationTerm);

      return categoryMatch && searchMatch && locationMatch;
    });

    renderArtisans(filtered);
  }

  function populateLocationSuggestions() {
    if (!locationSuggestions) return;
    const locations = new Set();
    directoryArtisans.forEach(({
      location
    }) => {
      const value = String(location || "").trim();
      if (value) locations.add(value);
    });
    locationSuggestions.replaceChildren(...[...locations].sort().map((location) => {
      const option = document.createElement("option");
      option.value = location;
      return option;
    }));
  }

  async function loadApprovedProfessionals() {
    artisanGrid.innerHTML = '<p class="text-slate-500">Loading approved professionals…</p>';
    try {
      const approvedQuery = query(
        collection(db, "professionals"),
        where("verificationStatus", "==", "approved"),
        where("accountStatus", "==", "active")
      );
      // Always fetch the latest public profile data so newly uploaded images appear
      // on directory cards instead of an older cached profile snapshot.
      const snapshot = await getDocsFromServer(approvedQuery);
      directoryArtisans = snapshot.docs.map((item) => {
        const data = item.data();
        return {
          id: item.id,
          businessName: data.businessName || "Professional business",
          category: data.category || "Other",
          location: data.location || "Ibadan, Oyo State",
          phone: data.phone || "",
          whatsapp: data.whatsapp || data.phone || "",
          description: data.description || "",
          services: Array.isArray(data.services) ? data.services : [],
          profileImage: data.profileImage || null,
          rating: Number(data.averageRating) || 0,
          reviews: Number(data.totalReviews) || 0,
          verified: true
        };
      });
      directoryArtisans.sort((a, b) => a.businessName.localeCompare(b.businessName));
      populateLocationSuggestions();
      filterArtisans();
    } catch (error) {
      console.error("Could not load approved professionals:", error);
      artisanGrid.innerHTML = '<p class="text-red-600" role="alert">We could not load professionals right now. Please refresh the page.</p>';
      if (artisanCount) artisanCount.textContent = "";
      if (emptyState) emptyState.classList.add("hidden");
    }
  }

  const params = new URLSearchParams(window.location.search);
  if (searchInput) searchInput.value = params.get("search") || "";
  if (locationFilter) locationFilter.value = params.get("location") || "";
  if (categoryFilter && params.has("category")) categoryFilter.value = params.get("category");

  searchButton ?.addEventListener("click", () => {
    filterArtisans();
    document.getElementById("artisan-results") ?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });
  clearButton ?.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    if (locationFilter) locationFilter.value = "";
    if (categoryFilter) categoryFilter.value = "all";
    window.history.replaceState({}, "", window.location.pathname);
    filterArtisans();
  });
  searchInput ?.addEventListener("input", filterArtisans);
  locationFilter ?.addEventListener("input", filterArtisans);
  categoryFilter ?.addEventListener("change", filterArtisans);
  [searchInput, locationFilter].forEach((input) => input ?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      filterArtisans();
    }
  }));

  await loadApprovedProfessionals();
});