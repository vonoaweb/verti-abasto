import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Leaf,
  LogOut,
  MapPin,
  MessageSquare,
  PackagePlus,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Truck,
  UserPlus,
  Users,
  Warehouse,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AccessKeyEntry,
  BusinessMode,
  Client,
  DeliveryZone,
  FreshStatus,
  IncomingOrder,
  Lot,
  MainSection,
  OrderLine,
  Product,
  ProfileData,
  StorageZone,
  UserRole,
} from './types';
import { FRESH_META, TARA_DEPOSIT_MXN } from './data/initialData';
import {
  createCleanProductionProfiles,
  createSampleShowcaseProfiles,
  loadPersistedData,
  matchAccessKey,
  PersistedAppData,
  savePersistedData,
  SESSION_KEY,
  STORAGE_KEY,
} from './data/storage';
import { fmtMoney, fmtShort, getEffectivePrice, getLotRemaining } from './utils/format';
import { AccessGate } from './components/AccessGate';
import { DiableroView } from './components/DiableroView';
import { StandaloneStorefront } from './components/StandaloneStorefront';
import { KeysAndSettingsView } from './components/KeysAndSettingsView';
import { PosWorkspace } from './components/PosWorkspace';
import { CatalogPricesView } from './components/CatalogPricesView';
import { ClientsZonesView } from './components/ClientsZonesView';
import { OrdersAndStoreView } from './components/OrdersAndStoreView';
import { CargoFinanceView } from './components/CargoFinanceView';
import { ComandaTicketModal, QuickComandaModal } from './components/QuickComandaStudio';
import {
  ClientFormDrawer,
  FreshnessDrawer,
  PinAuthModal,
  ProductFormDrawer,
  QuickPriceDrawer,
  ReceiveCargoDrawer,
  ShrinkReasonModal,
  ZonesDrawer,
} from './components/SlideOverDrawers';

function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function App() {
  const [appData, setAppData] = useState<PersistedAppData>(() => loadPersistedData());
  const [mode, setMode] = useState<BusinessMode>(() => loadPersistedData().defaultMode);
  const [activeSession, setActiveSession] = useState<AccessKeyEntry | null>(() => {
    const initial = loadPersistedData();
    const params = new URLSearchParams(window.location.search);
    const vista = params.get('vista');
    const llave = params.get('llave');

    if (vista === 'tienda') {
      return (
        initial.accessKeys.find((k) => k.role === 'cliente') || {
          id: 'public-store',
          role: 'cliente',
          label: 'Tienda Pública',
          keyCode: 'TIENDA',
          pin: '0000',
          active: true,
        }
      );
    }
    if (llave) {
      const matched = matchAccessKey(llave, initial.accessKeys);
      if (matched) return matched;
    }
    try {
      const saved = window.sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AccessKeyEntry;
        const stillValid = initial.accessKeys.find((k) => k.id === parsed.id && k.active);
        if (stillValid) return stillValid;
      }
    } catch {
      // ignore
    }
    return null;
  });

  const [canSwitchViews, setCanSwitchViews] = useState<boolean>(() => {
    const initial = loadPersistedData();
    const params = new URLSearchParams(window.location.search);
    const vista = params.get('vista');
    const llave = params.get('llave');
    if (vista === 'tienda') return false;
    if (llave) {
      const matched = matchAccessKey(llave, initial.accessKeys);
      return matched?.role === 'dueno';
    }
    return true;
  });

  const [section, setSection] = useState<MainSection>('pos');
  const [offline, setOffline] = useState(false);
  const [scaleStable, setScaleStable] = useState(true);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [quickSetupName, setQuickSetupName] = useState('');

  // Slide-over drawers & modals
  const [productDrawerOpen, setProductDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [priceDrawerOpen, setPriceDrawerOpen] = useState(false);
  const [freshnessDrawerOpen, setFreshnessDrawerOpen] = useState(false);
  const [clientDrawerOpen, setClientDrawerOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [cargoDrawerOpen, setCargoDrawerOpen] = useState(false);
  const [zonesDrawerOpen, setZonesDrawerOpen] = useState(false);
  const [comandaDrawerOpen, setComandaDrawerOpen] = useState(false);
  const [activeComandaTicketId, setActiveComandaTicketId] = useState<string | null>(null);

  const [pinModal, setPinModal] = useState<{ open: boolean; reason: string; callback: (() => void) | null }>({
    open: false,
    reason: '',
    callback: null,
  });
  const [shrinkLotId, setShrinkLotId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  // Persist to localStorage on every state update
  useEffect(() => {
    savePersistedData(appData);
  }, [appData]);

  // Multi-tab live sync (order placed in Tienda tab appears instantly in Dueño / Diablero tab!)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setAppData(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Persist active role session in sessionStorage
  useEffect(() => {
    try {
      if (activeSession) {
        window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(activeSession));
      } else {
        window.sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [activeSession]);

  const profile = appData.profiles[mode];
  const isCashier = activeSession?.role === 'cajero';
  const effectivePrivacy = isCashier ? true : privacyMode;

  const notify = (text: string) => {
    const id = Date.now();
    setToast({ id, text });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3600);
  };

  const updateProfile = (updater: (p: ProfileData) => ProfileData) => {
    setAppData((prev) => ({
      ...prev,
      profiles: {
        ...prev.profiles,
        [mode]: updater(prev.profiles[mode]),
      },
    }));
  };

  const handleLogout = () => {
    setActiveSession(null);
    setSection('pos');
    // Clean URL query params so user lands cleanly on the Access Portal
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleUnlock = (entry: AccessKeyEntry, allowQuickSwitch: boolean) => {
    setActiveSession(entry);
    setCanSwitchViews(allowQuickSwitch || entry.role === 'dueno');
    setSection('pos');
    notify(`Bienvenido · Acceso activado: ${entry.label}`);
  };

  const handleSwitchRole = (targetRole: UserRole) => {
    const found = appData.accessKeys.find((k) => k.role === targetRole && k.active);
    if (found) {
      setActiveSession(found);
      setSection('pos');
      notify(`Cambiaste a vista: ${found.label}`);
    }
  };

  // Live counters
  const urgentFreshCount = useMemo(
    () => profile.products.filter((p) => p.status === 'maduro' || p.status === 'rescate').length,
    [profile.products]
  );
  const pendingOrdersCount = useMemo(
    () => profile.orders.filter((o) => o.status === 'inbox' || o.status === 'picking').length,
    [profile.orders]
  );
  const netProfitToday = profile.grossSalesToday - profile.cogsToday - profile.shrinkToday;

  // =========================================================================
  // POS HANDLERS
  // =========================================================================
  const handleSetGross = (val: number) => {
    updateProfile((p) => ({ ...p, grossWeight: Number(val.toFixed(3)) }));
  };

  const handleSelectTara = (kg: number, label: string, crates: number) => {
    updateProfile((p) => ({
      ...p,
      taraWeight: kg,
      taraLabel: label,
      taraCratesPerWeigh: crates,
    }));
  };

  const handleSelectClient = (clientId: string) => {
    updateProfile((p) => {
      const nextClient = p.clients.find((c) => c.id === clientId);
      const repricedCart = p.cart.map((line) => {
        const prod = p.products.find((pr) => pr.id === line.productId);
        return prod ? { ...line, unitPrice: getEffectivePrice(prod, nextClient) } : line;
      });
      return { ...p, selectedClientId: clientId, cart: repricedCart };
    });
  };

  const handleAddLine = ({
    product,
    qty,
    tarasAdded,
    note,
  }: {
    product: Product;
    qty: number;
    tarasAdded: number;
    note: string;
  }) => {
    if (qty <= 0) return;
    updateProfile((p) => {
      const client = p.clients.find((c) => c.id === p.selectedClientId);
      const unitPrice = getEffectivePrice(product, client);
      const existingIdx = p.cart.findIndex(
        (l) => l.productId === product.id && Math.abs(l.unitPrice - unitPrice) < 0.01 && l.note === note
      );
      const nextCart = [...p.cart];
      if (existingIdx >= 0) {
        const curr = nextCart[existingIdx];
        nextCart[existingIdx] = {
          ...curr,
          qty: Number((curr.qty + qty).toFixed(3)),
          tarasAdded: curr.tarasAdded + tarasAdded,
        };
      } else {
        nextCart.push({
          uid: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          name: product.name,
          image: product.image,
          unit: product.unit,
          qty: Number(qty.toFixed(3)),
          unitPrice,
          iva: product.iva,
          tarasAdded,
          storageZoneId: product.storageZoneId,
          note,
        });
      }
      return { ...p, cart: nextCart, cartTaras: p.cartTaras + tarasAdded };
    });
    notify(`Cargado al diablito: ${product.name} (${qty} ${product.unit})`);
  };

  const handleUpdateCartItem = (uid: string, patch: { qty?: number; unitPrice?: number }) => {
    updateProfile((p) => ({
      ...p,
      cart: p.cart.map((line) =>
        line.uid === uid
          ? {
              ...line,
              qty: patch.qty !== undefined ? Math.max(0.05, Number(patch.qty.toFixed(3))) : line.qty,
              unitPrice:
                !isCashier && patch.unitPrice !== undefined
                  ? Math.max(0.5, Number(patch.unitPrice.toFixed(2)))
                  : line.unitPrice,
            }
          : line
      ),
    }));
  };

  const handleRemoveItem = (uid: string) => {
    updateProfile((p) => {
      const target = p.cart.find((l) => l.uid === uid);
      return {
        ...p,
        cart: p.cart.filter((l) => l.uid !== uid),
        cartTaras: Math.max(0, p.cartTaras - (target?.tarasAdded || 0)),
      };
    });
  };

  const handleClearCart = () => updateProfile((p) => ({ ...p, cart: [], cartTaras: 0, activeOrderId: null }));
  const handleAdjustTaras = (delta: number) => updateProfile((p) => ({ ...p, cartTaras: Math.max(0, p.cartTaras + delta) }));

  const handleHoldTicket = () => {
    if (profile.cart.length === 0) return;
    updateProfile((p) => ({ ...p, heldCart: [...p.cart], cart: [], cartTaras: 0 }));
    notify('Ticket pausado. Puedes atender al siguiente cliente.');
  };

  const handleResumeTicket = () => {
    if (!profile.heldCart) return;
    updateProfile((p) => ({ ...p, cart: p.heldCart ? [...p.heldCart] : p.cart, heldCart: null }));
    notify('Ticket en espera recuperado al diablito.');
  };

  const handleSimulateVoiceOrBarcode = () => {
    const sampleProd = mode === 'verduleria' ? profile.products[0] : profile.products[1] || profile.products[0];
    if (!sampleProd) return;
    handleAddLine({
      product: sampleProd,
      qty: mode === 'verduleria' ? 0.5 : sampleProd.boxKg,
      tarasAdded: mode === 'verduleria' ? 0 : 1,
      note: mode === 'verduleria' ? 'Escaneo rápido' : 'Dictado voz / GS1',
    });
  };

  const handleRequestCreditPin = (callback: () => void, reason: string) => {
    setPinModal({ open: true, reason, callback });
  };

  const handleCompleteSale = (
    paymentType: 'contado' | 'credito' | 'mixto',
    retailMethod: string,
    taraMode: 'loan' | 'deposit',
    returnedTarasAtCheckout: number,
    forcePinApproved?: boolean
  ) => {
    const p = appData.profiles[mode];
    if (p.cart.length === 0) return null;

    const client = p.clients.find((c) => c.id === p.selectedClientId) || p.clients[0];
    const subtotal = p.cart.reduce((s, l) => s + l.qty * l.unitPrice, 0);
    const iva = p.cart.reduce((s, l) => s + l.qty * l.unitPrice * l.iva, 0);
    const deposit = mode === 'bodega' && taraMode === 'deposit' ? p.cartTaras * TARA_DEPOSIT_MXN : 0;
    const total = subtotal + iva + deposit;

    const needsPin =
      mode === 'bodega' &&
      (paymentType === 'credito' || paymentType === 'mixto') &&
      (client.overdueDays > 0 || client.balance + total > client.creditLimit);

    if (needsPin && !forcePinApproved) return null;

    const cogs = p.cart.reduce((s, l) => {
      const prod = p.products.find((pr) => pr.id === l.productId);
      return s + l.qty * (prod?.cost || l.unitPrice * 0.72);
    }, 0);

    const folio = p.folioCounter;
    const isCashPayment =
      mode === 'verduleria'
        ? retailMethod === 'Efectivo'
        : paymentType === 'contado' || paymentType === 'mixto';
    const cashAdded =
      mode === 'verduleria'
        ? retailMethod === 'Efectivo'
          ? total
          : 0
        : paymentType === 'contado'
        ? total
        : paymentType === 'mixto'
        ? total * 0.5
        : 0;
    const creditAdded =
      mode === 'verduleria'
        ? retailMethod === 'Fiado'
          ? total
          : 0
        : paymentType === 'credito'
        ? total
        : paymentType === 'mixto'
        ? total * 0.5
        : 0;
    const digitalAdded =
      mode === 'verduleria' && (retailMethod === 'Tarjeta' || retailMethod === 'SPEI / CoDi') ? total : 0;

    const paymentLabel =
      mode === 'verduleria'
        ? retailMethod
        : paymentType === 'contado'
        ? 'Contado / Efectivo'
        : paymentType === 'credito'
        ? `Crédito (${client.paymentTermsDays} días)`
        : 'Pago Mixto (50% Contado / 50% Crédito)';

    const snapshotItems = [...p.cart];
    const tarasLoaned = mode === 'bodega' && taraMode === 'loan' ? p.cartTaras : 0;
    const returnedTaras = Math.min(client.tarasOut, Math.max(0, returnedTarasAtCheckout));

    updateProfile((curr) => {
      const nextLots = curr.lots.map((lot) => {
        const matchingLines = curr.cart.filter((l) => {
          const pr = curr.products.find((x) => x.id === l.productId);
          return pr?.lotId === lot.id;
        });
        if (matchingLines.length === 0) return lot;
        const addedQty = matchingLines.reduce((s, l) => s + l.qty, 0);
        const addedRev = matchingLines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
        const existingBreakdown = lot.salesBreakdown ? [...lot.salesBreakdown] : [];
        if (lot.isConsignment) {
          existingBreakdown.push({
            label: `Venta #${folio} · ${client.name}`,
            kg: Number(addedQty.toFixed(1)),
            revenue: Number(addedRev.toFixed(2)),
            isLive: true,
          });
        }
        return {
          ...lot,
          soldQty: Number((lot.soldQty + addedQty).toFixed(2)),
          salesBreakdown: existingBreakdown.length ? existingBreakdown : lot.salesBreakdown,
        };
      });

      const nextClients = curr.clients.map((c) =>
        c.id === client.id
          ? {
              ...c,
              balance: Number((c.balance + creditAdded).toFixed(2)),
              tarasOut: Math.max(0, c.tarasOut + tarasLoaned - returnedTaras),
            }
          : c
      );

      const nextOrders = curr.activeOrderId
        ? curr.orders.map((o) => (o.id === curr.activeOrderId ? { ...o, status: 'approved' as const } : o))
        : curr.orders;

      return {
        ...curr,
        folioCounter: curr.folioCounter + 1,
        cart: [],
        cartTaras: 0,
        activeOrderId: null,
        grossSalesToday: Number((curr.grossSalesToday + total).toFixed(2)),
        cogsToday: Number((curr.cogsToday + cogs).toFixed(2)),
        cashExpected: Number((curr.cashExpected + (isCashPayment ? cashAdded : 0)).toFixed(2)),
        digitalSalesToday: Number((curr.digitalSalesToday + digitalAdded).toFixed(2)),
        tarasWarehouse: Math.max(0, curr.tarasWarehouse - tarasLoaned + returnedTaras),
        tarasRecoveredToday: curr.tarasRecoveredToday + returnedTaras,
        lots: nextLots,
        clients: nextClients,
        orders: nextOrders,
      };
    });

    notify(`Venta #${folio} cobrada por ${fmtMoney(total)} (${paymentLabel})`);

    return {
      folio,
      total,
      iva,
      deposit,
      items: snapshotItems,
      taras: p.cartTaras,
      returnedTaras,
      taraMode,
      paymentLabel,
      clientName: client.name,
    };
  };

  // =========================================================================
  // PRODUCT, PRICE, FRESHNESS, CLIENTS & ZONES CRUD
  // =========================================================================
  const handleSaveProduct = (data: Omit<Product, 'id' | 'lotId' | 'gtin' | 'trend'>, existingId?: string) => {
    updateProfile((p) => {
      if (existingId) {
        return {
          ...p,
          products: p.products.map((pr) => (pr.id === existingId ? { ...pr, ...data } : pr)),
          lots: p.lots.map((l) =>
            l.productId === existingId
              ? { ...l, productName: data.name, storageZoneId: data.storageZoneId, status: data.status }
              : l
          ),
        };
      }
      const newId = `prod-${Date.now().toString(36)}`;
      const newLotId = `L-${new Date().getDate()}${String(p.lots.length + 1).padStart(2, '0')}`;
      const newProduct: Product = {
        ...data,
        id: newId,
        lotId: newLotId,
        gtin: `07501000${String(100000 + p.products.length * 137).slice(0, 6)}`,
        trend: [data.price * 0.96, data.price * 0.98, data.price, data.price],
      };
      const newLot: Lot = {
        id: newLotId,
        productId: newId,
        productName: data.name,
        image: data.image,
        origin: mode === 'bodega' ? 'Alta directa · Proveedor Local' : 'Compra Directa Central',
        regime: 'Compra Firme',
        isConsignment: false,
        status: data.status,
        storageZoneId: data.storageZoneId,
        hoursLeft: data.status === 'prime' ? 96 : data.status === 'punto' ? 48 : 18,
        initialQty: mode === 'bodega' ? data.boxKg * 20 : data.unit === 'kg' ? 25 : 15,
        soldQty: 0,
        shrinkQty: 0,
        shrinkPhotos: 0,
        unitLabel: data.unit === 'kg' ? undefined : `${data.unit}s`,
        freightCost: mode === 'bodega' ? 600 : 80,
        handlingCost: mode === 'bodega' ? 200 : 0,
        coolingCost: 120,
        qc: { brix: 11.5, tempC: 8, humidity: 85, defectsPct: 1.5, gradeLabel: 'Calidad 1ª' },
      };
      return { ...p, products: [newProduct, ...p.products], lots: [newLot, ...p.lots] };
    });
    notify(existingId ? `Producto actualizado: ${data.name}` : `Nuevo producto agregado: ${data.name}`);
  };

  const handleSetPrice = (productId: string, newPrice: number) => {
    const cleanPrice = Math.max(1, Number(newPrice.toFixed(2)));
    updateProfile((p) => {
      const client = p.clients.find((c) => c.id === p.selectedClientId);
      const nextProducts = p.products.map((pr) =>
        pr.id === productId ? { ...pr, price: cleanPrice, trend: [...pr.trend.slice(-4), cleanPrice] } : pr
      );
      const updatedProd = nextProducts.find((pr) => pr.id === productId);
      return {
        ...p,
        products: nextProducts,
        cart: p.cart.map((line) =>
          line.productId === productId && updatedProd
            ? { ...line, unitPrice: getEffectivePrice(updatedProd, client) }
            : line
        ),
      };
    });
  };

  const handleBulkPriceAction = (action: 'discount_maduro' | 'match_sniim' | 'up_5_frutas') => {
    let count = 0;
    updateProfile((p) => ({
      ...p,
      products: p.products.map((pr) => {
        if (action === 'discount_maduro' && (pr.status === 'maduro' || pr.status === 'rescate')) {
          count++;
          const np = Math.max(pr.cost, Math.round(pr.price * 0.8));
          return { ...pr, price: np, trend: [...pr.trend.slice(-4), np] };
        }
        if (action === 'match_sniim' && pr.sniim > 0) {
          count++;
          const np = Math.round(pr.sniim);
          return { ...pr, price: np, trend: [...pr.trend.slice(-4), np] };
        }
        if (action === 'up_5_frutas' && pr.category === 'Frutas') {
          count++;
          const np = Math.round(pr.price * 1.05);
          return { ...pr, price: np, trend: [...pr.trend.slice(-4), np] };
        }
        return pr;
      }),
    }));
    notify(`Ajuste masivo aplicado a ${count} producto(s).`);
  };

  const handleUpdateFreshness = (productId: string, status: FreshStatus, applyDiscount?: boolean) => {
    const target = profile.products.find((pr) => pr.id === productId);
    updateProfile((p) => ({
      ...p,
      products: p.products.map((pr) =>
        pr.id === productId
          ? { ...pr, status, price: applyDiscount ? Math.max(pr.cost, Math.round(pr.price * 0.8)) : pr.price }
          : pr
      ),
      lots: p.lots.map((l) =>
        l.productId === productId
          ? { ...l, status, hoursLeft: status === 'prime' ? 96 : status === 'punto' ? 48 : status === 'maduro' ? 16 : 6 }
          : l
      ),
    }));
    if (target) notify(`Frescura de ${target.name} actualizada a "${FRESH_META[status].short}".`);
  };

  const handleSaveClient = (data: Omit<Client, 'id' | 'balance' | 'overdueDays' | 'tarasOut' | 'score'>, existingId?: string) => {
    updateProfile((p) => {
      if (existingId) {
        return { ...p, clients: p.clients.map((c) => (c.id === existingId ? { ...c, ...data } : c)) };
      }
      const newClient: Client = { ...data, id: `cli-${Date.now().toString(36)}`, balance: 0, overdueDays: 0, tarasOut: 0, score: 90 };
      return {
        ...p,
        clients: [...p.clients, newClient],
        selectedClientId: section === 'pos' ? newClient.id : p.selectedClientId,
      };
    });
    notify(existingId ? `Cliente actualizado: ${data.name}` : `Nuevo cliente registrado: ${data.name}`);
  };

  const handleRegisterPayment = (clientId: string, amount: number, method: string) => {
    const target = profile.clients.find((c) => c.id === clientId);
    if (!target || amount <= 0) return;
    const applied = Math.min(target.balance, amount);
    updateProfile((p) => ({
      ...p,
      cashExpected: method === 'Efectivo' ? p.cashExpected + applied : p.cashExpected,
      digitalSalesToday: method !== 'Efectivo' ? p.digitalSalesToday + applied : p.digitalSalesToday,
      clients: p.clients.map((c) =>
        c.id === clientId
          ? { ...c, balance: Number(Math.max(0, c.balance - applied).toFixed(2)), overdueDays: c.balance - applied <= 0 ? 0 : c.overdueDays }
          : c
      ),
    }));
    notify(`Abono de ${fmtMoney(applied)} (${method}) aplicado a ${target.name}.`);
  };

  const handleReturnTaras = (clientId: string, qty: number) => {
    const target = profile.clients.find((c) => c.id === clientId);
    if (!target || target.tarasOut <= 0) return;
    const actual = Math.min(target.tarasOut, qty);
    updateProfile((p) => ({
      ...p,
      tarasWarehouse: p.tarasWarehouse + actual,
      tarasRecoveredToday: p.tarasRecoveredToday + actual,
      clients: p.clients.map((c) => (c.id === clientId ? { ...c, tarasOut: c.tarasOut - actual } : c)),
    }));
    notify(`Recuperaste ${actual} taras vacías de ${target.name}.`);
  };

  const handleReconcileCarriers = () => {
    const recovered = Math.min(profile.tarasCarriers, 10);
    if (recovered <= 0) return notify('Todos los fleteros están conciliados en cero.');
    updateProfile((p) => ({
      ...p,
      tarasCarriers: p.tarasCarriers - recovered,
      tarasWarehouse: p.tarasWarehouse + recovered,
      tarasRecoveredToday: p.tarasRecoveredToday + recovered,
    }));
    notify(`Fleteros conciliados: +${recovered} taras regresaron al patio.`);
  };

  const handleAddStorageZone = (zone: Omit<StorageZone, 'id'>) => {
    updateProfile((p) => ({ ...p, storageZones: [...p.storageZones, { ...zone, id: `sz-${Date.now().toString(36)}` }] }));
    notify(`Nueva zona creada: ${zone.name}`);
  };

  const handleAddDeliveryZone = (zone: Omit<DeliveryZone, 'id'>) => {
    updateProfile((p) => ({ ...p, deliveryZones: [...p.deliveryZones, { ...zone, id: `dz-${Date.now().toString(36)}` }] }));
    notify(`Nueva ruta creada: ${zone.name}`);
  };

  // =========================================================================
  // COMANDAS, DIABLERO & STOREFRONT HANDLERS
  // =========================================================================
  const handleAcceptToComanda = (orderId: string) => {
    const target = profile.orders.find((o) => o.id === orderId);
    if (!target) return;
    updateProfile((p) => ({
      ...p,
      orders: p.orders.map((o) => (o.id === orderId ? { ...o, status: 'picking' } : o)),
    }));
    notify(`¡Listo! ${target.clientName} pasó a Comanda (${orderId}) para el Diablero.`);
  };

  const handleCreateComanda = (payload: {
    clientId: string;
    source: IncomingOrder['source'];
    rawNote: string;
    items: OrderLine[];
    sendToPos: boolean;
  }): IncomingOrder | null => {
    if (payload.items.length === 0) return null;
    const client = profile.clients.find((c) => c.id === payload.clientId) || profile.clients[0];
    const zone = profile.deliveryZones.find((z) => z.id === client.deliveryZoneId);
    const newOrder: IncomingOrder = {
      id: `COM-${String(profile.orders.length + 101)}`,
      clientId: client.id,
      clientName: client.name,
      deliveryZoneId: client.deliveryZoneId,
      time: nowHHMM(),
      source: payload.source,
      deliveryWindow: zone ? zone.name : mode === 'verduleria' ? 'Hoy · Próximo reparto' : 'Mañana 06:00 AM',
      rawNote: payload.rawNote,
      status: payload.sendToPos ? 'in_pos' : 'picking',
      items: payload.items,
    };

    if (payload.sendToPos) {
      const cartLines = payload.items
        .map((it, idx) => {
          const prod = profile.products.find((pr) => pr.id === it.productId);
          if (!prod) return null;
          const boxes = mode === 'bodega' && prod.unit === 'kg' ? Math.max(1, Math.round(it.actualQty / prod.boxKg)) : 0;
          return {
            uid: `com-${newOrder.id}-${idx}-${Date.now()}`,
            productId: prod.id,
            name: prod.name,
            image: prod.image,
            unit: prod.unit,
            qty: it.actualQty,
            unitPrice: it.lockedPrice || getEffectivePrice(prod, client),
            iva: prod.iva,
            tarasAdded: boxes,
            storageZoneId: prod.storageZoneId,
            note: `${newOrder.id} · ${it.ripeness || it.note}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      const totalTaras = cartLines.reduce((s, l) => s + l.tarasAdded, 0);
      updateProfile((p) => ({
        ...p,
        orders: [newOrder, ...p.orders],
        selectedClientId: client.id,
        cart: cartLines,
        cartTaras: totalTaras,
        activeOrderId: newOrder.id,
      }));
      setSection('pos');
      notify(`Comanda ${newOrder.id} subida directo al Diablito para ${client.name}.`);
    } else {
      updateProfile((p) => ({ ...p, orders: [newOrder, ...p.orders] }));
      notify(`Comanda ${newOrder.id} creada para ${client.name}.`);
    }
    return newOrder;
  };

  const handleNudgeActualWeight = (orderId: string, itemIdx: number, delta: number) => {
    updateProfile((p) => ({
      ...p,
      orders: p.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              items: o.items.map((it, i) =>
                i === itemIdx ? { ...it, actualQty: Math.max(0.1, Number((it.actualQty + delta).toFixed(2))) } : it
              ),
            }
          : o
      ),
    }));
  };

  const handleApproveOrder = (orderId: string, sendToPos: boolean, stayInCurrentView = false) => {
    const order = profile.orders.find((o) => o.id === orderId);
    if (!order) return;
    const client = profile.clients.find((c) => c.id === order.clientId);

    if (sendToPos) {
      const cartLines = order.items
        .map((it, idx) => {
          const prod = profile.products.find((pr) => pr.id === it.productId);
          if (!prod) return null;
          const boxes = mode === 'bodega' && prod.unit === 'kg' ? Math.max(1, Math.round(it.actualQty / prod.boxKg)) : 0;
          return {
            uid: `ord-${order.id}-${idx}-${Date.now()}`,
            productId: prod.id,
            name: prod.name,
            image: prod.image,
            unit: prod.unit,
            qty: it.actualQty,
            unitPrice: it.lockedPrice || getEffectivePrice(prod, client),
            iva: prod.iva,
            tarasAdded: boxes,
            storageZoneId: prod.storageZoneId,
            note: `${order.id} · ${it.ripeness || it.note}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const totalTaras = cartLines.reduce((s, l) => s + l.tarasAdded, 0);
      updateProfile((p) => ({
        ...p,
        selectedClientId: order.clientId,
        cart: cartLines,
        cartTaras: totalTaras,
        activeOrderId: order.id,
        orders: p.orders.map((o) => (o.id === order.id ? { ...o, status: 'in_pos' } : o)),
      }));
      if (!stayInCurrentView) setSection('pos');
      notify(`Comanda ${order.id} enviada a Caja (${order.clientName}) lista para cobrar.`);
    } else {
      updateProfile((p) => ({
        ...p,
        orders: p.orders.map((o) => (o.id === order.id ? { ...o, status: 'approved' } : o)),
      }));
      notify(`Comanda ${order.id} marcada como entregada.`);
    }
  };

  const handlePlaceCustomerOrder = (payload: {
    clientId: string;
    customClientName?: string;
    customPhone?: string;
    deliveryZoneId: string;
    deliveryWindow: string;
    deliveryFee: number;
    notes: string;
    items: OrderLine[];
  }): string => {
    const newId = `WEB-${String(profile.orders.length + 201)}`;
    let finalClientId = payload.clientId;
    let finalClientName = profile.clients.find((c) => c.id === payload.clientId)?.name || 'Cliente Tienda';

    updateProfile((p) => {
      let nextClients = p.clients;
      if (payload.customClientName) {
        const guestId = `cli-${Date.now().toString(36)}`;
        finalClientId = guestId;
        finalClientName = payload.customClientName;
        nextClients = [
          ...p.clients,
          {
            id: guestId,
            name: payload.customClientName,
            segment: 'Cliente Tienda Online',
            priceFactor: 1.0,
            creditLimit: 0,
            crateLimit: 0,
            paymentTermsDays: 0,
            balance: 0,
            overdueDays: 0,
            tarasOut: 0,
            score: 95,
            phone: payload.customPhone || 'Sin teléfono',
            deliveryZoneId: payload.deliveryZoneId,
            deliveryAddress: 'Pedido en línea',
          },
        ];
      }

      const newOrder: IncomingOrder = {
        id: newId,
        clientId: finalClientId,
        clientName: finalClientName,
        deliveryZoneId: payload.deliveryZoneId,
        time: nowHHMM(),
        source: 'Tienda Verti',
        deliveryWindow: payload.deliveryWindow,
        rawNote: payload.notes || 'Pedido enviado desde la Tienda Online.',
        status: 'inbox',
        deliveryFee: payload.deliveryFee,
        items: payload.items,
      };

      return { ...p, clients: nextClients, orders: [newOrder, ...p.orders] };
    });

    notify(`Pedido ${newId} recibido de ${finalClientName}.`);
    return newId;
  };

  // =========================================================================
  // CARGO, SHRINKAGE & CASH HANDLERS
  // =========================================================================
  const handleReceiveCargo = (payload: {
    productId: string;
    origin: string;
    isConsignment: boolean;
    commissionPct: number;
    boxes: number;
    kgPerBox: number;
    buyCostPerKg: number;
    freightCost: number;
    handlingCost: number;
    storageZoneId: string;
    status: FreshStatus;
    growerTaras: number;
  }) => {
    const prod = profile.products.find((pr) => pr.id === payload.productId);
    if (!prod) return;
    const totalQty = Math.max(1, payload.boxes * payload.kgPerBox);
    const landedCost = Number((payload.buyCostPerKg + (payload.freightCost + payload.handlingCost) / totalQty).toFixed(2));
    const newLotId = `CARGA-${String(profile.lots.length + 10)}`;
    const newLot: Lot = {
      id: newLotId,
      productId: prod.id,
      productName: prod.name,
      image: prod.image,
      origin: payload.origin,
      regime: payload.isConsignment ? `Consignación (${payload.commissionPct}% comisión)` : 'Compra Firme',
      isConsignment: payload.isConsignment,
      status: payload.status,
      storageZoneId: payload.storageZoneId,
      hoursLeft: payload.status === 'prime' ? 120 : payload.status === 'punto' ? 60 : 20,
      initialQty: totalQty,
      soldQty: 0,
      shrinkQty: 0,
      shrinkPhotos: 0,
      freightCost: payload.freightCost,
      handlingCost: payload.handlingCost,
      coolingCost: mode === 'bodega' ? 450 : 0,
      commissionPct: payload.isConsignment ? payload.commissionPct : undefined,
      qc: { brix: 12.2, tempC: 7.5, humidity: 86, defectsPct: 1.2, gradeLabel: 'Calidad 1ª · Nuevo ingreso' },
      salesBreakdown: payload.isConsignment ? [] : undefined,
    };

    updateProfile((p) => ({
      ...p,
      lots: [newLot, ...p.lots],
      tarasGrowers: p.tarasGrowers + payload.growerTaras,
      tarasWarehouse: p.tarasWarehouse + payload.growerTaras,
      products: p.products.map((pr) =>
        pr.id === prod.id
          ? { ...pr, lotId: newLotId, cost: landedCost, storageZoneId: payload.storageZoneId, status: payload.status }
          : pr
      ),
    }));
    notify(`Cargamento ${newLotId} ingresado: +${totalQty.toLocaleString('es-MX')} kg de ${prod.name}.`);
  };

  const handleConfirmShrink = (lotId: string, qty: number, reason: string) => {
    const lot = profile.lots.find((l) => l.id === lotId);
    if (!lot) return;
    const prod = profile.products.find((pr) => pr.id === lot.productId);
    const shrinkCost = Number((qty * (prod?.cost || 20)).toFixed(2));
    updateProfile((p) => ({
      ...p,
      shrinkToday: Number((p.shrinkToday + shrinkCost).toFixed(2)),
      lots: p.lots.map((l) =>
        l.id === lotId
          ? {
              ...l,
              shrinkQty: Number((l.shrinkQty + qty).toFixed(2)),
              shrinkPhotos: l.shrinkPhotos + 1,
              shrinkLog: [...(l.shrinkLog || []), { qty, reason, time: nowHHMM() }],
            }
          : l
      ),
    }));
    setShrinkLotId(null);
    notify(`Merma registrada en ${lot.id}: ${qty} ${lot.unitLabel || 'kg'} (${reason}).`);
  };

  const handleConfirmFlashSale = (lotId: string, flashPrice: number) => {
    const lot = profile.lots.find((l) => l.id === lotId);
    if (!lot) return;
    const rem = getLotRemaining(lot);
    const revenue = Number((rem * flashPrice).toFixed(2));
    updateProfile((p) => ({
      ...p,
      grossSalesToday: Number((p.grossSalesToday + revenue).toFixed(2)),
      rescuedCashToday: Number((p.rescuedCashToday + revenue).toFixed(2)),
      cashExpected: Number((p.cashExpected + revenue).toFixed(2)),
      lots: p.lots.map((l) => (l.id === lotId ? { ...l, soldQty: Number((l.soldQty + rem).toFixed(2)), status: 'closed' } : l)),
    }));
    notify(`Remate Flash cerrado en ${lot.id}: +${fmtShort(revenue)}.`);
  };

  const handleTransformToRescue = (lotId: string) => {
    const lot = profile.lots.find((l) => l.id === lotId);
    if (!lot) return;
    const takeQty = Math.min(getLotRemaining(lot), 4);
    if (takeQty <= 0) return;
    updateProfile((p) => ({
      ...p,
      rescuedCashToday: p.rescuedCashToday + 140,
      lots: p.lots.map((l) =>
        l.id === lotId ? { ...l, soldQty: Number((l.soldQty + takeQty).toFixed(2)), rescuedBags: (l.rescuedBags || 0) + 4 } : l
      ),
    }));
    notify(`Armaste 4 Bolsas de Rescate con ${lot.productName}.`);
  };

  const handleAddPettyCash = (label: string, amount: number) => {
    if (!label.trim() || amount <= 0) return;
    updateProfile((p) => ({
      ...p,
      pettyCashTotal: Number((p.pettyCashTotal + amount).toFixed(2)),
      cashExpected: Number(Math.max(0, p.cashExpected - amount).toFixed(2)),
      pettyCashLog: [{ id: `pc-${Date.now()}`, label: label.trim(), amount, time: nowHHMM() }, ...p.pettyCashLog],
    }));
    notify(`Gasto de caja chica registrado: ${label} (-${fmtShort(amount)}).`);
  };

  const handleRunBlindClose = (counted: number) => {
    const expected = profile.cashExpected;
    const diff = Number((counted - expected).toFixed(2));
    const text =
      Math.abs(diff) < 1
        ? 'Caja cuadrada al centavo. Turno validado.'
        : diff > 0
        ? `Sobrante de ${fmtMoney(diff)} en gaveta.`
        : `Faltante de ${fmtMoney(Math.abs(diff))} detectado contra lo esperado.`;
    updateProfile((p) => ({ ...p, blindCloseMessage: { diff, text, expected, counted } }));
    notify(`Corte ciego registrado: ${text}`);
  };

  const handleNudgeBuyBox = (idx: number, delta: number) => {
    updateProfile((p) => ({
      ...p,
      buyList: p.buyList.map((b, i) => (i === idx ? { ...b, suggestedBoxes: Math.max(0, b.suggestedBoxes + delta) } : b)),
    }));
  };

  const handleScanCentralNote = () => {
    updateProfile((p) => ({
      ...p,
      buyList: p.buyList.map((b, i) => (i === 0 ? { ...b, suggestedBoxes: b.suggestedBoxes + 2 } : b)),
    }));
    notify('Nota de Central escaneada y aplicada a la lista de compras.');
  };

  const handleIssueGlobalInvoice = () => {
    updateProfile((p) => ({ ...p, globalInvoiceIssued: true }));
    notify('Factura Global CFDI 4.0 timbrada.');
  };

  // =========================================================================
  // OWNER SETTINGS, ACCESS KEYS & BACKUP HANDLERS
  // =========================================================================
  const handleUpdateBusinessInfo = (name: string, subtitle: string) => {
    if (!name.trim()) return;
    updateProfile((p) => ({
      ...p,
      businessName: name.trim(),
      branchSubtitle: subtitle.trim() || p.branchSubtitle,
    }));
    setAppData((prev) => ({ ...prev, onboardingDone: true }));
    notify(`Negocio actualizado a "${name.trim()}".`);
  };

  const handleChangeMode = (nextMode: BusinessMode) => {
    setMode(nextMode);
    setAppData((prev) => ({ ...prev, defaultMode: nextMode }));
  };

  const handleUpdateKey = (id: string, patch: Partial<AccessKeyEntry>) => {
    setAppData((prev) => ({
      ...prev,
      accessKeys: prev.accessKeys.map((k) => (k.id === id ? { ...k, ...patch } : k)),
    }));
  };

  const handleAddKey = (entry: Omit<AccessKeyEntry, 'id'>) => {
    const newEntry: AccessKeyEntry = { ...entry, id: `key-${Date.now().toString(36)}` };
    setAppData((prev) => ({ ...prev, accessKeys: [...prev.accessKeys, newEntry] }));
    notify(`Nueva llave creada: ${newEntry.label} (${newEntry.keyCode} / PIN ${newEntry.pin})`);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-verti-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Respaldo JSON descargado correctamente.');
  };

  const handleImportBackup = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as PersistedAppData;
      if (!parsed.profiles?.bodega || !parsed.profiles?.verduleria) throw new Error('Formato inválido');
      setAppData(parsed);
      setMode(parsed.defaultMode || 'bodega');
      notify('Respaldo restaurado correctamente.');
    } catch {
      notify('Archivo de respaldo no válido. Verifica que sea un .json exportado desde Verti.');
    }
  };

  const handleResetCleanZero = () => {
    const currentName = profile.businessName;
    const currentSub = profile.branchSubtitle;
    const clean = createCleanProductionProfiles();
    clean[mode].businessName = currentName;
    clean[mode].branchSubtitle = currentSub;
    setAppData((prev) => ({ ...prev, profiles: clean }));
    notify('Turno reiniciado en $0 listo para operar desde cero.');
  };

  const handleLoadShowcaseData = () => {
    const sample = createSampleShowcaseProfiles();
    sample[mode].businessName = profile.businessName;
    setAppData((prev) => ({ ...prev, profiles: sample }));
    notify('Números de ejemplo cargados (ventas, lotes y consignaciones) para presentación.');
  };

  // =========================================================================
  // ROLE ROUTING: ACCESS GATE | STANDALONE STOREFRONT | DIABLERO | OWNER/CAJERO
  // =========================================================================
  if (!activeSession) {
    return (
      <AccessGate
        businessName={profile.businessName}
        mode={mode}
        accessKeys={appData.accessKeys}
        onUnlock={handleUnlock}
      />
    );
  }

  if (activeSession.role === 'cliente') {
    return (
      <StandaloneStorefront
        mode={mode}
        profile={profile}
        canSwitchViews={canSwitchViews}
        onSwitchRole={handleSwitchRole}
        onPlaceCustomerOrder={handlePlaceCustomerOrder}
        onGoToStaffLogin={handleLogout}
      />
    );
  }

  if (activeSession.role === 'diablero') {
    return (
      <>
        <DiableroView
          mode={mode}
          profile={profile}
          staffLabel={activeSession.label}
          canSwitchViews={canSwitchViews}
          onSwitchRole={handleSwitchRole}
          onNudgeActualWeight={handleNudgeActualWeight}
          onMarkReadyForCashier={(orderId) => handleApproveOrder(orderId, true, true)}
          onOpenTicket={(ord) => setActiveComandaTicketId(ord.id)}
          onLogout={handleLogout}
        />
        <ComandaTicketModal
          order={activeComandaTicketId ? profile.orders.find((o) => o.id === activeComandaTicketId) || null : null}
          profile={profile}
          onClose={() => setActiveComandaTicketId(null)}
          onSendToPos={(orderId) => handleApproveOrder(orderId, true, true)}
          onNotify={notify}
        />
        {toast && (
          <div role="status" className="fixed bottom-5 left-5 z-50 bg-[#181614] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 max-w-md">
            <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
            <span className="text-xs font-semibold">{toast.text}</span>
          </div>
        )}
      </>
    );
  }

  // OWNER ('dueno') & CASHIER ('cajero') WORKSPACE
  const activeShrinkLot = shrinkLotId ? profile.lots.find((l) => l.id === shrinkLotId) || null : null;

  const allNavItems: { id: MainSection; label: string; sub: string; icon: React.ReactNode; badge?: number; ownerOnly?: boolean }[] = [
    {
      id: 'pos',
      label: 'Vender',
      sub: mode === 'bodega' ? 'Caja y Diablito' : 'Mostrador Ágil',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: profile.cart.length > 0 ? profile.cart.length : undefined,
    },
    {
      id: 'orders',
      label: 'Comandas y Mensajes',
      sub: 'WhatsApp, surtido y tienda',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
    },
    {
      id: 'catalog',
      label: 'Catálogo y Precios',
      sub: 'Precios, productos y frescura',
      icon: <Tag className="w-4 h-4" />,
      badge: urgentFreshCount > 0 ? urgentFreshCount : undefined,
      ownerOnly: true,
    },
    {
      id: 'clients',
      label: 'Clientes y Zonas',
      sub: 'Altas, rutas, crédito y taras',
      icon: <Users className="w-4 h-4" />,
      ownerOnly: true,
    },
    {
      id: 'cargo',
      label: isCashier ? 'Corte de Caja' : 'Cargamentos y Caja',
      sub: isCashier ? 'Corte ciego y gastos' : 'Camiones, mermas y corte',
      icon: <Truck className="w-4 h-4" />,
    },
    {
      id: 'keys',
      label: 'Llaves y Negocio',
      sub: 'Accesos, nombre y respaldo',
      icon: <KeyRound className="w-4 h-4" />,
      ownerOnly: true,
    },
  ];

  const navItems = isCashier ? allNavItems.filter((it) => !it.ownerOnly) : allNavItems;

  const sectionMeta: Record<MainSection, { title: string }> = {
    pos: { title: mode === 'bodega' ? 'Mostrador de Bodega y Diablito' : 'Caja Rápida de Verdulería' },
    catalog: { title: 'Catálogo, Precios y Frescura' },
    clients: { title: 'Clientes, Rutas y Zonas' },
    orders: { title: 'Comandas y Mensajes WhatsApp' },
    cargo: { title: isCashier ? 'Corte de Caja Ciego' : 'Cargamentos, Consignaciones y Caja' },
    keys: { title: 'Llaves de Acceso y Configuración' },
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181614] flex">
      {/* LEFT SIDEBAR */}
      <aside className="hidden lg:flex w-[256px] shrink-0 flex-col bg-[#FAF8F4] border-r border-[#E5E0D8] sticky top-0 h-screen">
        <div className="px-5 pt-5 pb-4 border-b border-[#E5E0D8]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1C5E3A] text-white flex items-center justify-center shadow-sm shrink-0">
              <Leaf className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-extrabold tracking-tight text-[#181614] leading-tight truncate">
                {profile.businessName}
              </div>
              <div className="text-[11px] font-bold text-[#1C5E3A] truncate mt-0.5">
                🔑 {activeSession.label}
              </div>
            </div>
          </div>

          {/* Mode Switcher (Owner only) */}
          {!isCashier && (
            <div className="mt-3.5 grid grid-cols-2 p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D8] gap-1">
              <button
                onClick={() => handleChangeMode('verduleria')}
                className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  mode === 'verduleria' ? 'bg-white text-[#181614] shadow-sm' : 'text-[#5C5750] hover:text-[#181614]'
                }`}
              >
                <Store className="w-3.5 h-3.5" /> Verdulería
              </button>
              <button
                onClick={() => handleChangeMode('bodega')}
                className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  mode === 'bodega' ? 'bg-white text-[#181614] shadow-sm' : 'text-[#5C5750] hover:text-[#181614]'
                }`}
              >
                <Warehouse className="w-3.5 h-3.5" /> Bodega
              </button>
            </div>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl transition flex items-center justify-between gap-2 cursor-pointer ${
                  active ? 'bg-[#1C5E3A] text-white shadow-sm' : 'text-[#2D2A26] hover:bg-[#EFECE5]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={active ? 'text-white' : 'text-[#5C5750]'}>{item.icon}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold leading-tight truncate">{item.label}</div>
                    <div className={`text-[11px] truncate mt-0.5 ${active ? 'text-[#D6EFE0]' : 'text-[#5C5750]'}`}>
                      {item.sub}
                    </div>
                  </div>
                </div>
                {item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-precision font-bold shrink-0 ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.id === 'catalog'
                        ? 'bg-[#B03A1A] text-white'
                        : 'bg-[#1C5E3A] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Pulse (Owner sees Profit; Cashier ONLY sees Shift Sales + Logout) */}
        <div className="p-3.5 border-t border-[#E5E0D8] space-y-2 bg-[#F4F1EA]">
          {!isCashier && (
            <div className="rounded-xl bg-white border border-[#E5E0D8] p-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#5C5750]">
                <span>Utilidad neta hoy</span>
                <button
                  onClick={() => setPrivacyMode((v) => !v)}
                  aria-label={privacyMode ? 'Mostrar utilidad' : 'Ocultar utilidad'}
                  className="text-[#5C5750] hover:text-[#181614] cursor-pointer"
                >
                  {privacyMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="font-display text-xl font-extrabold text-[#1C5E3A] tabular mt-0.5">
                {effectivePrivacy ? '••••••' : fmtShort(netProfitToday)}
              </div>
              <div className="text-[11px] text-[#5C5750] mt-1 flex items-center justify-between">
                <span>Ventas: <strong className="font-precision text-[#181614]">{fmtShort(profile.grossSalesToday)}</strong></span>
                <span className="font-precision">#{profile.folioCounter}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                setOffline((o) => !o);
                notify(!offline ? 'Modo Sin Internet activo: todo se guarda local.' : 'En línea y guardado localmente.');
              }}
              className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                offline ? 'bg-[#FDF5E6] border-[#E8C58E] text-[#8A4B08]' : 'bg-white border-[#E5E0D8] text-[#1C5E3A]'
              }`}
            >
              {offline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              {offline ? 'Offline' : 'Guardado'}
            </button>
            <button
              onClick={handleLogout}
              className="py-2 px-2 rounded-xl bg-white hover:bg-[#FEF2F2] border border-[#E5E0D8] text-[#181614] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Cambiar llave
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 1-TAP ROLE EXPLORER BAR (Visible for Owner / Solo Explorer — hidden for locked employee links!) */}
        {canSwitchViews && (
          <div className="bg-[#181614] text-white px-3 sm:px-6 py-2 flex items-center justify-between gap-2 overflow-x-auto text-xs">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-semibold text-[#D8D2C8] whitespace-nowrap mr-1">
                Cambiar vista en 1 toque:
              </span>
              {([
                { r: 'dueno', l: 'Dueño (Todo)' },
                { r: 'cajero', l: 'Cajero' },
                { r: 'diablero', l: 'Diablero' },
                { r: 'cliente', l: 'Tienda Clientes' },
              ] as { r: UserRole; l: string }[]).map((item) => (
                <button
                  key={item.r}
                  type="button"
                  onClick={() => handleSwitchRole(item.r)}
                  className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap cursor-pointer transition ${
                    activeSession.role === item.r
                      ? 'bg-[#1C5E3A] text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {item.l}
                </button>
              ))}
            </div>
            <span className="hidden md:inline text-[11px] text-[#A3E635] font-precision whitespace-nowrap shrink-0">
              Llave activa: {activeSession.keyCode}
            </span>
          </div>
        )}

        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E0D8] px-3 sm:px-6 py-2.5 space-y-2 lg:space-y-0">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            <div className="min-w-0 flex items-center justify-between gap-2">
              <div className="min-w-0 flex items-center gap-2">
                <div className="lg:hidden w-7 h-7 rounded-lg bg-[#1C5E3A] text-white flex items-center justify-center shrink-0">
                  <Leaf className="w-4 h-4" />
                </div>
                <h1 className="font-display text-sm sm:text-lg font-extrabold text-[#181614] leading-tight truncate">
                  {sectionMeta[section].title}
                </h1>
              </div>

              <div className="lg:hidden flex items-center gap-1.5 shrink-0">
                <button
                  onClick={handleLogout}
                  className="px-2.5 py-1 rounded-lg bg-[#EFECE5] text-[#181614] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" /> Salir
                </button>
              </div>
            </div>

            {/* Role-Aware Top Action Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0 lg:overflow-visible lg:flex-wrap">
              <button
                onClick={() => setComandaDrawerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>+ Comanda WA</span>
              </button>

              {!isCashier && (
                <>
                  <button
                    onClick={() => setCargoDrawerOpen(true)}
                    className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                  >
                    <PackagePlus className="w-3.5 h-3.5 text-[#1C5E3A]" />
                    <span>+ Cargamento</span>
                  </button>

                  <button
                    onClick={() => setPriceDrawerOpen(true)}
                    className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                  >
                    <Tag className="w-3.5 h-3.5 text-[#1C5E3A]" />
                    <span>Precios</span>
                  </button>

                  <button
                    onClick={() => setFreshnessDrawerOpen(true)}
                    className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#B03A1A]" />
                    <span>Frescura</span>
                    {urgentFreshCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#B03A1A] text-white text-[10px] font-precision font-bold leading-none">
                        {urgentFreshCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      setEditingProduct(null);
                      setProductDrawerOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#1C5E3A]" />
                    <span>Producto</span>
                  </button>
                </>
              )}

              <button
                onClick={() => {
                  setEditingClient(null);
                  setClientDrawerOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#1C5E3A]" />
                <span>Cliente</span>
              </button>

              {!isCashier && (
                <>
                  <button
                    onClick={() => setZonesDrawerOpen(true)}
                    className="px-2.5 py-1.5 rounded-xl keycap text-xs font-bold flex items-center gap-1.5 cursor-pointer text-[#181614] whitespace-nowrap"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#1C5E3A]" />
                    <span>Zonas</span>
                  </button>

                  <button
                    onClick={() => setPrivacyMode((v) => !v)}
                    aria-label={privacyMode ? 'Mostrar utilidad' : 'Ocultar utilidad'}
                    className={`p-1.5 rounded-xl border transition cursor-pointer shrink-0 ${
                      privacyMode ? 'bg-[#181614] text-white border-[#181614]' : 'keycap text-[#5C5750]'
                    }`}
                  >
                    {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Mobile Section Strip (< lg) */}
          <div className="lg:hidden pt-1.5 border-t border-[#EFECE5] flex items-center gap-1 overflow-x-auto">
            {navItems.map((it) => (
              <button
                key={it.id}
                onClick={() => setSection(it.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 ${
                  section === it.id ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'
                }`}
              >
                {it.label}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1620px] w-full mx-auto space-y-5">
          {/* 1-TIME QUICK WELCOME BANNER FOR OWNER (Personalize Business Name in 5 seconds!) */}
          {!isCashier && !appData.onboardingDone && (
            <div className="rounded-2xl bg-[#181614] text-white p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-md">
              <div className="space-y-1">
                <div className="font-precision text-[11px] uppercase tracking-wider text-[#A3E635]">
                  BIENVENIDO A TU SOFTWARE PROPIO
                </div>
                <div className="font-display text-base sm:text-lg font-extrabold">
                  Ponle el nombre de tu bodega o verdulería y empieza a vender
                </div>
                <p className="text-xs text-[#D8D2C8]">
                  Todo lo que guardes queda solo en tu negocio. En <strong>Llaves y Negocio</strong> puedes copiar los accesos para tu Cajero, Diablero y Tienda Online.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  type="text"
                  value={quickSetupName}
                  onChange={(e) => setQuickSetupName(e.target.value)}
                  placeholder="Ej. Bodega Hermanos López"
                  className="rounded-xl bg-white text-[#181614] px-3 py-2 text-xs font-bold w-52"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (quickSetupName.trim()) {
                      handleUpdateBusinessInfo(quickSetupName.trim(), profile.branchSubtitle);
                    } else {
                      setAppData((prev) => ({ ...prev, onboardingDone: true }));
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1C5E3A] hover:bg-[#164D2F] text-white text-xs font-bold cursor-pointer"
                >
                  Guardar nombre
                </button>
                <button
                  type="button"
                  onClick={handleLoadShowcaseData}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Cargar datos ejemplo
                </button>
                <button
                  type="button"
                  onClick={() => setAppData((prev) => ({ ...prev, onboardingDone: true }))}
                  aria-label="Cerrar bienvenida"
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {section === 'pos' && (
            <PosWorkspace
              mode={mode}
              profile={profile}
              offline={offline}
              scaleStable={scaleStable}
              onToggleStable={() => setScaleStable((s) => !s)}
              onSetGross={handleSetGross}
              onSelectTara={handleSelectTara}
              onSelectClient={handleSelectClient}
              onOpenNewClient={() => {
                setEditingClient(null);
                setClientDrawerOpen(true);
              }}
              onEditProduct={(prod) => {
                if (isCashier) {
                  notify('Solo la llave de Dueño puede editar precios o catálogo.');
                  return;
                }
                setEditingProduct(prod);
                setProductDrawerOpen(true);
              }}
              onCycleFreshness={(productId, nextStatus) => {
                if (isCashier) return;
                handleUpdateFreshness(productId, nextStatus, false);
              }}
              onAddLine={handleAddLine}
              onUpdateCartItem={handleUpdateCartItem}
              onRemoveItem={handleRemoveItem}
              onClearCart={handleClearCart}
              onAdjustTaras={handleAdjustTaras}
              onHoldTicket={handleHoldTicket}
              onResumeTicket={handleResumeTicket}
              onSimulateVoiceOrBarcode={handleSimulateVoiceOrBarcode}
              onRequestCreditPin={handleRequestCreditPin}
              onCompleteSale={handleCompleteSale}
            />
          )}

          {section === 'catalog' && !isCashier && (
            <CatalogPricesView
              mode={mode}
              profile={profile}
              onOpenNewProduct={() => {
                setEditingProduct(null);
                setProductDrawerOpen(true);
              }}
              onEditProduct={(prod) => {
                setEditingProduct(prod);
                setProductDrawerOpen(true);
              }}
              onSetPrice={handleSetPrice}
              onBulkPriceAction={handleBulkPriceAction}
              onUpdateFreshness={handleUpdateFreshness}
              onBroadcastPrices={() => notify(`Lista de ${profile.products.length} precios copiada para enviar por WhatsApp.`)}
            />
          )}

          {section === 'clients' && !isCashier && (
            <ClientsZonesView
              mode={mode}
              profile={profile}
              onOpenNewClient={() => {
                setEditingClient(null);
                setClientDrawerOpen(true);
              }}
              onEditClient={(cli) => {
                setEditingClient(cli);
                setClientDrawerOpen(true);
              }}
              onOpenZonesDrawer={() => setZonesDrawerOpen(true)}
              onRegisterPayment={handleRegisterPayment}
              onReturnTaras={handleReturnTaras}
              onReconcileCarriers={handleReconcileCarriers}
              onSendCollection={(clientId) => {
                const c = profile.clients.find((x) => x.id === clientId);
                if (c) notify(`Estado de cuenta listo para enviar por WhatsApp a ${c.name}.`);
              }}
            />
          )}

          {section === 'orders' && (
            <OrdersAndStoreView
              mode={mode}
              profile={profile}
              onAcceptToComanda={handleAcceptToComanda}
              onCreateComanda={handleCreateComanda}
              onOpenComandaTicket={(ord) => setActiveComandaTicketId(ord.id)}
              onNudgeActualWeight={handleNudgeActualWeight}
              onApproveOrder={(id, sendToPos) => handleApproveOrder(id, sendToPos, false)}
              onPlaceCustomerOrder={(payload) => {
                handlePlaceCustomerOrder(payload);
              }}
              onGoToPos={() => setSection('pos')}
              onNotify={notify}
            />
          )}

          {section === 'cargo' && (
            <CargoFinanceView
              mode={mode}
              profile={profile}
              privacyMode={effectivePrivacy}
              cashierOnly={isCashier}
              onOpenReceiveCargo={() => setCargoDrawerOpen(true)}
              onOpenShrinkModal={(lot) => setShrinkLotId(lot.id)}
              onConfirmFlashSale={handleConfirmFlashSale}
              onTransformToRescue={handleTransformToRescue}
              onAddPettyCash={handleAddPettyCash}
              onRunBlindClose={handleRunBlindClose}
              onNudgeBuyBox={handleNudgeBuyBox}
              onScanCentralNote={handleScanCentralNote}
              onIssueGlobalInvoice={handleIssueGlobalInvoice}
              onNotify={notify}
            />
          )}

          {section === 'keys' && !isCashier && (
            <KeysAndSettingsView
              mode={mode}
              profile={profile}
              accessKeys={appData.accessKeys}
              onChangeMode={handleChangeMode}
              onUpdateBusinessInfo={handleUpdateBusinessInfo}
              onUpdateKey={handleUpdateKey}
              onAddKey={handleAddKey}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetCleanZero={handleResetCleanZero}
              onLoadShowcaseData={handleLoadShowcaseData}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* DRAWERS & MODALS */}
      {!isCashier && (
        <>
          <ProductFormDrawer
            open={productDrawerOpen}
            editingProduct={editingProduct}
            profile={profile}
            onClose={() => setProductDrawerOpen(false)}
            onSave={handleSaveProduct}
          />
          <QuickPriceDrawer
            open={priceDrawerOpen}
            profile={profile}
            onClose={() => setPriceDrawerOpen(false)}
            onSetPrice={handleSetPrice}
            onBulkAction={handleBulkPriceAction}
            onBroadcast={() => notify('Lista de precios del día lista para enviar por WhatsApp.')}
          />
          <FreshnessDrawer
            open={freshnessDrawerOpen}
            profile={profile}
            onClose={() => setFreshnessDrawerOpen(false)}
            onUpdateFreshness={handleUpdateFreshness}
          />
          <ReceiveCargoDrawer
            open={cargoDrawerOpen}
            profile={profile}
            mode={mode}
            onClose={() => setCargoDrawerOpen(false)}
            onReceive={handleReceiveCargo}
          />
          <ZonesDrawer
            open={zonesDrawerOpen}
            profile={profile}
            onClose={() => setZonesDrawerOpen(false)}
            onAddStorageZone={handleAddStorageZone}
            onAddDeliveryZone={handleAddDeliveryZone}
          />
        </>
      )}

      <ClientFormDrawer
        open={clientDrawerOpen}
        editingClient={editingClient}
        profile={profile}
        mode={mode}
        onClose={() => setClientDrawerOpen(false)}
        onSave={handleSaveClient}
      />

      <QuickComandaModal
        open={comandaDrawerOpen}
        mode={mode}
        profile={profile}
        onClose={() => setComandaDrawerOpen(false)}
        onAcceptInboxToComanda={(id) => {
          handleAcceptToComanda(id);
          setSection('orders');
          setActiveComandaTicketId(id);
        }}
        onCreateComanda={handleCreateComanda}
        onOpenTicket={(ord) => setActiveComandaTicketId(ord.id)}
        onNotify={notify}
      />

      <ComandaTicketModal
        order={activeComandaTicketId ? profile.orders.find((o) => o.id === activeComandaTicketId) || null : null}
        profile={profile}
        onClose={() => setActiveComandaTicketId(null)}
        onSendToPos={(orderId) => handleApproveOrder(orderId, true, false)}
        onNotify={notify}
      />

      <PinAuthModal
        open={pinModal.open}
        reason={pinModal.reason}
        onCancel={() => setPinModal({ open: false, reason: '', callback: null })}
        onAuthorized={() => {
          const cb = pinModal.callback;
          setPinModal({ open: false, reason: '', callback: null });
          cb?.();
        }}
      />

      <ShrinkReasonModal
        lot={activeShrinkLot}
        maxRemaining={activeShrinkLot ? getLotRemaining(activeShrinkLot) : 1}
        onCancel={() => setShrinkLotId(null)}
        onConfirm={handleConfirmShrink}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-5 lg:left-[280px] z-50 bg-[#181614] text-white px-4 py-3 rounded-2xl shadow-xl border border-white/10 flex items-center gap-2.5 max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
          <span className="text-xs font-semibold leading-snug">{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default App;
