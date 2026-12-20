// Landing entrance (motion spec moment 1): decide before the first paint, the full entrance once, a short one
// afterwards. A same-origin file rather than an inline script, so the CSP needs no new hash.
try {
  document.documentElement.classList.add(localStorage.getItem('sf-landed') ? 'hero-repeat' : 'hero-first');
  localStorage.setItem('sf-landed', '1');
} catch (e) {
  document.documentElement.classList.add('hero-repeat');
}
