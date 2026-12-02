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
  header.innerHTML = `
    <div class="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <nav class="h-20 flex items-center justify-between">
        <a href="${home}" class="flex items-center gap-2">
          <i class="fa-solid fa-location-dot text-primary text-2xl"></i>
          <span class="logo-text">IB Connect</span>
        </a>
        <ul class="hidden lg:flex items-center gap-10">
          <li><a href="${home}" class="nav-link">Home</a></li>
          <li><a href="${categories}" class="nav-link">Categories</a></li>
          <li><a href="artisans.html" class="nav-link${active('artisans.html')}">Find professionals</a></li>
          <li><a href="how-it-works.html" class="nav-link${active('how-it-works.html')}">How it works</a></li>
          <li><a href="contact.html" class="nav-link${active('contact.html')}">Contact</a></li>
          <li><a href="support.html" class="nav-link${active('support.html')}">Support</a></li>
        </ul>
        <div class="hidden lg:flex items-center gap-4">
          <a href="professional-login.html" class="btn-outline">Login</a>
          <a href="professional-register.html" class="btn-primary">Become a Partner</a>
        </div>
        <button id="menu-btn" class="lg:hidden text-2xl text-slate-800" type="button" aria-label="Open navigation menu" aria-expanded="false">
          <i id="menu-icon" class="fa-solid fa-bars"></i>
        </button>
      </nav>
    </div>
    <div id="mobile-menu" class="mobile-menu">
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

// Delegated events keep the menu working even if another page script runs later.
document.addEventListener('click', (event) => {
  const menuButton = event.target.closest('#menu-btn');
  if (menuButton) {
    const menu = document.getElementById('mobile-menu');
    const icon = document.getElementById('menu-icon');
    if (!menu) return;
    const isOpen = menu.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(isOpen));
    icon?.classList.toggle('fa-bars', !isOpen);
    icon?.classList.toggle('fa-xmark', isOpen);
    return;
  }

  if (event.target.closest('#mobile-menu a')) {
    const menu = document.getElementById('mobile-menu');
    const button = document.getElementById('menu-btn');
    const icon = document.getElementById('menu-icon');
    menu?.classList.remove('open');
    button?.setAttribute('aria-expanded', 'false');
    icon?.classList.add('fa-bars');
    icon?.classList.remove('fa-xmark');
    }
});