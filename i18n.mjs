import {englishUi} from './ui-en.mjs?v=0.1.83';
// Display strings only. Keep route keys, catalog IDs and user-entered text unchanged.
const messages = Object.freeze({
  es: Object.freeze({
    'nav.projects': 'Proyectos',
    'nav.calc': 'Calculadora',
    'nav.stock': 'Depósitos',
    'nav.ideas': 'Qué puedo construir',
    'nav.map': 'Mapa',
    'nav.diary': 'Diario de guerra',
    'nav.settings': 'Ajustes',
    'nav.open': 'Abrir menú',
    'nav.close': 'Cerrar menú',
    'app.notebook': 'Cuaderno logístico',
    'war.number': 'Guerra {number}',
    'account.gate.stock': 'Inicia sesión para desbloquear Depósitos',
    'account.gate.diary': 'Inicia sesión para desbloquear el Diario de guerra',
    'account.signIn': 'Iniciar sesión con Google',
  }),
  en: Object.freeze({
    'nav.projects': 'Projects',
    'nav.calc': 'Calculator',
    'nav.stock': 'Depots',
    'nav.ideas': 'What can I build?',
    'nav.map': 'Map',
    'nav.diary': 'War diary',
    'nav.settings': 'Settings',
    'nav.open': 'Open menu',
    'nav.close': 'Close menu',
    'app.notebook': 'Logistics notebook',
    'war.number': 'War {number}',
    'account.gate.stock': 'Sign in to unlock Depots',
    'account.gate.diary': 'Sign in to unlock the war diary',
    'account.signIn': 'Sign in with Google',
  }),
});

export const supportedLanguages = Object.freeze(Object.keys(messages));
export const messageKeys = Object.freeze(Object.keys(messages.es));

export function makeTranslator(language = 'es') {
  const locale = Object.hasOwn(messages, language) ? language : 'es';
  return (key, values = {}) => {
    const template = Object.hasOwn(messages[locale], key) ? messages[locale][key] : key;
    return template.replace(/\{(\w+)\}/g, (whole, name) => Object.hasOwn(values, name) ? String(values[name]) : whole);
  };
}

export const languageStorageKey = 'hexlog.language.v1';
export function readLanguage(storage) {
  try { return (storage ?? globalThis.localStorage)?.getItem(languageStorageKey) === 'en' ? 'en' : 'es'; }
  catch { return 'es'; }
}
export function writeLanguage(language, storage) {
  if (!supportedLanguages.includes(language)) return false;
  try {
    const target = storage ?? globalThis.localStorage;
    if (!target) return false;
    target.setItem(languageStorageKey, language);
    return true;
  } catch { return false; }
}
export const uiLanguage = () => globalThis.document?.documentElement?.lang === 'en' ? 'en' : 'es';
const uiFormats = Object.fromEntries([['es','es-ES'],['en','en-GB']].map(([key,tag])=>[key,new Intl.NumberFormat(tag,{maximumFractionDigits:2,useGrouping:'always'})]));
export const formatUI = n => uiFormats[uiLanguage()].format(n);
export function ui(source,values={}) {
  if(typeof source!=='string')return source;
  const template = uiLanguage()==='en'&&Object.hasOwn(englishUi,source) ? englishUi[source] : source;
  return template.replace(/\{(\w+)\}/g, (whole,name)=>Object.hasOwn(values,name)?String(values[name]):whole);
}
