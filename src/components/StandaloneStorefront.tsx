import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Leaf,
  Lock,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { BusinessMode, OrderLine, Product, ProfileData, RipenessPref, UserRole } from '../types';
import { FRESH_META } from '../data/initialData';
import { fmtMoney, fmtShort, getDeliveryFeeForZone, getEffectivePrice } from '../utils/format';

interface StandaloneStorefrontProps {
  mode: BusinessMode;
  profile: ProfileData;
  canSwitchViews?: boolean;
  onSwitchRole?: (role: UserRole) => void;
  onPlaceCustomerOrder: (payload: {
    clientId: string;
    customClientName?: string;
    customPhone?: string;
    deliveryZoneId: string;
    deliveryWindow: string;
    deliveryFee: number;
    notes: string;
    items: OrderLine[];
  }) => string;
  onGoToStaffLogin: () => void;
}

const RIPENESS_OPTS: RipenessPref[] = ['Firme / Verde', 'Al punto hoy', 'Maduro para salsa'];

// =============================================================================
// 100% STANDALONE PUBLIC CUSTOMER STOREFRONT (ZERO ADMIN CHROME OR COSTS!)
// =============================================================================
export const StandaloneStorefront: React.FC<StandaloneStorefrontProps> = ({
  mode,
  profile,
  canSwitchViews = false,
  onSwitchRole,
  onPlaceCustomerOrder,
  onGoToStaffLogin,
}) => {
  const isRetail = mode === 'verduleria';
  const selectableClients = profile.clients.filter((c) => c.id !== 'c0' && c.id !== 'vc0');

  const [buyerId, setBuyerId] = useState<string>(selectableClients[0]?.id || 'NEW');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestZoneId, setGuestZoneId] = useState(profile.deliveryZones[0]?.id || '');
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState('');
  const [basket, setBasket] = useState<Record<string, { qty: number; ripeness: RipenessPref }>>({});
  const [submittedOrderId, setSubmittedOrderId] = useState<string | null>(null);

  const isNewGuest = buyerId === 'NEW';
  const buyer = !isNewGuest ? profile.clients.find((c) => c.id === buyerId) : undefined;
  const activeZone = profile.deliveryZones.find(
    (z) => z.id === (isNewGuest ? guestZoneId : buyer?.deliveryZoneId)
  ) || profile.deliveryZones[0];

  const products = profile.products.filter(
    (p) => !search.trim() || p.name.toLowerCase().includes(search.toLowerCase())
  );

  const basketEntries = Object.entries(basket)
    .map(([pid, entry]) => {
      const p = profile.products.find((pr) => pr.id === pid);
      return p ? { product: p, ...entry } : null;
    })
    .filter(Boolean) as { product: Product; qty: number; ripeness: RipenessPref }[];

  const subtotal = basketEntries.reduce(
    (s, e) => s + e.qty * getEffectivePrice(e.product, buyer) * (1 + e.product.iva),
    0
  );
  const fee = getDeliveryFeeForZone(activeZone, subtotal);

  const updateBasket = (p: Product, delta: number) => {
    setBasket((prev) => {
      const cur = prev[p.id] || { qty: 0, ripeness: 'Al punto hoy' as RipenessPref };
      const nextQty = Math.max(0, Number((cur.qty + delta).toFixed(2)));
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[p.id];
        return copy;
      }
      return { ...prev, [p.id]: { ...cur, qty: nextQty } };
    });
  };

  const loadUsual = () => {
    const first = profile.products.slice(0, 3);
    const next: Record<string, { qty: number; ripeness: RipenessPref }> = {};
    first.forEach((p) => {
      const qty = isRetail ? (p.unit === 'kg' ? 1 : 1) : p.unit === 'kg' ? p.boxKg : 2;
      next[p.id] = { qty, ripeness: 'Al punto hoy' };
    });
    setBasket(next);
  };

  const handleSubmit = () => {
    if (basketEntries.length === 0) return;
    if (isNewGuest && !guestName.trim()) return;

    const orderId = onPlaceCustomerOrder({
      clientId: isNewGuest ? selectableClients[0]?.id || profile.clients[0].id : buyer!.id,
      customClientName: isNewGuest ? guestName.trim() : undefined,
      customPhone: isNewGuest ? guestPhone.trim() : undefined,
      deliveryZoneId: activeZone?.id || '',
      deliveryWindow: activeZone ? `${activeZone.name} (${activeZone.cutoffTime})` : 'Entrega estándar',
      deliveryFee: fee,
      notes: notes.trim() || `Pedido desde Tienda Online (${basketEntries.length} productos).`,
      items: basketEntries.map((e) => ({
        productId: e.product.id,
        estQty: e.qty,
        actualQty: e.qty,
        ripeness: e.ripeness,
        note: `${e.qty} ${e.product.unit} · ${e.ripeness}`,
      })),
    });

    setBasket({});
    setNotes('');
    setSubmittedOrderId(orderId);
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181614] flex flex-col">
      {/* Clean Branded Public Store Header (Zero Admin Buttons!) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E0D8] px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1C5E3A] text-white flex items-center justify-center shrink-0">
              <Leaf className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base sm:text-lg font-extrabold text-[#181614] leading-tight truncate">
                {profile.businessName}
              </div>
              <div className="text-[11px] text-[#5C5750] truncate">Pedidos frescos directo en línea</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToStaffLogin}
            className="px-3 py-1.5 rounded-xl keycap text-xs font-bold text-[#181614] flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Lock className="w-3.5 h-3.5 text-[#1C5E3A]" /> Acceso Personal
          </button>
        </div>

        {/* 1-Tap Role Switcher Bar ONLY when Owner/Friend is exploring solo */}
        {canSwitchViews && onSwitchRole && (
          <div className="max-w-6xl mx-auto mt-2.5 pt-2 border-t border-[#EFECE5] flex items-center gap-1.5 overflow-x-auto text-xs">
            <span className="text-[11px] font-bold text-[#5C5750] whitespace-nowrap mr-1">Cambiar vista:</span>
            {([
              { r: 'dueno', l: 'Dueño (Todo)' },
              { r: 'cajero', l: 'Cajero' },
              { r: 'diablero', l: 'Diablero' },
              { r: 'cliente', l: 'Tienda Clientes' },
            ] as { r: UserRole; l: string }[]).map((item) => (
              <button
                key={item.r}
                type="button"
                onClick={() => onSwitchRole(item.r)}
                className={`px-3 py-1 rounded-lg font-bold whitespace-nowrap cursor-pointer shrink-0 ${
                  item.r === 'cliente' ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] hover:bg-[#E5E0D8] text-[#181614]'
                }`}
              >
                {item.l}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {submittedOrderId ? (
          <div className="card-elevated rounded-3xl p-8 sm:p-10 max-w-lg mx-auto text-center space-y-4 mt-6">
            <div className="w-16 h-16 rounded-2xl bg-[#E7F3EC] text-[#1C5E3A] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <div className="font-precision text-xs font-bold uppercase tracking-widest text-[#1C5E3A]">
                PEDIDO RECIBIDO · {submittedOrderId}
              </div>
              <h2 className="font-display text-2xl font-extrabold text-[#181614] mt-1">
                ¡Gracias! Tu pedido ya llegó a {profile.businessName}
              </h2>
              <p className="text-sm text-[#5C5750] mt-2">
                Nuestro equipo revisará el pedido y pesará exactamente tus productos en báscula antes de enviarlo por <strong>{activeZone?.name}</strong>.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              <button
                type="button"
                onClick={() => setSubmittedOrderId(null)}
                className="px-5 py-3 rounded-xl keycap-primary text-sm font-bold cursor-pointer"
              >
                Hacer otro pedido
              </button>
              <button
                type="button"
                onClick={onGoToStaffLogin}
                className="px-5 py-3 rounded-xl keycap text-sm font-bold text-[#181614] cursor-pointer"
              >
                Verlo como Dueño / Diablero →
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Editorial Hero */}
            <div className="relative rounded-3xl overflow-hidden border border-[#E5E0D8] min-h-[200px] flex items-center bg-[#F6F4EF]">
              <img
                src="./images/hero_storefront.jpg"
                alt="Cosecha fresca"
                className="absolute inset-0 w-full h-full object-cover object-left"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#F7F5F0]/55 via-[#F7F5F0]/90 to-[#F7F5F0]" />
              <div className="relative z-10 max-w-xl ml-auto p-6 sm:p-8 space-y-3">
                <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#181614] leading-[1.08]">
                  {isRetail
                    ? 'Fruta y verdura fresca a la puerta de tu casa.'
                    : 'Cosecha de madrugada, lista para tu cocina.'}
                </h1>
                <p className="text-xs sm:text-sm text-[#434A45]">
                  Precios actualizados hoy en {profile.businessName}. Elige la madurez exacta y tu pedido llega directo a nuestra bodega.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={loadUsual}
                    className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Repetir pedido rápido
                  </button>
                  {activeZone && (
                    <span className="px-3.5 py-2.5 rounded-xl bg-white/95 border border-[#E5E0D8] text-xs font-semibold text-[#181614] inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#1C5E3A]" /> {activeZone.name}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Identification + Search */}
            <div className="card-elevated rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-[#5C5750]">¿Quién hace el pedido?</span>
                  <select
                    value={buyerId}
                    onChange={(e) => setBuyerId(e.target.value)}
                    className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 font-bold text-[#181614]"
                  >
                    {selectableClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value="NEW">+ Soy cliente nuevo (escribir mi nombre)</option>
                  </select>
                  {activeZone && (
                    <span className="text-[#1C5E3A] font-semibold flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> Envío {fee === 0 ? 'Gratis' : fmtShort(fee)}
                    </span>
                  )}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[#5C5750] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar fruta o verdura..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] text-xs"
                  />
                </div>
              </div>

              {isNewGuest && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#E5E0D8]">
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Tu nombre o restaurante *"
                    className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="Tu WhatsApp (ej. 33-1234-5678)"
                    className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs font-precision"
                  />
                  <select
                    value={guestZoneId}
                    onChange={(e) => setGuestZoneId(e.target.value)}
                    className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs font-semibold"
                  >
                    {profile.deliveryZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} ({z.fee === 0 ? 'Gratis' : fmtShort(z.fee)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Product Cards */}
              <div className="xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {products.map((p) => {
                  const eff = getEffectivePrice(p, buyer);
                  const cur = basket[p.id];
                  const step = isRetail ? (p.unit === 'kg' ? 0.5 : 1) : p.unit === 'kg' ? p.boxKg : 1;
                  const fresh = FRESH_META[p.status];
                  return (
                    <div key={p.id} className="card-interactive rounded-2xl overflow-hidden flex flex-col">
                      <div className="relative aspect-[4/3] bg-[#F6F4EF]">
                        <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                        <span className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${fresh.pillCls}`}>
                          {fresh.short}
                        </span>
                      </div>
                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                        <div>
                          <div className="font-display text-sm font-bold text-[#181614]">{p.name}</div>
                          <div className="font-precision text-base font-bold text-[#1C5E3A] mt-0.5">
                            {fmtMoney(eff)} <span className="text-[11px] font-sans font-normal text-[#5C5750]">/ {p.unit}</span>
                          </div>
                        </div>

                        {cur ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between bg-[#E7F3EC] border border-[#C4DFCE] rounded-xl p-1">
                              <button
                                type="button"
                                onClick={() => updateBasket(p, -step)}
                                className="w-8 h-8 rounded-lg bg-white flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="font-precision text-xs font-bold text-[#1C5E3A]">
                                {cur.qty} {p.unit}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateBasket(p, step)}
                                className="w-8 h-8 rounded-lg bg-[#1C5E3A] text-white flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <select
                              value={cur.ripeness}
                              onChange={(e) =>
                                setBasket((prev) => ({
                                  ...prev,
                                  [p.id]: { ...prev[p.id], ripeness: e.target.value as RipenessPref },
                                }))
                              }
                              className="w-full rounded-lg bg-[#F7F5F0] border border-[#E5E0D8] px-2 py-1 text-[11px] font-semibold"
                            >
                              {RIPENESS_OPTS.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => updateBasket(p, step)}
                            className="w-full py-2 rounded-xl keycap text-xs font-bold text-[#181614] cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" /> Agregar ({step} {p.unit})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Order Basket */}
              <div className="xl:col-span-4 card-elevated rounded-2xl p-5 space-y-4 sticky top-20">
                <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-3">
                  <div>
                    <div className="font-display text-base font-bold text-[#181614]">Tu pedido</div>
                    <div className="text-xs text-[#5C5750]">
                      {isNewGuest ? guestName || 'Cliente nuevo' : buyer?.name}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#E7F3EC] text-[#1C5E3A] font-precision text-xs font-bold">
                    {basketEntries.length} arts.
                  </span>
                </div>

                {basketEntries.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#5C5750]">
                    <ShoppingBag className="w-5 h-5 mx-auto mb-1 text-[#8F897F]" />
                    Agrega productos de la izquierda o toca «Repetir pedido rápido».
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {basketEntries.map((e) => (
                      <div key={e.product.id} className="rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] p-2.5 flex justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold truncate">{e.product.name}</div>
                          <div className="text-[11px] text-[#5C5750]">
                            {e.qty} {e.product.unit} · {e.ripeness}
                          </div>
                        </div>
                        <span className="font-precision font-bold">
                          {fmtMoney(e.qty * getEffectivePrice(e.product, buyer))}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Indicaciones de entrega o horario..."
                  className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3 py-2 text-xs resize-none"
                />

                <div className="border-t border-[#E5E0D8] pt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#5C5750]">
                    <span>Envío ({activeZone?.name})</span>
                    <span className="font-precision font-bold">{fee === 0 ? 'Gratis' : fmtMoney(fee)}</span>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <span className="font-bold text-sm">Total estimado</span>
                    <span className="font-display text-2xl font-extrabold text-[#1C5E3A] tabular">
                      {fmtMoney(subtotal + fee)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={basketEntries.length === 0 || (isNewGuest && !guestName.trim())}
                  className="w-full py-3 rounded-xl keycap-primary text-sm font-bold cursor-pointer disabled:opacity-45 flex items-center justify-center gap-2"
                >
                  <Truck className="w-4 h-4" /> Enviar pedido ahora
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
