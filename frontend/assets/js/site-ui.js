const menuButton = document.querySelector('[data-menu-button]');
const menu = document.querySelector('[data-mobile-menu]');
menuButton ?.addEventListener('click', () => {
    const open = menu.classList.toggle('hidden') === false;
    menuButton.setAttribute('aria-expanded', String(open));
});
document.querySelectorAll('[data-demo-form]').forEach(form => form.addEventListener('submit', e => {
    e.preventDefault();
    const note = form.querySelector('[data-form-message]');
    if (note) note.textContent = 'This frontend demo is ready for backend connection. No account or request has been saved.';
}));
document.querySelectorAll('[data-status-action]').forEach(button => button.addEventListener('click', () => {
    const status = button.closest('[data-professional-row]') ?.querySelector('[data-account-status]');
    if (status) {
        status.textContent = button.dataset.statusAction;
        status.className = 'text-xs font-semibold rounded-full px-3 py-1 bg-amber-100 text-amber-800';
    }
}));