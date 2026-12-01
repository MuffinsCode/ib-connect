/* IB Connect professional registration: frontend validation and local image previews only. */
(() => {
  const form = document.getElementById('professional-registration-form');
  if (!form) return;

  const message = document.getElementById('registration-form-message');
  const profileInput = document.getElementById('business-profile-image');
  const coverInput = document.getElementById('business-cover-image');
  const galleryInput = document.getElementById('business-gallery-images');
  const password = document.getElementById('register-password');
  const confirmPassword = document.getElementById('register-password-confirm');
  const maxBytes = 5 * 1024 * 1024;
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const previewUrls = [];

  function showMessage(text, type) {
    message.textContent = text;
    message.className = 'register-form-message' + (type ? ' is-' + type : '');
  }

  function validateImage(file) {
    if (!allowedTypes.includes(file.type)) return 'Please select a JPG, PNG or WebP image.';
    if (file.size > maxBytes) return 'Each image must be 5MB or smaller.';
    return '';
  }

  function previewSingle(input, targetId, emptyIcon, emptyText) {
    const target = document.getElementById(targetId);
    input.addEventListener('change', () => {
      target.replaceChildren();
      const file = input.files && input.files[0];
      if (!file) {
        target.innerHTML = '<i class="' + emptyIcon + '"></i><span>' + emptyText + '</span>';
        return;
      }
      const error = validateImage(file);
      if (error) {
        input.value = '';
        target.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i><span>' + error + '</span>';
        showMessage(error, 'error');
        return;
      }
      const url = URL.createObjectURL(file);
      previewUrls.push(url);
      const image = document.createElement('img');
      image.src = url;
      image.alt = 'Selected image preview';
      target.append(image);
    });
  }

  previewSingle(profileInput, 'profile-image-preview', 'fa-regular fa-image', 'Image preview');
  previewSingle(coverInput, 'cover-image-preview', 'fa-regular fa-images', 'Cover preview');

  galleryInput.addEventListener('change', () => {
    const target = document.getElementById('gallery-image-preview');
    target.replaceChildren();
    const files = Array.from(galleryInput.files || []);
    if (files.length > 6) {
      galleryInput.value = '';
      target.textContent = 'Please choose no more than 6 gallery images.';
      showMessage('You can upload a maximum of 6 gallery images.', 'error');
      return;
    }
    for (const file of files) {
      const error = validateImage(file);
      if (error) {
        galleryInput.value = '';
        target.textContent = error;
        showMessage(error, 'error');
        return;
      }
    }
    if (!files.length) {
      target.textContent = 'Your selected work images will appear here.';
      return;
    }
    files.forEach(file => {
      const url = URL.createObjectURL(file);
      previewUrls.push(url);
      const image = document.createElement('img');
      image.src = url;
      image.alt = 'Portfolio image preview';
      target.append(image);
    });
  });

  confirmPassword.addEventListener('input', () => {
    confirmPassword.setCustomValidity(
      confirmPassword.value && confirmPassword.value !== password.value
        ? 'Your passwords do not match.'
        : ''
    );
  });
  password.addEventListener('input', () => {
    confirmPassword.setCustomValidity(
      confirmPassword.value && confirmPassword.value !== password.value
        ? 'Your passwords do not match.'
        : ''
    );
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    showMessage('', '');
    confirmPassword.setCustomValidity(
      confirmPassword.value === password.value ? '' : 'Your passwords do not match.'
    );

    if (!form.reportValidity()) {
      showMessage('Please check the highlighted fields and complete the form.', 'error');
      return;
    }
    const phone = form.elements.phone.value.replace(/[\s()-]/g, '');
    const whatsapp = form.elements.whatsapp.value.trim().replace(/[\s()-]/g, '');
    if (!/^\+?[0-9]{10,15}$/.test(phone) || (whatsapp && !/^\+?[0-9]{10,15}$/.test(whatsapp))) {
      showMessage('Enter a valid phone and WhatsApp number, including the country code where possible.', 'error');
      return;
    }
    const profileFile = profileInput.files && profileInput.files[0];
    if (!profileFile) {
      showMessage('Please add a business logo or profile image.', 'error');
      profileInput.focus();
      return;
    }
    const gallery = Array.from(galleryInput.files || []);
    if (gallery.length > 6) {
      showMessage('You can upload a maximum of 6 gallery images.', 'error');
      return;
    }

    showMessage('Your form passed the frontend checks. No account or application has been created or submitted yet. Firebase authentication, secure image uploads and founder review will be connected in the next backend stage.', 'success');
  });

  window.addEventListener('beforeunload', () => previewUrls.forEach(url => URL.revokeObjectURL(url)));
})();
