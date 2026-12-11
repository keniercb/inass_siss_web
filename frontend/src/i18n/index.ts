import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import common_esCU from './locales/es-CU/common.json';
import common_esES from './locales/es-ES/common.json';
import common_enUS from './locales/en-US/common.json';
import auth_esCU from './locales/es-CU/auth.json';
import auth_esES from './locales/es-ES/auth.json';
import auth_enUS from './locales/en-US/auth.json';

// Feature: catalogs
import catalogs_esCU from '@/features/catalogs/i18n/locales/es-CU/catalogs.json';
import catalogs_esES from '@/features/catalogs/i18n/locales/es-ES/catalogs.json';
import catalogs_enUS from '@/features/catalogs/i18n/locales/en-US/catalogs.json';

// Feature: municipalities
import municipalities_esCU from '@/features/municipalities/i18n/locales/es-CU/municipalities.json';
import municipalities_esES from '@/features/municipalities/i18n/locales/es-ES/municipalities.json';
import municipalities_enUS from '@/features/municipalities/i18n/locales/en-US/municipalities.json';

// Feature: agencies
import agencies_esCU from '@/features/agencies/i18n/locales/es-CU/agencies.json';
import agencies_esES from '@/features/agencies/i18n/locales/es-ES/agencies.json';
import agencies_enUS from '@/features/agencies/i18n/locales/en-US/agencies.json';

// Feature: people
import people_esCU from '@/features/people/i18n/locales/es-CU/people.json';
import people_esES from '@/features/people/i18n/locales/es-ES/people.json';
import people_enUS from '@/features/people/i18n/locales/en-US/people.json';

// Feature: organizations (entities, offices, signatures)
import organizations_esCU from '@/features/organizations/i18n/locales/es-CU/organizations.json';
import organizations_esES from '@/features/organizations/i18n/locales/es-ES/organizations.json';
import organizations_enUS from '@/features/organizations/i18n/locales/en-US/organizations.json';

// Feature: legal-basis
import legalBasis_esCU from '@/features/legal-basis/i18n/locales/es-CU/legal-basis.json';
import legalBasis_esES from '@/features/legal-basis/i18n/locales/es-ES/legal-basis.json';
import legalBasis_enUS from '@/features/legal-basis/i18n/locales/en-US/legal-basis.json';

// Feature: users
import users_esCU from '@/features/users/i18n/locales/es-CU/users.json';
import users_esES from '@/features/users/i18n/locales/es-ES/users.json';
import users_enUS from '@/features/users/i18n/locales/en-US/users.json';

// Feature: roles
import roles_esCU from '@/features/roles/i18n/locales/es-CU/roles.json';
import roles_esES from '@/features/roles/i18n/locales/es-ES/roles.json';
import roles_enUS from '@/features/roles/i18n/locales/en-US/roles.json';

// Feature: pension-cases
import pensionCases_esCU from '@/features/pension-cases/i18n/locales/es-CU/pension-cases.json';
import pensionCases_esES from '@/features/pension-cases/i18n/locales/es-ES/pension-cases.json';
import pensionCases_enUS from '@/features/pension-cases/i18n/locales/en-US/pension-cases.json';

// Feature: pensioners
import pensioners_esCU from '@/features/pensioners/i18n/locales/es-CU/pensioners.json';
import pensioners_esES from '@/features/pensioners/i18n/locales/es-ES/pensioners.json';
import pensioners_enUS from '@/features/pensioners/i18n/locales/en-US/pensioners.json';

// Feature: settings
import settings_esCU from '@/features/settings/i18n/locales/es-CU/settings.json';
import settings_esES from '@/features/settings/i18n/locales/es-ES/settings.json';
import settings_enUS from '@/features/settings/i18n/locales/en-US/settings.json';

// Feature: disability-config
import disabilityConfig_esCU from '@/features/disability-config/i18n/locales/es-CU/disability-config.json';
import disabilityConfig_esES from '@/features/disability-config/i18n/locales/es-ES/disability-config.json';
import disabilityConfig_enUS from '@/features/disability-config/i18n/locales/en-US/disability-config.json';

// Feature: audit
import audit_esCU from '@/features/audit/i18n/locales/es-CU/audit.json';
import audit_esES from '@/features/audit/i18n/locales/es-ES/audit.json';
import audit_enUS from '@/features/audit/i18n/locales/en-US/audit.json';

export const SUPPORTED_LANGUAGES = ['es-CU', 'es-ES', 'en-US'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: SupportedLanguage = 'es-CU';

// En entorno de tests, forzar español-Cuba (jsdom defaultea a en-US)
const IS_TEST_ENV =
  (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test') ||
  (typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { MODE?: string } }).env?.MODE === 'test');

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      'es-CU': {
        common: common_esCU, auth: auth_esCU, catalogs: catalogs_esCU,
        municipalities: municipalities_esCU, agencies: agencies_esCU,
        settings: settings_esCU, people: people_esCU,
        organizations: organizations_esCU, 'legal-basis': legalBasis_esCU,
        users: users_esCU, roles: roles_esCU, 'pension-cases': pensionCases_esCU, pensioners: pensioners_esCU, payments: payments_esCU,
        'disability-config': disabilityConfig_esCU, reports: reports_esCU, 'payment-instruments': paymentInstruments_esCU,
        audit: audit_esCU,
      },
      'es-ES': {
        common: common_esES, auth: auth_esES, catalogs: catalogs_esES,
        municipalities: municipalities_esES, agencies: agencies_esES,
        settings: settings_esES, people: people_esES,
        organizations: organizations_esES, 'legal-basis': legalBasis_esES,
        users: users_esES, roles: roles_esES, 'pension-cases': pensionCases_esES, pensioners: pensioners_esES, payments: payments_esES,
        'disability-config': disabilityConfig_esES, reports: reports_esES, 'payment-instruments': paymentInstruments_esES,
        audit: audit_esES,
      },
      'en-US': {
        common: common_enUS, auth: auth_enUS, catalogs: catalogs_enUS,
        municipalities: municipalities_enUS, agencies: agencies_enUS,
        settings: settings_enUS, people: people_enUS,
        organizations: organizations_enUS, 'legal-basis': legalBasis_enUS,
        users: users_enUS, roles: roles_enUS, 'pension-cases': pensionCases_enUS, pensioners: pensioners_enUS, payments: payments_enUS,
        'disability-config': disabilityConfig_enUS, reports: reports_enUS, 'payment-instruments': paymentInstruments_enUS,
        audit: audit_enUS,
      },
    },
    // En tests: forzar es-CU. En dev/prod: usar detector.
    lng: IS_TEST_ENV ? DEFAULT_LANGUAGE : undefined,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    ns: ['common', 'auth', 'catalogs', 'municipalities', 'agencies', 'settings', 'people', 'organizations', 'legal-basis', 'users', 'roles', 'pension-cases', 'pensioners', 'payments', 'disability-config', 'reports', 'payment-instruments', 'audit'],
    defaultNS: 'common',
    interpolation: {
      escapeValue: false,
    },
    detection: IS_TEST_ENV
      ? undefined
      : {
          order: ['localStorage', 'navigator', 'htmlTag'],
          lookupLocalStorage: 'sgp.lang',
          caches: ['localStorage'],
        },
  });

export default i18n;

// Feature: payments
import payments_esCU from '@/features/payments/i18n/locales/es-CU/payments.json';
import payments_esES from '@/features/payments/i18n/locales/es-ES/payments.json';
import payments_enUS from '@/features/payments/i18n/locales/en-US/payments.json';

// Feature: reports
import reports_esCU from '@/features/reports/i18n/locales/es-CU/reports.json';
import reports_esES from '@/features/reports/i18n/locales/es-ES/reports.json';
import reports_enUS from '@/features/reports/i18n/locales/en-US/reports.json';

// Feature: payment-instruments
import paymentInstruments_esCU from '@/features/payment-instruments/i18n/locales/es-CU/payment-instruments.json';
import paymentInstruments_esES from '@/features/payment-instruments/i18n/locales/es-ES/payment-instruments.json';
import paymentInstruments_enUS from '@/features/payment-instruments/i18n/locales/en-US/payment-instruments.json';
