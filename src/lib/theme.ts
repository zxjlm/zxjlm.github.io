/** All theme controls share the same stored preference and DOM state. */
export function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark');
  try { localStorage.setItem('vueuse-color-scheme', dark ? 'dark' : 'light'); } catch {}
  return dark;
}
