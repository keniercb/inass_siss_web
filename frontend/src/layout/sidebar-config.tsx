import {
  LayoutDashboard,
  Users,
  Building,
  Building2,
  FolderKanban,
  Scale,
  Landmark,
  BarChart3,
  ShieldCheck,
  Library,
  Settings,
  UserCog,
  KeyRound,
  FolderOpen,
  MapPin,
  Banknote,
  HeartPulse,
  Accessibility,
  Lock,
  CreditCard,
  Wallet,
  MonitorSmartphone,
  type LucideIcon,
} from 'lucide-react';

export interface SidebarItem {
  /** Clave i18n del label — se resuelve en el namespace common (nav.*) */
  label: string;
  path: string;
  icon: LucideIcon;
  permiso: string;
  /** Sub-items para menús colapsables (ej. Catálogos con 18 tipos) */
  children?: SidebarItem[];
}

// Sub-menú de catálogos: 18 tipos uniformes + municipios + agencias.
// Task 74 (Bloque C): catálogo `diseases` añadido — entidad uniforme para el bloque
// de invalidez del expediente (D-7401). `payment-types` eliminado (Task 42: el cobro
// se gestiona por agency-types.payment_form).
const catalogChildren: SidebarItem[] = [
  { label: 'nav.catalog_children.provinces', path: '/catalogos/provinces', icon: MapPin, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.agency_types', path: '/catalogos/agency-types', icon: Banknote, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.organizations', path: '/catalogos/organizations', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.entity_types', path: '/catalogos/entity-types', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.office_types', path: '/catalogos/office-types', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.legal_basis_types', path: '/catalogos/legal-basis-types', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.scientific_categories', path: '/catalogos/scientific-categories', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.educational_levels', path: '/catalogos/educational-levels', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.occupational_categories', path: '/catalogos/occupational-categories', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.pension_types', path: '/catalogos/pension-types', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.beneficiary_types', path: '/catalogos/beneficiary-types', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.races', path: '/catalogos/races', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.positions', path: '/catalogos/positions', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.pension_regimes', path: '/catalogos/pension-regimes', icon: FolderOpen, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.income_concepts', path: '/catalogos/income-concepts', icon: FolderOpen, permiso: 'catalogs.view' },
  // Task 74 (Bloque C): catálogo de enfermedades — eje del bloque de invalidez.
  { label: 'nav.catalog_children.diseases', path: '/catalogos/diseases', icon: HeartPulse, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.municipios', path: '/catalogos/municipios', icon: MapPin, permiso: 'catalogs.view' },
  { label: 'nav.catalog_children.agencias', path: '/catalogos/agencias', icon: Banknote, permiso: 'catalogs.view' },
];

// Definición de entradas del sidebar por permiso (sección 2.2 matriz rol×módulo×acción).
// El label es la clave i18n en common (nav.*): cada locale la resuelve al idioma
// activo (es-CU/es-ES español, en-US inglés). El Sidebar traduce al renderizar.
export const sidebarConfig: SidebarItem[] = [
  {
    label: 'nav.dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    permiso: 'cases.view',
  },
  {
    label: 'nav.people',
    path: '/personas',
    icon: Users,
    permiso: 'people.view',
  },
  {
    label: 'nav.entities',
    path: '/entidades',
    icon: Building2,
    permiso: 'organizations.view',
  },
  {
    label: 'nav.offices',
    path: '/oficinas',
    icon: Building,
    permiso: 'organizations.view',
  },
  {
    label: 'nav.cases',
    path: '/expedientes',
    icon: FolderKanban,
    permiso: 'cases.view',
  },
  {
    label: 'nav.pensioners',
    path: '/pensionados',
    icon: Users,
    permiso: 'pensioners.view',
  },
  {
    label: 'nav.legal_basis',
    path: '/bases-legales',
    icon: Scale,
    permiso: 'legalbases.view',
  },
  // Grupo de pagos: ledger de pagos + instrumentos de pago + nóminas bajo un
  // menú colapsable. El permiso del padre es el mínimo que hace útil al grupo
  // (payments.view); cada hijo exige el suyo (nóminas requiere payments.export)
  // y el Sidebar oculta hijos sin permiso.
  {
    label: 'nav.payments_group',
    path: '/pagos',
    icon: Wallet,
    permiso: 'payments.view',
    children: [
      { label: 'nav.payments', path: '/pagos', icon: Landmark, permiso: 'payments.view' },
      { label: 'nav.payment_instruments', path: '/instrumentos', icon: CreditCard, permiso: 'payments.view' },
      { label: 'nav.payrolls', path: '/nominas', icon: Banknote, permiso: 'payments.export' },
    ],
  },
  {
    label: 'nav.reports',
    path: '/reportes',
    icon: BarChart3,
    permiso: 'reports.view',
  },
  {
    label: 'nav.audit',
    path: '/auditoria',
    icon: ShieldCheck,
    permiso: 'audit.view',
  },
  {
    label: 'nav.catalogs',
    path: '/catalogos',
    icon: Library,
    permiso: 'catalogs.view',
    children: catalogChildren,
  },
  {
    label: 'nav.settings',
    path: '/configuracion',
    icon: Settings,
    permiso: 'settings.view',
    children: [
      { label: 'nav.settings_general', path: '/configuracion-general', icon: Settings, permiso: 'settings.view' },
      { label: 'nav.settings_disability', path: '/configuracion-invalidez', icon: Accessibility, permiso: 'settings.view' },
    ],
  },
  {
    label: 'nav.security',
    path: '/seguridad',
    icon: Lock,
    permiso: 'users.view',
    children: [
      { label: 'nav.users', path: '/usuarios', icon: UserCog, permiso: 'users.view' },
      { label: 'nav.roles', path: '/roles', icon: KeyRound, permiso: 'roles.view' },
      // Task 95/D-9516: triage de sesiones activas por cuenta
      { label: 'nav.sessions', path: '/sesiones', icon: MonitorSmartphone, permiso: 'users.manage' },
    ],
  },
];
