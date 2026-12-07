import { authHandlers } from './auth';
import { catalogsHandlers } from './catalogs';
import { settingsHandlers } from './settings';
import { municipalitiesHandlers } from './municipalities';
import { agenciesHandlers } from './agencies';
import { peopleHandlers } from './people';
import { organizationsHandlers, legalBasisHandlers } from './organizations';
import { usersHandlers } from './users';
import { rolesHandlers } from './roles';
import { pensionCasesHandlers } from './pension-cases';
import { pensionersHandlers } from './pensioners';
import { paymentsHandlers } from './payments';
import { disabilityConfigHandlers } from './disability-config';
import { reportsHandlers } from './reports';
import { paymentInstrumentHandlers } from './payment-instruments';
import { auditLogsHandlers } from './audit-logs';

// Handlers MSW de todos los módulos
export const handlers = [
  ...authHandlers,
  ...catalogsHandlers,
  ...settingsHandlers,
  ...municipalitiesHandlers,
  ...agenciesHandlers,
  ...peopleHandlers,
  ...organizationsHandlers,
  ...legalBasisHandlers,
  ...usersHandlers,
  ...rolesHandlers,
  ...pensionCasesHandlers,
  ...pensionersHandlers,
  ...paymentsHandlers,
  ...disabilityConfigHandlers,
  ...reportsHandlers,
  ...paymentInstrumentHandlers,
  ...auditLogsHandlers,
];
