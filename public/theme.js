// Runs before the page is drawn, so a dark theme never starts with a white flash. src/theme.ts does the rest.
try {
  var choice = localStorage.getItem('daytrail-theme')
  if (choice === 'dark' || (choice !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.dataset.theme = 'dark'
} catch { /* Storage is blocked: the light theme is fine. */ }
