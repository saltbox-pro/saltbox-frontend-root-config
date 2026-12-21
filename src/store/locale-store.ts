import type {
  AppLanguage,
  LocalePersistencePort,
  LocalePersister,
} from "@saltbox/saltbox-frontend-common";
import { makeAutoObservable } from "mobx";

// Значения дублируют APP_LANG_STORAGE_KEY, APP_LANGUAGES и detectInitialLang из common:
// runtime-импорт common затягивает в бандл хоста всю библиотеку вместе с antd и react.
const LOCALE_STORAGE_KEY = "currentLocale";
const SUPPORTED_LOCALE_CODES: readonly string[] = ["en", "ru"];

const isSupportedLocale = (value: string): value is AppLanguage =>
  SUPPORTED_LOCALE_CODES.includes(value);

const SUPPORTED_LOCALES = SUPPORTED_LOCALE_CODES.filter(isSupportedLocale);
const [DEFAULT_LOCALE] = SUPPORTED_LOCALES;

const normalizeLocale = (value: string | null | undefined): AppLanguage | undefined => {
  const code = value?.toLowerCase().trim().split("-")[0];
  return code && isSupportedLocale(code) ? code : undefined;
};

const detectInitialLocale = (): AppLanguage =>
  normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY)) ??
  normalizeLocale(navigator.language) ??
  DEFAULT_LOCALE;

export class LocaleStore implements LocalePersistencePort {
  currentLocale: AppLanguage = detectInitialLocale();

  readonly supportedLocales: AppLanguage[] = [...SUPPORTED_LOCALES];

  private persist: LocalePersister | null = null;

  constructor() {
    makeAutoObservable(this);
    document.documentElement.lang = this.currentLocale;
  }

  setPersister(persist: LocalePersister | null) {
    this.persist = persist;
  }

  applyLocale(locale: AppLanguage) {
    if (locale === this.currentLocale) return;
    this.writeLocale(locale);
    window.location.reload();
  }

  async setLocale(locale: AppLanguage) {
    if (locale === this.currentLocale) return;

    await this.persist?.(locale);

    this.writeLocale(locale);
    window.location.reload();
  }

  private writeLocale(locale: AppLanguage) {
    this.currentLocale = locale;
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    document.documentElement.lang = locale;
  }
}

export const localeStore = new LocaleStore();
