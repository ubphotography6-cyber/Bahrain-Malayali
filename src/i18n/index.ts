import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ml from './ml.json';
import en from './en.json';

const savedLang = typeof window !== 'undefined' ? localStorage.getItem('bm_lang') : null;

i18n.use(initReactI18next).init({
  resources: {
    ml: { translation: ml },
    en: { translation: en },
  },
  lng: savedLang === 'en' ? 'en' : 'ml', // Malayalam is always default
  fallbackLng: 'ml',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
