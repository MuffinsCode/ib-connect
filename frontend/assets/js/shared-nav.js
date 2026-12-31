// Shared navigation for inner pages. Homepage markup remains the design source.
(() => {
  const page = location.pathname.split('/').pop() || 'index.html';
  if (page === 'index.html' || location.pathname.endsWith('/')) {
    document.body.classList.add('nav-ready');
    return;
  }

  const header = document.querySelector('header');
  if (!header) return;

  const home = '../index.html';
  const categories = '../index.html#categories';
  const active = (file) => page === file ? ' active' : '';
  header.id = 'shared-site-header';
  header.className = 'fixed top-0 left-0 w-full bg-white shadow-sm z-50';

  const professionalPages = [
    'professional-dashboard.html', 'professional-notifications.html',
    'professional-requests.html', 'professional-profile.html',
    'professional-images.html', 'professional-activity.html',
    'professional-notification-settings.html'
  ];

  if (professionalPages.includes(page) || page === 'founder-dashboard.html') {
    const isFounder = page === 'founder-dashboard.html';
    const signOutId = isFounder ? 'founder-sign-out' : 'professional-sign-out';
    const mobileSignOutId = isFounder ? 'founder-sign-out-mobile' : 'professional-sign-out-mobile';
    header.innerHTML = `
      <div class="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav class="h-20 flex items-center justify-between">
          <a href="${home}" class="flex items-center gap-2" aria-label="IB Connect home">
            <i class="fa-solid fa-location-dot text-primary text-2xl"></i>
            <span class="logo-text">IB Connect</span>
          </a>
          <div class="hidden sm:flex items-center gap-5">
            <button class="theme-toggle" id="theme-toggle-desktop" type="button" data-theme-toggle aria-label="Switch to dark mode" title="Switch to dark mode"><i class="fa-solid fa-moon" aria-hidden="true"></i></button>
            <a href="${home}" class="btn-outline">Home</a>
            <button id="${signOutId}" class="btn-outline" type="button">Log out</button>
          </div>
          <button class="theme-toggle lg:hidden" id="theme-toggle-mobile" type="button" data-theme-toggle aria-label="Switch to dark mode" title="Switch to dark mode"><i class="fa-solid fa-moon" aria-hidden="true"></i></button>
          <button id="menu-btn" class="lg:hidden text-2xl text-slate-800" type="button"
            aria-label="Open navigation menu" aria-expanded="false" aria-controls="mobile-menu">
            <i id="menu-icon" class="fa-solid fa-bars"></i>
          </button>
        </nav>
      </div>
      <div id="mobile-menu" class="mobile-menu" aria-hidden="true">
        <a href="${home}">Home</a>
        <button id="${mobileSignOutId}" class="btn-outline mobile-sign-out" type="button">Log out</button>
      </div>`;
    document.body.classList.add('nav-ready');
    return;
  }

  header.innerHTML = `
    <div class="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <nav class="h-20 flex items-center justify-between">
        <a href="${home}" class="flex items-center gap-2">
          <i class="fa-solid fa-location-dot text-primary text-2xl"></i>
          <span class="logo-text">IB Connect</span>
        </a>
        <ul id="desktop-nav-links" class="hidden lg:flex items-center gap-10">
          <li><a href="${home}" class="nav-link">Home</a></li>
          <li><a href="${categories}" class="nav-link">Categories</a></li>
          <li><a href="artisans.html" class="nav-link${active('artisans.html')}">Find professionals</a></li>
          <li><a href="how-it-works.html" class="nav-link${active('how-it-works.html')}">How it works</a></li>
          <li><a href="contact.html" class="nav-link${active('contact.html')}">Contact</a></li>
          <li><a href="support.html" class="nav-link${active('support.html')}">Support</a></li>
        </ul>
        <div id="desktop-nav-actions" class="hidden lg:flex items-center gap-4">
          <button class="theme-toggle" id="theme-toggle-desktop" type="button" data-theme-toggle aria-label="Switch to dark mode" title="Switch to dark mode"><i class="fa-solid fa-moon" aria-hidden="true"></i></button>
          <a href="professional-login.html" class="btn-outline">Login</a>
          <a href="professional-register.html" class="btn-primary">Become a Partner</a>
        </div>
        <button class="theme-toggle lg:hidden" id="theme-toggle-mobile" type="button" data-theme-toggle aria-label="Switch to dark mode" title="Switch to dark mode"><i class="fa-solid fa-moon" aria-hidden="true"></i></button>
        <button id="menu-btn" class="lg:hidden text-2xl text-slate-800" type="button"
          aria-label="Open navigation menu" aria-expanded="false" aria-controls="mobile-menu">
          <i id="menu-icon" class="fa-solid fa-bars"></i>
        </button>
      </nav>
    </div>
    <div id="mobile-menu" class="mobile-menu" aria-hidden="true">
      <a href="${home}">Home</a>
      <a href="${categories}">Categories</a>
      <a href="artisans.html">Find professionals</a>
      <a href="how-it-works.html">How it works</a>
      <a href="contact.html">Contact</a>
      <a href="support.html">Support</a>
      <div class="mobile-menu-actions">
        <a href="professional-login.html" class="btn-outline">Login</a>
        <a href="artisans.html" class="btn-primary">Find a professional</a>
      </div>
    </div>`;
  document.body.classList.add('nav-ready');
})();

document.addEventListener('click', async (event) => {
  const menuButton = event.target.closest('#menu-btn');
  if (menuButton) {
    const menu = document.getElementById('mobile-menu');
    const icon = document.getElementById('menu-icon');
    if (!menu) return;
    const isOpen = menu.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menu.setAttribute('aria-hidden', String(!isOpen));
    icon ?.classList.toggle('fa-bars', !isOpen);
    icon ?.classList.toggle('fa-xmark', isOpen);
    return;
  }

  if (event.target.closest('#mobile-menu a')) {
    const menu = document.getElementById('mobile-menu');
    const button = document.getElementById('menu-btn');
    const icon = document.getElementById('menu-icon');
    menu ?.classList.remove('open');
    menu ?.setAttribute('aria-hidden', 'true');
    button ?.setAttribute('aria-expanded', 'false');
    icon ?.classList.add('fa-bars');
    icon ?.classList.remove('fa-xmark');
    return;
  }

  const signOutButton = event.target.closest(
    '#professional-sign-out, #professional-sign-out-mobile'
  );
  if (!signOutButton) return;
  signOutButton.disabled = true;
  signOutButton.textContent = 'Signing out…';
  try {
    const [{
      signOut
    }, {
      auth
    }] = await Promise.all([
      import('firebase/auth'),
      import('./firebase.js')
    ]);
    await signOut(auth);
    window.location.replace('professional-login.html');
  } catch (error) {
    console.error('Professional sign-out failed:', error);
    signOutButton.disabled = false;
    signOutButton.textContent = 'Log out';
    window.alert('We could not sign you out. Please check your connection and try again.');
  }
});


// Global light/dark theme toggle.
(() => {
  const storageKey = 'ib-connect-theme';

  const currentTheme = () =>
    document.documentElement.dataset.theme ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  const updateThemeButtons = () => {
    const theme = currentTheme();
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      const nextTheme = theme === 'dark' ? 'light' : 'dark';
      button.setAttribute('aria-label', `Switch to ${nextTheme} mode`);
      button.setAttribute('title', `Switch to ${nextTheme} mode`);
      const icon = button.querySelector('i');
      icon ?.classList.toggle('fa-sun', theme === 'dark');
      icon ?.classList.toggle('fa-moon', theme !== 'dark');
    });
  };

  updateThemeButtons();

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-theme-toggle]');
    if (!button) return;

    const nextTheme = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = nextTheme;
    try {
      localStorage.setItem(storageKey, nextTheme);
    } catch (error) {
      console.warn('Theme preference could not be saved:', error);
    }
    updateThemeButtons();
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener ?.('change', (event) => {
    let savedTheme = null;
    try {
      savedTheme = localStorage.getItem(storageKey);
    } catch {}
    if (!savedTheme) {
      document.documentElement.dataset.theme = event.matches ? 'dark' : 'light';
      updateThemeButtons();
    }
  });
})();


// Enforce one visible theme toggle and keep it correct after resizing.
(() => {
  const syncThemeToggle = () => {
    const desktopViewport = window.matchMedia('(min-width: 1024px)').matches;
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      const isDesktopButton = button.id === 'theme-toggle-desktop';
      button.style.setProperty('display', isDesktopButton === desktopViewport ? 'inline-flex' : 'none', 'important');
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncThemeToggle, {
      once: true
    });
  } else {
    syncThemeToggle();
  }
  window.addEventListener('resize', syncThemeToggle);
})();