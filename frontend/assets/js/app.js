// alert("iB Connect is loading...")

"use strict";

document.addEventListener("DOMContentLoaded", () => {

    // MOBILE MENU TOGGLE
    const menuBtn = document.getElementById("menu-btn");

    const mobileMenu = document.getElementById("mobile-menu");

    const menuIcon = document.getElementById("menu-icon");

    // Homepage search sends the selected filters to the artisan directory.
    const homepageSearchForm = document.getElementById("homepage-artisan-search");
    homepageSearchForm ?.addEventListener("submit", (event) => {
        event.preventDefault();

        const searchInput = document.getElementById("homepage-artisan-query");
        const locationInput = document.getElementById("homepage-artisan-location");
        const categoryInput = document.getElementById("homepage-artisan-category");

        const searchTerm = searchInput ?.value.trim() || "";
        const location = locationInput ?.value.trim() || "";
        const category = categoryInput ?.value || "all";

        // Do not send visitors to the directory until they provide a filter.
        if (!searchTerm && !location && category === "all") {
            let feedback = document.getElementById("homepage-search-feedback");

            if (!feedback) {
                feedback = document.createElement("p");
                feedback.id = "homepage-search-feedback";
                feedback.className = "mt-3 text-sm text-red-500";
                feedback.setAttribute("role", "status");
                homepageSearchForm.appendChild(feedback);
            }

            feedback.textContent = "Please enter a service, business name, location, or select a category before searching.";
            searchInput ?.focus();
            return;
        }

        document.getElementById("homepage-search-feedback") ?.remove();

        const params = new URLSearchParams();
        if (searchTerm) params.set("search", searchTerm);
        if (location) params.set("location", location);
        if (category !== "all") params.set("category", category);

        window.location.href = `pages/artisans.html?${params.toString()}#artisan-results`;
    });


    // Inner pages use shared-nav.js for menu handling.
    // Avoid attaching a second click handler that would toggle the menu twice.
    if (!document.getElementById("shared-site-header")) {
        menuBtn ?.addEventListener("click", () => {
            if (!mobileMenu) return;
            const isOpen = mobileMenu.classList.toggle("open");
            menuBtn.setAttribute("aria-expanded", String(isOpen));
            menuIcon ?.classList.toggle("fa-bars", !isOpen);
            menuIcon ?.classList.toggle("fa-xmark", isOpen);
        });
    }


    // CTA BUTTONS 
    const findArtisanBtn = document.getElementById("cta-find-artisan");

    const becomePartnerBtn = document.getElementById("cta-become-partner");

    findArtisanBtn ?.addEventListener("click", () => {});

    becomePartnerBtn ?.addEventListener("click", () => {});

});


// FOOTER YEAR 
const currentYear = document.getElementById("current-year");

if (currentYear) currentYear.textContent = new Date().getFullYear();