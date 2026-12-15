import { AccessKeyEntry, BusinessMode, ProfileData } from '../types';
import { INITIAL_PROFILES } from './initialData';

export const STORAGE_KEY = 'verti_abasto_prod_v1';
export const SESSION_KEY = 'verti_abasto_session_v1';

export const DEFAULT_ACCESS_KEYS: AccessKeyEntry[] = [
  {
    id: 'key-dueno',
    role: 'dueno',
    label: 'Dueño / Administrador',
    keyCode: 'DUENO-2026',
    pin: '2026',
    active: true,
  },
  {
    id: 'key-cajero',
    role: 'cajero',
    label: 'Cajero Mostrador',
    keyCode: 'CAJA-01',
    pin: '1111',
    active: true,
  },
  {
    id: 'key-diablero',
    role: 'diablero',
    label: 'Diablero / Surtidor',
    keyCode: 'DIABLO-01',
    pin: '2222',
    active: true,
  },
  {
    id: 'key-tienda',
    role: 'cliente',
    label: 'Tienda Pública Clientes',
    keyCode: 'TIENDA',
    pin: '0000',
    active: true,
  },
];

export interface PersistedAppData {
  version: number;
  onboardingDone: boolean;
  defaultMode: BusinessMode;
  accessKeys: AccessKeyEntry[];
  profiles: Record<BusinessMode, ProfileData>;
}

// Clean separated starter profiles (starts with $0 sales today, ready for real operation,
// while preserving the studio produce catalog, storage zones, routes and 1 starter sample order!)
export function createCleanProductionProfiles(): Record<BusinessMode, ProfileData> {
  const base = structuredClone(INITIAL_PROFILES);

  (['bodega', 'verduleria'] as BusinessMode[]).forEach((m) => {
    const p = base[m];
    p.businessName = m === 'bodega' ? 'Mi Bodega de Abastos' : 'Mi Verdulería Fresca';
    p.branchSubtitle = m === 'bodega' ? 'Central de Abastos · Andén Principal' : 'Sucursal Principal · Mostrador';
    p.folioCounter = m === 'bodega' ? 1001 : 101;
    p.grossSalesToday = 0;
    p.cogsToday = 0;
    p.shrinkToday = 0;
    p.rescuedCashToday = 0;
    p.cashExpected = 0;
    p.digitalSalesToday = 0;
    p.pettyCashTotal = 0;
    p.pettyCashLog = [];
    p.blindCloseMessage = null;
    p.globalInvoiceIssued = false;
    p.tarasRecoveredToday = 0;
    p.cart = [];
    p.heldCart = null;
    p.cartTaras = 0;
    p.activeOrderId = null;
    // Keep 1 incoming WhatsApp + 1 active Comanda so the user's friend can immediately try every role!
    p.orders = p.orders.slice(0, 2).map((o, idx) => ({
      ...o,
      status: idx === 0 ? 'inbox' : 'picking',
    }));
  });

  return base;
}

export function createSampleShowcaseProfiles(): Record<BusinessMode, ProfileData> {
  return structuredClone(INITIAL_PROFILES);
}

export function loadPersistedData(): PersistedAppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedAppData;
      if (parsed && parsed.profiles && parsed.profiles.bodega && parsed.profiles.verduleria) {
        return {
          version: parsed.version || 1,
          onboardingDone: !!parsed.onboardingDone,
          defaultMode: parsed.defaultMode || 'bodega',
          accessKeys: parsed.accessKeys?.length ? parsed.accessKeys : structuredClone(DEFAULT_ACCESS_KEYS),
          profiles: parsed.profiles,
        };
      }
    }
  } catch {
    // Fallback to clean production starter
  }

  return {
    version: 1,
    onboardingDone: false,
    defaultMode: 'bodega',
    accessKeys: structuredClone(DEFAULT_ACCESS_KEYS),
    profiles: createCleanProductionProfiles(),
  };
}

export function savePersistedData(data: PersistedAppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function matchAccessKey(input: string, keys: AccessKeyEntry[]): AccessKeyEntry | null {
  const norm = input.trim().toUpperCase().replace(/\s+/g, '');
  if (!norm) return null;
  return (
    keys.find(
      (k) =>
        k.active &&
        (k.keyCode.toUpperCase().replace(/\s+/g, '') === norm || k.pin.trim() === norm)
    ) || null
  );
}
