import React, { useState } from 'react';
import {
  ArrowRight,
  KeyRound,
  Leaf,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  UserCog,
} from 'lucide-react';
import { AccessKeyEntry, BusinessMode, UserRole } from '../types';
import { matchAccessKey } from '../data/storage';

interface AccessGateProps {
  businessName: string;
  mode: BusinessMode;
  accessKeys: AccessKeyEntry[];
  onUnlock: (entry: AccessKeyEntry, allowQuickSwitch: boolean) => void;
}

const ROLE_META: Record<UserRole, { icon: React.ReactNode; title: string; subtitle: string; highlight?: boolean }> = {
  dueno: {
    icon: <UserCog className="w-5 h-5" />,
    title: 'Dueño / Ver Todo',
    subtitle: 'Acceso completo: ventas, precios, comandas, utilidad y llaves',
    highlight: true,
  },
  cajero: {
    icon: <ShoppingBag className="w-5 h-5" />,
    title: 'Vista Cajero',
    subtitle: 'Solo cobro en Diablito, Báscula y Corte Ciego (sin utilidades)',
  },
  diablero: {
    icon: <Truck className="w-5 h-5" />,
    title: 'Vista Diablero',
    subtitle: 'Solo surtido de cajas por pasillo (sin precios ni dinero)',
  },
  cliente: {
    icon: <Store className="w-5 h-5" />,
    title: 'Tienda para Clientes',
    subtitle: 'Así ven tus restaurantes o vecinos tu catálogo para pedir',
  },
};

export const AccessGate: React.FC<AccessGateProps> = ({
  businessName,
  mode,
  accessKeys,
  onUnlock,
}) => {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = matchAccessKey(input, accessKeys);
    if (!matched) {
      setError('Llave o PIN incorrecto o desactivado. Verifica con el dueño.');
      return;
    }
    setError('');
    onUnlock(matched, matched.role === 'dueno');
  };

  // Pick the primary active key for each of the 4 roles for 1-tap solo exploration
  const quickRoles: AccessKeyEntry[] = (['dueno', 'cajero', 'diablero', 'cliente'] as UserRole[])
    .map((r) => accessKeys.find((k) => k.role === r && k.active))
    .filter((x): x is AccessKeyEntry => Boolean(x));

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181614] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg space-y-5">
        {/* Brand Identity */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#1C5E3A] text-white flex items-center justify-center mx-auto shadow-md">
            <Leaf className="w-7 h-7" />
          </div>
          <div>
            <div className="font-precision text-[11px] font-bold uppercase tracking-[0.2em] text-[#1C5E3A]">
              VERTI ABASTO · SOFTWARE OPERATIVO
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#181614] mt-0.5">
              {businessName}
            </h1>
            <p className="text-xs sm:text-sm text-[#5C5750] mt-1">
              {mode === 'bodega' ? 'Bodega de Abastos' : 'Verdulería Ágil'} · Toca cualquier puesto para probarlo o ingresa tu llave.
            </p>
          </div>
        </div>

        {/* 1-TAP SOLO EXPLORATION CARDS (Zero friction when testing alone!) */}
        <div className="card-elevated rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#181614] uppercase tracking-wide">
              Entrar directo en 1 toque
            </span>
            <span className="text-[11px] font-semibold text-[#1C5E3A]">Puedes cambiar de vista adentro</span>
          </div>

          <div className="space-y-2.5">
            {quickRoles.map((entry) => {
              const meta = ROLE_META[entry.role];
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onUnlock(entry, true)}
                  className={`w-full text-left p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
                    meta.highlight
                      ? 'bg-[#1C5E3A] border-[#1C5E3A] text-white shadow-sm hover:bg-[#164D2F]'
                      : 'bg-[#FAF8F4] border-[#E5E0D8] text-[#181614] hover:border-[#1C5E3A] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        meta.highlight ? 'bg-white/15 text-white' : 'bg-[#E7F3EC] text-[#1C5E3A]'
                      }`}
                    >
                      {meta.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm sm:text-base font-extrabold leading-tight">
                          {meta.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md font-precision text-[10px] font-bold ${
                            meta.highlight ? 'bg-white/20 text-white' : 'bg-[#EFECE5] text-[#5C5750]'
                          }`}
                        >
                          {entry.keyCode}
                        </span>
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 leading-snug ${
                          meta.highlight ? 'text-[#D6EFE0]' : 'text-[#5C5750]'
                        }`}
                      >
                        {meta.subtitle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className={`w-4 h-4 shrink-0 ${meta.highlight ? 'text-white' : 'text-[#5C5750]'}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Manual Private Key Form (For real staff PIN entry) */}
        <form onSubmit={handleSubmit} className="card-elevated rounded-2xl p-4 space-y-3">
          <label htmlFor="access-key-input" className="text-xs font-bold text-[#5C5750] flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#1C5E3A]" /> ¿Tienes otra llave o PIN personalizado?
          </label>
          <div className="flex gap-2">
            <input
              id="access-key-input"
              type="text"
              autoComplete="off"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError('');
              }}
              placeholder="Ingresa tu llave o PIN"
              className="flex-1 min-w-0 rounded-xl bg-[#FAF8F4] border border-[#E5E0D8] focus:border-[#1C5E3A] focus:outline-none px-3.5 py-2.5 font-precision text-sm font-bold text-[#181614] uppercase"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Lock className="w-3.5 h-3.5" /> Entrar
            </button>
          </div>
          {error && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-bold text-[#991B1B]">
              {error}
            </div>
          )}
        </form>

        <div className="text-center text-[11px] text-[#5C5750] flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#1C5E3A]" />
          Los cambios y pedidos que hagas se guardan localmente en tu navegador.
        </div>
      </div>
    </div>
  );
};
