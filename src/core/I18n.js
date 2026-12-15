import { STRINGS } from '../data/strings.js';

let lang = 'en';
export function setLanguage(l) {
  lang = STRINGS[l] ? l : 'en';
  document.documentElement.lang = lang;
}
export function getLanguage() {
  return lang;
}
/** Translate a key with {placeholder} substitution; falls back to English, then the key itself. */
export function t(key, vars = null) {
  let s = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
