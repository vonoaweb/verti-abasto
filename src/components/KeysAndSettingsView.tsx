import React, { useRef, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Store,
  Upload,
  Warehouse,
} from 'lucide-react';
import { AccessKeyEntry, BusinessMode, ProfileData, UserRole } from '../types';

interface KeysAndSettingsViewProps {
  mode: BusinessMode;
  profile: ProfileData;
  accessKeys: AccessKeyEntry[];
  onChangeMode: (m: BusinessMode) => void;
  onUpdateBusinessInfo: (name: string, subtitle: string) => void;
  onUpdateKey: (id: string, patch: Partial<AccessKeyEntry>) => void;
  onAddKey: (entry: Omit<AccessKeyEntry, 'id'>) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onResetCleanZero: () => void;
  onLoadShowcaseData: () => void;
  onNotify: (msg: string) => void;
}

const ROLE_DESC: Record<UserRole, { badge: string; desc: string; cls: string }> = {
  dueno: {
    badge: 'Dueño / Admin',
    desc: 'Ve todo: costos, utilidad real, precios, consignación, corte y llaves.',
    cls: 'bg-[#E7F3EC] text-[#1C5E3A] border-[#C4DFCE]',
  },
  cajero: {
    badge: 'Cajero',
    desc: 'Solo Vender (Diablito + Báscula), Comandas y Corte Ciego. Sin costos ni utilidad.',
    cls: 'bg-[#EEF4FF] text-[#1E3A8A] border-[#BFDBFE]',
  },
  diablero: {
    badge: 'Diablero / Surtidor',
    desc: 'Solo Comandas por pasillo con checklist y peso real. Sin precios ni dinero.',
    cls: 'bg-[#FDF5E6] text-[#8A4B08] border-[#F2D59B]',
  },
  cliente: {
    badge: 'Tienda Clientes',
    desc: 'Catálogo limpio para que restaurantes y vecinos hagan pedidos directo.',
    cls: 'bg-[#EFECE5] text-[#181614] border-[#D8D2C8]',
  },
};

export const KeysAndSettingsView: React.FC<KeysAndSettingsViewProps> = ({
  mode,
  profile,
  accessKeys,
  onChangeMode,
  onUpdateBusinessInfo,
  onUpdateKey,
  onAddKey,
  onExportBackup,
  onImportBackup,
  onResetCleanZero,
  onLoadShowcaseData,
  onNotify,
}) => {
  const [bizName, setBizName] = useState(profile.businessName);
  const [bizSub, setBizSub] = useState(profile.branchSubtitle);

  const [newLabel, setNewLabel] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('cajero');
  const [newCode, setNewCode] = useState('CAJA-02');
  const [newPin, setNewPin] = useState('3333');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const baseUrl = `${window.location.origin}${window.location.pathname}`;

  const copyShareInvite = (k: AccessKeyEntry) => {
    const directUrl =
      k.role === 'cliente' ? `${baseUrl}?vista=tienda` : `${baseUrl}?llave=${encodeURIComponent(k.keyCode)}`;
    const text =
      k.role === 'cliente'
        ? `🛍️ Haz tu pedido en línea en *${profile.businessName}*:\n${directUrl}`
        : `🔑 Acceso a *${profile.businessName}* (${k.label})\nEnlace directo: ${directUrl}\nLlave: ${k.keyCode} (o PIN: ${k.pin})`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(k.id);
    window.setTimeout(() => setCopiedId(null), 2200);
    onNotify(`Invitación con enlace directo y llave copiada para "${k.label}".`);
  };

  const handleAddKeySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newCode.trim()) return;
    onAddKey({
      label: newLabel.trim(),
      role: newRole,
      keyCode: newCode.trim().toUpperCase().replace(/\s+/g, '-'),
      pin: newPin.trim() || '4444',
      active: true,
    });
    setNewLabel('');
  };

  return (
    <div className="space-y-5">
      {/* 1. BUSINESS PROFILE & MODE */}
      <div className="card-elevated rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#181614] flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#1C5E3A]" /> Datos de tu Negocio
            </h2>
            <p className="text-xs text-[#5C5750] mt-0.5">
              Personaliza el nombre de tu bodega o verdulería — se actualiza en tickets, comandas y tu Tienda Online.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#EFECE5] border border-[#E5E0D8] gap-1 text-xs">
            <button
              type="button"
              onClick={() => onChangeMode('bodega')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer ${
                mode === 'bodega' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
              }`}
            >
              <Warehouse className="w-3.5 h-3.5" /> Bodega Abastos
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('verduleria')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer ${
                mode === 'verduleria' ? 'bg-white text-[#1C5E3A] shadow-xs' : 'text-[#5C5750]'
              }`}
            >
              <Store className="w-3.5 h-3.5" /> Verdulería
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#5C5750] block">Nombre del negocio</label>
            <input
              type="text"
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-sm font-bold text-[#181614]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-[#5C5750] block">Ubicación / Andén / Sucursal</label>
            <input
              type="text"
              value={bizSub}
              onChange={(e) => setBizSub(e.target.value)}
              className="w-full rounded-xl bg-[#F7F5F0] border border-[#E5E0D8] px-3.5 py-2.5 text-sm text-[#181614]"
            />
          </div>
          <button
            type="button"
            onClick={() => onUpdateBusinessInfo(bizName, bizSub)}
            className="py-2.5 px-4 rounded-xl keycap-primary text-xs font-bold cursor-pointer"
          >
            Guardar nombre del negocio
          </button>
        </div>
      </div>

      {/* 2. ACCESS KEYS BY ROLE (SHAREABLE DIRECT LINKS!) */}
      <div className="card-elevated rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#181614] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#1C5E3A]" /> Llaves de Acceso por Puesto
          </h2>
          <p className="text-xs text-[#5C5750] mt-0.5">
            Entrega a cada empleado solo su llave o enlace directo. El Cajero nunca ve tus utilidades y el Diablero solo ve las cajas a surtir.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {accessKeys.map((k) => {
            const meta = ROLE_DESC[k.role];
            const directUrl =
              k.role === 'cliente' ? `${baseUrl}?vista=tienda` : `${baseUrl}?llave=${encodeURIComponent(k.keyCode)}`;
            return (
              <div
                key={k.id}
                className={`rounded-2xl border p-4 space-y-3 ${
                  k.active ? 'bg-[#FAF8F4] border-[#E5E0D8]' : 'bg-[#F3F1EC] border-[#E5E0D8] opacity-65'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-extrabold text-[#181614]">{k.label}</span>
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta.cls}`}>
                        {meta.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5C5750] mt-1">{meta.desc}</p>
                  </div>
                  {k.role !== 'dueno' && (
                    <button
                      type="button"
                      onClick={() => onUpdateKey(k.id, { active: !k.active })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer shrink-0 ${
                        k.active ? 'bg-[#E7F3EC] text-[#1C5E3A]' : 'bg-[#EFECE5] text-[#5C5750]'
                      }`}
                    >
                      {k.active ? 'Activa' : 'Pausada'}
                    </button>
                  )}
                </div>

                {/* Editable Key & PIN */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#5C5750] block mb-0.5">Llave</label>
                    <input
                      type="text"
                      value={k.keyCode}
                      onChange={(e) => onUpdateKey(k.id, { keyCode: e.target.value.toUpperCase() })}
                      className="w-full rounded-xl bg-white border border-[#D8D2C8] px-3 py-1.5 font-precision font-bold text-[#181614]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#5C5750] block mb-0.5">PIN corto</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={k.pin}
                      onChange={(e) => onUpdateKey(k.id, { pin: e.target.value })}
                      className="w-full rounded-xl bg-white border border-[#D8D2C8] px-3 py-1.5 font-precision font-bold text-[#181614]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="font-precision text-[10px] text-[#5C5750] truncate max-w-[230px]" title={directUrl}>
                    {directUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyShareInvite(k)}
                    className="px-3 py-1.5 rounded-xl keycap-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedId === k.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === k.id ? 'Copiado' : 'Copiar acceso WA'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add New Staff Key */}
        <form onSubmit={handleAddKeySubmit} className="rounded-2xl bg-[#E7F3EC] border border-[#C4DFCE] p-4 space-y-3">
          <div className="text-xs font-bold text-[#1C5E3A] flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Crear llave adicional para otro empleado
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Ej. Cajero Turno Tarde"
              className="lg:col-span-2 rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-xs font-semibold"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-xs font-bold"
            >
              <option value="cajero">Cajero</option>
              <option value="diablero">Diablero</option>
              <option value="dueno">Dueño / Socio</option>
            </select>
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="Llave (CAJA-02)"
              className="rounded-xl bg-white border border-[#C4DFCE] px-3 py-2 text-xs font-precision font-bold"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="PIN"
                className="w-20 rounded-xl bg-white border border-[#C4DFCE] px-2.5 py-2 text-xs font-precision font-bold"
              />
              <button
                type="submit"
                className="flex-1 py-2 px-3 rounded-xl keycap-primary text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                + Crear
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 3. LOCAL BACKUP, RESTORE & CLEAN TURN RESET */}
      <div className="card-elevated rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#181614] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#1C5E3A]" /> Respaldo Local y Control de Datos
          </h2>
          <p className="text-xs text-[#5C5750] mt-0.5">
            Todo lo que agregas (productos, precios, clientes, ventas, comandas y llaves) se guarda automáticamente en este dispositivo.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={onExportBackup}
            className="py-3 px-4 rounded-xl keycap-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Descargar respaldo (.json)
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="py-3 px-4 rounded-xl keycap text-xs font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#1C5E3A]" /> Restaurar respaldo (.json)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') onImportBackup(reader.result);
              };
              reader.readAsText(f);
              e.target.value = '';
            }}
            className="hidden"
          />

          <button
            type="button"
            onClick={onResetCleanZero}
            className="py-3 px-4 rounded-xl keycap text-xs font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#B03A1A]" /> Limpiar ventas a $0
          </button>

          <button
            type="button"
            onClick={onLoadShowcaseData}
            className="py-3 px-4 rounded-xl keycap text-xs font-bold text-[#181614] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-[#1C5E3A]" /> Cargar números ejemplo
          </button>
        </div>
      </div>
    </div>
  );
};
