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
import { AccessKeyEntry, BusinessMode } from '../types';
import { matchAccessKey } from '../data/storage';

interface AccessGateProps {
  businessName: string;
  mode: BusinessMode;
  accessKeys: AccessKeyEntry[];
  onUnlock: (entry: AccessKeyEntry) => void;
  onOpenPublicStore: () => void;
}

export const AccessGate: React.FC<AccessGateProps> = ({
  businessName,
  mode,
  accessKeys,
  onUnlock,
  onOpenPublicStore,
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
    onUnlock(matched);
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#181614] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        {/* Brand Identity */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#1C5E3A] text-white flex items-center justify-center mx-auto shadow-md">
            <Leaf className="w-7 h-7" />
          </div>
          <div>
            <div className="font-precision text-[11px] font-bold uppercase tracking-[0.2em] text-[#1C5E3A]">
              VERTI ABASTO · ACCESO PRIVADO
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#181614] mt-0.5">
              {businessName}
            </h1>
            <p className="text-xs sm:text-sm text-[#5C5750] mt-1">
              {mode === 'bodega' ? 'Sistema Operativo de Bodega' : 'Sistema Operativo de Verdulería'} · Ingresa tu llave según tu puesto.
            </p>
          </div>
        </div>

        {/* Access Key Form Card */}
        <form onSubmit={handleSubmit} className="card-elevated rounded-3xl p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="access-key-input" className="text-xs font-bold text-[#181614] flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[#1C5E3A]" /> Llave de acceso o PIN (4 dígitos)
            </label>
            <input
              id="access-key-input"
              type="text"
              autoComplete="off"
              autoFocus
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError('');
              }}
              placeholder="Ingresa tu llave o PIN"
              className="w-full rounded-2xl bg-[#FAF8F4] border-2 border-[#E5E0D8] focus:border-[#1C5E3A] focus:outline-none px-4 py-3.5 font-precision text-base font-bold text-[#181614] tracking-wider uppercase text-center"
            />
            {error && (
              <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs font-bold text-[#991B1B]">
                {error}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-4 rounded-2xl keycap-primary text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4" /> Entrar al sistema <ArrowRight className="w-4 h-4" />
          </button>

          {/* Role Security Summary (Explains the 3 Staff Roles Clearly!) */}
          <div className="pt-3 border-t border-[#E5E0D8] grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-[#FAF8F4] border border-[#E5E0D8] p-2.5">
              <UserCog className="w-4 h-4 text-[#1C5E3A] mx-auto" />
              <div className="text-[11px] font-bold text-[#181614] mt-1">Dueño</div>
              <div className="text-[10px] text-[#5C5750]">Control total</div>
            </div>
            <div className="rounded-xl bg-[#FAF8F4] border border-[#E5E0D8] p-2.5">
              <ShoppingBag className="w-4 h-4 text-[#1C5E3A] mx-auto" />
              <div className="text-[11px] font-bold text-[#181614] mt-1">Cajero</div>
              <div className="text-[10px] text-[#5C5750]">Solo cobro</div>
            </div>
            <div className="rounded-xl bg-[#FAF8F4] border border-[#E5E0D8] p-2.5">
              <Truck className="w-4 h-4 text-[#1C5E3A] mx-auto" />
              <div className="text-[11px] font-bold text-[#181614] mt-1">Diablero</div>
              <div className="text-[10px] text-[#5C5750]">Solo surtido</div>
            </div>
          </div>
        </form>

        {/* Direct Customer Storefront Link (Zero password required for customers!) */}
        <div className="card-elevated rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E7F3EC] text-[#1C5E3A] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#181614]">¿Eres cliente y quieres pedir?</div>
              <div className="text-[11px] text-[#5C5750] truncate">Abre el catálogo en línea sin contraseña</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPublicStore}
            className="px-3.5 py-2 rounded-xl keycap text-xs font-bold text-[#181614] whitespace-nowrap cursor-pointer shrink-0"
          >
            Ir a Tienda →
          </button>
        </div>

        <div className="text-center text-[11px] text-[#5C5750] flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#1C5E3A]" />
          Datos guardados de forma local e independiente en este dispositivo.
        </div>
      </div>
    </div>
  );
};
