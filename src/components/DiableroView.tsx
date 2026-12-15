import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Printer,
  Send,
  Truck,
} from 'lucide-react';
import { BusinessMode, IncomingOrder, ProfileData, UserRole } from '../types';
import { computeVoicePickCode } from '../utils/format';

interface DiableroViewProps {
  mode: BusinessMode;
  profile: ProfileData;
  staffLabel: string;
  canSwitchViews?: boolean;
  onSwitchRole?: (role: UserRole) => void;
  onNudgeActualWeight: (orderId: string, itemIdx: number, delta: number) => void;
  onMarkReadyForCashier: (orderId: string) => void;
  onOpenTicket: (order: IncomingOrder) => void;
  onLogout: () => void;
}

// =============================================================================
// DEDICATED DIABLERO / WAREHOUSE PICKER VIEW (ZERO PRICES, ZERO MONEY SHOWN!)
// =============================================================================
export const DiableroView: React.FC<DiableroViewProps> = ({
  mode,
  profile,
  staffLabel,
  canSwitchViews = false,
  onSwitchRole,
  onNudgeActualWeight,
  onMarkReadyForCashier,
  onOpenTicket,
  onLogout,
}) => {
  const isRetail = mode === 'verduleria';
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [routeFilter, setRouteFilter] = useState<string>('ALL');

  const pickingOrders = profile.orders.filter((o) => o.status === 'picking');
  const waitingInboxCount = profile.orders.filter((o) => o.status === 'inbox').length;
  const visibleOrders = pickingOrders.filter((o) => routeFilter === 'ALL' || o.deliveryZoneId === routeFilter);

  const zoneTotals = useMemo(() => {
    const map = new Map<string, { name: string; totalKg: number; lines: number }>();
    pickingOrders.forEach((ord) => {
      ord.items.forEach((it) => {
        const p = profile.products.find((pr) => pr.id === it.productId);
        if (!p) return;
        const z = profile.storageZones.find((sz) => sz.id === p.storageZoneId);
        const key = z?.id || 'general';
        const cur = map.get(key) || { name: z?.name || 'Bodega', totalKg: 0, lines: 0 };
        cur.totalKg = Number((cur.totalKg + (p.unit === 'kg' ? it.actualQty : it.actualQty * (p.boxKg || 1))).toFixed(1));
        cur.lines += 1;
        map.set(key, cur);
      });
    });
    return Array.from(map.values());
  }, [pickingOrders, profile.products, profile.storageZones]);

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181614] flex flex-col">
      {/* Ultra-Clear Diablero Header (Zero financial data!) */}
      <header className="sticky top-0 z-30 bg-[#181614] text-white px-4 sm:px-6 py-3.5 shadow-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1C5E3A] text-white flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-precision text-[10px] uppercase tracking-widest text-[#A3E635]">
                MODO SURTIDO · {staffLabel}
              </div>
              <h1 className="font-display text-base sm:text-lg font-extrabold leading-tight truncate">
                {profile.businessName}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" /> Salir
          </button>
        </div>

        {/* 1-Tap Role Switcher Bar when exploring solo */}
        {canSwitchViews && onSwitchRole && (
          <div className="max-w-5xl mx-auto mt-2.5 pt-2.5 border-t border-white/10 flex items-center gap-1.5 overflow-x-auto text-xs">
            <span className="text-[11px] font-semibold text-[#D8D2C8] whitespace-nowrap mr-1">Cambiar vista:</span>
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
                  item.r === 'diablero' ? 'bg-[#1C5E3A] text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                {item.l}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* Summary Strip: What to Pull From Each Zone */}
        <div className="card-elevated rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#181614]">
                Comandas por surtir ({pickingOrders.length})
              </h2>
              <p className="text-xs text-[#5C5750]">
                Toca el cuadro grande al subir cada caja al diablito, anota el peso real y mándalo a Caja.
              </p>
            </div>
            {waitingInboxCount > 0 && (
              <span className="px-3 py-1.5 rounded-xl bg-[#FDF5E6] border border-[#F2D59B] text-[#8A4B08] text-xs font-bold">
                {waitingInboxCount} mensaje(s) esperando revisión del Dueño
              </span>
            )}
          </div>

          {zoneTotals.length > 0 && (
            <div className="rounded-xl bg-[#E7F3EC] border border-[#C4DFCE] p-3.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-[#1C5E3A] flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Total a sacar por zona:
              </span>
              {zoneTotals.map((z) => (
                <span key={z.name} className="px-2.5 py-1 rounded-lg bg-white border border-[#C4DFCE] font-precision font-bold text-[#181614]">
                  {z.name}: {z.totalKg} kg
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-[#5C5750]">Ruta:</span>
            <button
              type="button"
              onClick={() => setRouteFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                routeFilter === 'ALL' ? 'bg-[#181614] text-white' : 'bg-[#EFECE5] text-[#5C5750]'
              }`}
            >
              Todas ({pickingOrders.length})
            </button>
            {profile.deliveryZones.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => setRouteFilter(z.id)}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  routeFilter === z.id ? 'bg-[#1C5E3A] text-white' : 'bg-[#EFECE5] text-[#5C5750]'
                }`}
              >
                {z.name}
              </button>
            ))}
          </div>
        </div>

        {/* Giant Touch-Friendly Picking Cards (Zero Prices!) */}
        {visibleOrders.length === 0 ? (
          <div className="card-elevated rounded-3xl p-10 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-[#1C5E3A] mx-auto" />
            <h3 className="font-display text-xl font-extrabold text-[#181614]">¡Todo surtido en pasillo!</h3>
            <p className="text-sm text-[#5C5750] max-w-md mx-auto">
              No tienes comandas pendientes en este momento. En cuanto el Dueño apruebe un mensaje nuevo, aparecerá aquí automáticamente.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleOrders.map((ord) => {
              const totalKg = ord.items.reduce((sum, it) => {
                const p = profile.products.find((pr) => pr.id === it.productId);
                return sum + (p ? (p.unit === 'kg' ? it.actualQty : it.actualQty * (p.boxKg || 1)) : 0);
              }, 0);
              const checkedCount = ord.items.filter((_, i) => checkedMap[`${ord.id}-${i}`]).length;
              const allDone = checkedCount === ord.items.length && ord.items.length > 0;

              return (
                <div key={ord.id} className="card-elevated rounded-2xl overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="bg-[#181614] text-white px-5 py-4 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-precision text-[11px] text-[#A3E635] uppercase tracking-wider">
                          COMANDA {ord.id} · {totalKg.toFixed(0)} KG ({totalKg > 150 ? '2 DIABLITOS' : '1 DIABLITO'})
                        </div>
                        <div className="font-display text-lg font-extrabold truncate mt-0.5">{ord.clientName}</div>
                        <div className="text-xs text-[#D8D2C8] mt-0.5">
                          {ord.deliveryWindow} · {ord.time}
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full font-precision text-xs font-bold shrink-0 ${
                          allDone ? 'bg-[#1C5E3A] text-white' : 'bg-white/15 text-white'
                        }`}
                      >
                        {checkedCount} / {ord.items.length} ✓
                      </span>
                    </div>

                    <div className="p-4 space-y-3">
                      {ord.items.map((it, idx) => {
                        const p = profile.products.find((pr) => pr.id === it.productId);
                        if (!p) return null;
                        const zone = profile.storageZones.find((sz) => sz.id === p.storageZoneId);
                        const step = p.unit === 'kg' ? (isRetail ? 0.05 : 0.5) : 1;
                        const key = `${ord.id}-${idx}`;
                        const done = !!checkedMap[key];
                        const vpc = computeVoicePickCode(p.gtin, p.lotId, '20261214');

                        return (
                          <div
                            key={idx}
                            className={`rounded-2xl border-2 p-3 space-y-2.5 transition ${
                              done ? 'bg-[#E7F3EC] border-[#1C5E3A]' : 'bg-[#FAF8F4] border-[#E5E0D8]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setCheckedMap((prev) => ({ ...prev, [key]: !prev[key] }))}
                              className="w-full flex items-center gap-3 text-left cursor-pointer"
                            >
                              <span
                                className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center shrink-0 ${
                                  done ? 'bg-[#1C5E3A] border-[#1C5E3A] text-white' : 'bg-white border-[#B8B2A7]'
                                }`}
                              >
                                {done && <Check className="w-5 h-5" />}
                              </span>
                              <img src={p.image} alt={p.name} className="w-12 h-12 rounded-xl object-cover border border-[#E5E0D8] shrink-0" />
                              <div className="min-w-0 flex-1">
                                <div className={`text-sm font-extrabold truncate ${done ? 'line-through text-[#1C5E3A]' : 'text-[#181614]'}`}>
                                  {p.name}
                                </div>
                                <div className="text-xs font-semibold text-[#1C5E3A] truncate">
                                  📍 {zone?.name || 'Bodega'} · Cód. #{vpc}
                                </div>
                                <div className="text-[11px] text-[#5C5750]">
                                  Madurez: <strong>{it.ripeness || 'Al punto hoy'}</strong>
                                </div>
                              </div>
                            </button>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E0D8]/80">
                              <span className="text-xs text-[#5C5750] font-precision">
                                Pidió: <strong>{it.estQty} {p.unit}</strong>
                              </span>
                              <div className="inline-flex items-center gap-1 bg-white border border-[#E5E0D8] rounded-xl p-1">
                                <button
                                  type="button"
                                  onClick={() => onNudgeActualWeight(ord.id, idx, -step)}
                                  aria-label="Restar peso"
                                  className="w-9 h-9 rounded-lg hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-4 h-4" />
                                </button>
                                <span className="font-precision text-sm font-bold min-w-[70px] text-center text-[#1C5E3A]">
                                  {it.actualQty} {p.unit}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onNudgeActualWeight(ord.id, idx, step)}
                                  aria-label="Sumar peso"
                                  className="w-9 h-9 rounded-lg hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-4 bg-[#FAF8F4] border-t border-[#E5E0D8] grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenTicket(ord)}
                      className="w-full py-3 px-3 rounded-xl keycap text-xs font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-4 h-4 text-[#1C5E3A]" /> Ver Hoja / Imprimir
                    </button>
                    <button
                      type="button"
                      onClick={() => onMarkReadyForCashier(ord.id)}
                      className="w-full py-3 px-4 rounded-xl keycap-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-4 h-4" /> Listo → Mandar a Caja
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="text-center text-[11px] text-[#5C5750] flex items-center justify-center gap-1.5 pb-6">
          <ClipboardList className="w-3.5 h-3.5" />
          Vista exclusiva de surtido — los precios y montos permanecen privados en Caja y Dirección.
        </div>
      </main>
    </div>
  );
};
