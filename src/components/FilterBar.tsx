import { useState, useRef, useEffect } from 'react';
import { Icon } from './Icon';
import {
  TabId,
  TankConfig,
  formatDateBRFromIso,
  formatNumberBR,
  formatShortDateFromIso,
  shiftDateIso,
} from '../data/telemetryData';

interface FilterBarProps {
  activeTab: TabId;
  minDateIso: string | null;
  maxDateIso: string | null;
  startDateIso: string;
  endDateIso: string;
  onDateRangeChange: (start: string, end: string) => void;
  availableOrigins: string[];
  selectedOrigins: string[];
  onToggleOrigin: (origin: string) => void;
  filteredCount: number;
  horariosAgendados: string;
  tankConfig: TankConfig;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenSettings: () => void;
}

type PresetId = 'today' | '7d' | '15d' | '30d' | 'all' | 'custom';

export function FilterBar({
  activeTab,
  minDateIso,
  maxDateIso,
  startDateIso,
  endDateIso,
  onDateRangeChange,
  availableOrigins,
  selectedOrigins,
  onToggleOrigin,
  filteredCount,
  horariosAgendados,
  tankConfig,
  isRefreshing,
  onRefresh,
  onOpenSettings,
}: FilterBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const horariosFmt = horariosAgendados
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean)
    .join(' • ');

  const dateLabel =
    startDateIso && endDateIso
      ? `${formatDateBRFromIso(startDateIso)} – ${formatDateBRFromIso(endDateIso)}`
      : 'Todo período';

  const dateShortLabel =
    startDateIso && endDateIso
      ? `${formatShortDateFromIso(startDateIso)} – ${formatShortDateFromIso(endDateIso)}`
      : 'Período';

  const applyPreset = (preset: Exclude<PresetId, 'custom'>) => {
    if (!minDateIso || !maxDateIso) return;
    if (preset === 'all') {
      onDateRangeChange(minDateIso, maxDateIso);
      return;
    }
    if (preset === 'today') {
      onDateRangeChange(maxDateIso, maxDateIso);
      return;
    }
    const daysBack = preset === '7d' ? -6 : preset === '15d' ? -14 : -29;
    const candidate = shiftDateIso(maxDateIso, daysBack);
    const clampedStart = candidate < minDateIso ? minDateIso : candidate;
    onDateRangeChange(clampedStart, maxDateIso);
  };

  const activePreset: PresetId = (() => {
    if (!minDateIso || !maxDateIso) return 'all';
    if (startDateIso === minDateIso && endDateIso === maxDateIso) return 'all';
    if (startDateIso === maxDateIso && endDateIso === maxDateIso) return 'today';
    if (endDateIso === maxDateIso) {
      const s7 = shiftDateIso(maxDateIso, -6);
      const s15 = shiftDateIso(maxDateIso, -14);
      const s30 = shiftDateIso(maxDateIso, -29);
      if (startDateIso === (s7 < minDateIso ? minDateIso : s7)) return '7d';
      if (startDateIso === (s15 < minDateIso ? minDateIso : s15)) return '15d';
      if (startDateIso === (s30 < minDateIso ? minDateIso : s30)) return '30d';
    }
    return 'custom';
  })();

  const PRESETS: { id: Exclude<PresetId, 'custom'>; label: string }[] = [
    { id: 'today', label: 'Hoje' },
    { id: '7d', label: '7d' },
    { id: '15d', label: '15d' },
    { id: '30d', label: '30d' },
    { id: 'all', label: 'Tudo' },
  ];

  return (
    <section
      aria-label="Filtros do período"
      className="flex flex-wrap items-center justify-between gap-gutter-sm md:gap-gutter-md"
    >
      <div className="flex flex-wrap items-center gap-gutter-sm">
        {/* Quick 1-click period presets */}
        {minDateIso && maxDateIso && (
          <div
            role="group"
            aria-label="Atalhos de período"
            className="inline-flex items-center gap-0.5 p-1 rounded-full bg-light-surface-container border border-light-outline-variant"
          >
            {PRESETS.map((p) => {
              const isSelected = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Date Range Popover */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
          >
            <Icon name="calendar_today" className="text-body-md text-light-secondary" />
            <span className="hidden sm:inline font-label text-label-md tabular-nums">
              {dateLabel}
            </span>
            <span className="sm:hidden font-label text-label-md tabular-nums">
              {dateShortLabel}
            </span>
            <Icon name="expand_more" className="text-body-md text-light-on-surface-variant" />
          </button>

          {menuOpen && (
            <div className="absolute left-0 mt-2 w-72 rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-lg p-gutter-md z-30 flex flex-col gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-sm text-light-on-surface-variant">
                  Data inicial
                </label>
                <input
                  type="date"
                  value={startDateIso}
                  min={minDateIso ?? undefined}
                  max={endDateIso || maxDateIso || undefined}
                  onChange={(e) => onDateRangeChange(e.target.value, endDateIso)}
                  className="px-gutter-sm py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="font-label text-label-sm text-light-on-surface-variant">
                  Data final
                </label>
                <input
                  type="date"
                  value={endDateIso}
                  min={startDateIso || minDateIso || undefined}
                  max={maxDateIso ?? undefined}
                  onChange={(e) => onDateRangeChange(startDateIso, e.target.value)}
                  className="px-gutter-sm py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                {minDateIso && maxDateIso && (
                  <button
                    type="button"
                    onClick={() => {
                      onDateRangeChange(minDateIso, maxDateIso);
                      setMenuOpen(false);
                    }}
                    className="font-label text-label-sm text-light-secondary hover:underline cursor-pointer"
                  >
                    Todo período
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="px-gutter-md py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                >
                  Aplicar
                </button>
              </div>
            </div>
          )}
        </div>

        {availableOrigins.length > 0 && (
          <span className="hidden sm:inline text-light-outline-variant" aria-hidden="true">
            |
          </span>
        )}

        {/* Dynamic Origin Filter Chips from Supabase */}
        {availableOrigins.map((origin) => {
          const isPressed = selectedOrigins.includes(origin);
          return (
            <button
              key={origin}
              type="button"
              aria-pressed={isPressed}
              onClick={() => onToggleOrigin(origin)}
              className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border transition-colors duration-state-change whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary ${
                isPressed
                  ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary'
                  : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              {isPressed && <Icon name="check" className="text-body-md" />}
              <span className="font-label text-label-md">{origin}</span>
            </button>
          );
        })}
      </div>

      {/* Contextual Right Info + Refresh & Settings */}
      <div className="flex flex-wrap items-center gap-gutter-sm">
        {activeTab === 'analises' ? (
          <span className="hidden xl:inline font-body text-body-md text-light-on-surface-variant mr-1">
            Compensação:{' '}
            <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              β = {formatNumberBR(tankConfig.betaTermico, 5)} / °C
            </span>
          </span>
        ) : (
          <button
            type="button"
            onClick={onOpenSettings}
            title="Clique para editar horários agendados"
            className="hidden xl:inline-flex items-center gap-1 font-body text-body-md text-light-on-surface-variant hover:text-light-on-surface mr-1 cursor-pointer"
          >
            <span>Agendamentos:</span>
            <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              {horariosFmt || 'Não configurado'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          title="Atualizar dados do Supabase"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer disabled:opacity-60"
        >
          <Icon
            name="refresh"
            className={`text-title-md ${isRefreshing ? 'animate-spin' : ''}`}
          />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Parâmetros do tanque e agendamentos"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
        >
          <Icon name="tune" className="text-title-md" />
        </button>

        <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface whitespace-nowrap">
          <span className="font-mono text-mono-md font-bold tabular-nums">{filteredCount}</span>
          <span className="font-label text-label-md text-light-on-surface-variant">
            {filteredCount === 1 ? 'medição' : 'medições'}
          </span>
        </span>
      </div>
    </section>
  );
}
