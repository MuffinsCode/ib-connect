import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase.js";

"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  const artisanGrid = document.getElementById("artisan-grid");
  const searchInput = document.getElementById("artisan-search-input");
  const locationFilter = document.getElementById("artisan-location-filter");
  const categoryFilter = document.getElementById("artisan-category-filter");
  const searchButton = document.getElementById("artisan-search-btn");
  const artisanCount = document.getElementById("artisan-count");
  const emptyState = document.getElementById("artisan-empty-state");

  if (!artisanGrid) return;

  let directoryArtisans = [];

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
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
    card.dataset.category = String(artisan.category).toLowerCase();

    card.innerHTML = `
      <div class="artisan-image directory-artisan-image">
        <div class="artisan-placeholder"><i class="fa-solid fa-user"></i></div>
        <span class="verified-badge"><i class="fa-solid fa-circle-check"></i> Verified</span>
      </div>
      <div class="artisan-content directory-artisan-content">
        <span class="artisan-category">${escapeHTML(artisan.category)}</span>
        <h3>${escapeHTML(artisan.businessName)}</h3>
        <div class="artisan-rating">
          ${Number(artisan.reviews) > 0
            ? `<i class="fa-solid fa-star"></i><strong>${escapeHTML(Number(artisan.rating).toFixed(1))}</strong><span>(${escapeHTML(artisan.reviews)} reviews)</span>`
            : `<span>No reviews yet</span>`}
        </div>
        <p class="artisan-location"><i class="fa-solid fa-location-dot"></i>${escapeHTML(artisan.location)}</p>
        <div class="directory-card-actions">
          <a href="artisan-profile.html?id=${encodeURIComponent(artisan.id)}" class="artisan-link">View Profile</a>
          <a href="${whatsappLink(artisan)}" class="whatsapp-enquiry" target="_blank" rel="noopener noreferrer" aria-label="Enquire with ${escapeHTML(artisan.businessName)} on WhatsApp">
            <i class="fa-brands fa-whatsapp"></i> WhatsApp
          </a>
        </div>
      </div>`;
    return card;
  }

  function renderArtisans(list) {
    artisanGrid.replaceChildren(...list.map(createArtisanCard));
    artisanCount.textContent = `${list.length} professional${list.length === 1 ? "" : "s"}`;
    if (emptyState) {
      emptyState.classList.toggle("hidden", list.length !== 0);
      if (!list.length) emptyState.textContent = directoryArtisans.length
        ? "No professionals match your search. Try another service or category."
        : "There are currently no approved professionals available. Please check back soon.";
    }
  }

  function filterArtisans() {
    const term = (searchInput?.value || "").toLowerCase().trim();
    const locationTerm = (locationFilter?.value || "").toLowerCase().trim();
    const category = (categoryFilter?.value || "all").toLowerCase();
    const aliases = { plumber: "plumbing", photographer: "photography" };
    const selectedCategory = aliases[category] || category;

    const filtered = directoryArtisans.filter((artisan) => {
      const artisanCategory = String(artisan.category || "").toLowerCase();
      const categoryWords = artisanCategory === "plumbing" ? "plumber plumbing" :
        artisanCategory === "photography" ? "photographer photography" : artisanCategory;
      const searchable = [artisan.businessName, artisan.category, categoryWords, artisan.location, ...(artisan.services || [])].join(" ").toLowerCase();
      const location = String(artisan.location || "").toLowerCase();
      const categoryMatch = selectedCategory === "all" || artisanCategory === selectedCategory;
      return searchable.includes(term) && location.includes(locationTerm) && categoryMatch;
    });
    renderArtisans(filtered);
  }

  async function loadApprovedProfessionals() {
    artisanGrid.innerHTML = '<p class="text-slate-500">Loading approved professionals…</p>';
    try {
      const approvedQuery = query(
        collection(db, "professionals"),
        where("verificationStatus", "==", "approved"),
        where("accountStatus", "==", "active")
      );
      const snapshot = await getDocs(approvedQuery);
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
          rating: Number(data.averageRating) || 0,
          reviews: Number(data.totalReviews) || 0,
          verified: true
        };
      });
      directoryArtisans.sort((a, b) => a.businessName.localeCompare(b.businessName));
      filterArtisans();
    } catch (error) {
      console.error("Could not load approved professionals:", error);
      artisanGrid.innerHTML = '<p class="text-red-600" role="alert">We could not load professionals right now. Please refresh the page.</p>';
      artisanCount.textContent = "";
      if (emptyState) emptyState.classList.add("hidden");
    }
  }

  const params = new URLSearchParams(window.location.search);
  if (searchInput) searchInput.value = params.get("search") || "";
  if (locationFilter) locationFilter.value = params.get("location") || "";
  if (categoryFilter && params.has("category")) categoryFilter.value = params.get("category");

  searchButton?.addEventListener("click", () => {
    filterArtisans();
    document.getElementById("artisan-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  searchInput?.addEventListener("input", filterArtisans);
  locationFilter?.addEventListener("input", filterArtisans);
  categoryFilter?.addEventListener("change", filterArtisans);
  [searchInput, locationFilter].forEach((input) => input?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); filterArtisans(); }
  }));

  await loadApprovedProfessionals();
});
