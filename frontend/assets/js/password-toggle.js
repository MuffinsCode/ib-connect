// Add an accessible show/hide control to every password input on this page.
document.querySelectorAll('input[type="password"]').forEach((input, index) => {
  if (input.dataset.passwordToggle === "ready") return;
  input.dataset.passwordToggle = "ready";

  const wrapper = document.createElement("span");
  wrapper.className = "password-field-wrap";
  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "password-toggle";
  button.setAttribute("aria-label", "Show password");
  button.setAttribute("aria-pressed", "false");
  button.innerHTML = '<i class="fa-regular fa-eye" aria-hidden="true"></i>';
  button.addEventListener("click", () => {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.setAttribute("aria-label", show ? "Hide password" : "Show password");
    button.setAttribute("aria-pressed", String(show));
    button.innerHTML = show
      ? '<i class="fa-regular fa-eye-slash" aria-hidden="true"></i>'
      : '<i class="fa-regular fa-eye" aria-hidden="true"></i>';
    input.focus();
  });
  wrapper.appendChild(button);
});
