import { Icon } from './Icon';
import {
  IndicadoresOperacionais,
  LeituraCalculada,
  TabId,
  TankConfig,
  formatNumberBR,
  getTankStatus,
} from '../data/telemetryData';
import type { AuthUser } from '../services/supabase';

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  latestRecord: LeituraCalculada | null;
  indicadores: IndicadoresOperacionais | null;
  tankConfig: TankConfig;
  capacidadeTotalL: number;
  isInspecting: boolean;
  inspectStatusText: string | null;
  onInspectNow: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  currentUser: AuthUser;
  onOpenUsers: () => void;
}

const TABS: { id: TabId; desktopLabel: string; mobileLabel: string; icon: string }[] = [
  { id: 'visao-geral', desktopLabel: 'Visão Geral', mobileLabel: 'Geral', icon: 'propane_tank' },
  { id: 'analises', desktopLabel: 'Análises', mobileLabel: 'Análises', icon: 'thermostat' },
  { id: 'historico', desktopLabel: 'Histórico', mobileLabel: 'Histórico', icon: 'history' },
];

export function Header({
  activeTab,
  onTabChange,
  latestRecord,
  indicadores,
  tankConfig,
  capacidadeTotalL,
  isInspecting,
  inspectStatusText,
  onInspectNow,
  isDark,
  onToggleTheme,
  currentUser,
  onOpenUsers,
}: HeaderProps) {
  const status = getTankStatus(latestRecord?.percentualCalc ?? 0, tankConfig);
  const firstName = currentUser.nome.split(' ')[0] || currentUser.nome;

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onTabChange(TABS[(idx + 1) % TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onTabChange(TABS[(idx - 1 + TABS.length) % TABS.length].id);
    }
  };

  return (
    <>
      <header className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
        {/* Top Row: Brand + Status (Desktop & Mobile parity) */}
        <div className="flex items-center justify-between gap-gutter-sm md:gap-gutter-md">
          <div className="flex items-center gap-gutter-sm md:gap-gutter-md min-w-0">
            <div className="h-11 w-20 md:h-12 md:w-24 rounded-md bg-[#071A2F] border border-light-outline-variant overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
              <img
                src="/assets/aistudio/logo_dsa.png_764d3788.jpeg"
                alt="DSA Soluções — Engenharia & Visão Computacional"
                className="w-full h-full object-cover object-center scale-[1.55]"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-gutter-sm">
                <h1 className="font-headline text-title-lg md:text-headline-md text-light-on-surface whitespace-nowrap">
                  Monitor de Diesel
                </h1>
                {latestRecord && (
                  <span
                    className={`hidden md:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full shrink-0 whitespace-nowrap ${status.bgClass} ${status.textClass}`}
                  >
                    <Icon name={status.icon} className="text-label-sm" />
                    <span className="font-label text-label-sm">{status.label}</span>
                  </span>
                )}
              </div>
              <p className="hidden md:block font-body text-body-md text-light-on-surface-variant truncate">
                DSA Soluções • Tanque Principal (Ø {formatNumberBR(tankConfig.diametroCm, 0)} ×{' '}
                {formatNumberBR(tankConfig.comprimentoCm, 1)} cm •{' '}
                {formatNumberBR(Math.round(capacidadeTotalL))} L)
              </p>
              <span className="md:hidden font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                DSA Soluções • {formatNumberBR(Math.round(capacidadeTotalL))} L
              </span>
            </div>
          </div>

          {/* Mobile right controls: Users + Theme toggle + status */}
          <div className="flex md:hidden items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              onClick={onOpenUsers}
              aria-label="Usuários e conta"
              title={`Conta: ${currentUser.nome} • Cadastrar usuários`}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container border border-light-outline-variant text-light-on-surface cursor-pointer"
            >
              <Icon name="manage_accounts" className="text-title-md" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={isDark ? 'Modo claro' : 'Modo escuro'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container border border-light-outline-variant text-light-on-surface cursor-pointer"
            >
              <Icon name={isDark ? 'light_mode' : 'dark_mode'} className="text-title-md" />
            </button>
            {latestRecord && (
              <span
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full shrink-0 whitespace-nowrap ${status.bgClass} ${status.textClass}`}
              >
                <Icon name={status.icon} className="text-label-sm" />
                <span className="font-label text-label-sm">{status.shortLabel}</span>
              </span>
            )}
          </div>
        </div>

        {/* Primary Tab Navigation */}
        <nav aria-label="Navegação principal" className="w-full md:w-auto flex items-center">
          <div
            role="tablist"
            aria-label="Seções do painel"
            className="w-full md:w-auto grid grid-cols-3 md:inline-flex items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant"
          >
            {TABS.map((tab, idx) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  id={`tab-${tab.id}`}
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onTabChange(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex items-center justify-center gap-gutter-xs md:gap-gutter-sm px-gutter-sm md:px-gutter-md py-gutter-sm rounded-full transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <Icon name={tab.icon} className="text-body-md md:text-title-md" />
                  <span className="hidden md:inline font-label text-label-lg">
                    {tab.desktopLabel}
                  </span>
                  <span className="md:hidden font-label text-label-md">{tab.mobileLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Desktop Global Primary Action + Theme Switch */}
        <div className="hidden md:flex items-center gap-gutter-sm shrink-0">
          <div className="hidden xl:flex flex-col items-end mr-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Última captura
              {indicadores && (
                <span
                  className={`ml-1.5 font-mono ${
                    indicadores.saudeEsp32 === 'offline'
                      ? 'text-light-error'
                      : indicadores.saudeEsp32 === 'atencao'
                        ? 'text-light-tertiary'
                        : 'text-light-secondary'
                  }`}
                >
                  ({indicadores.tempoDesdeUltimaLabel})
                </span>
              )}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              {latestRecord
                ? `${latestRecord.dateLabel} ${latestRecord.timeLabel}`
                : '--/--/---- --:--:--'}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenUsers}
            aria-label="Gerenciar usuários e conta"
            title={`Conectado como ${currentUser.nome} (${currentUser.cargo}) • Clique para cadastrar usuários ou sair`}
            className="inline-flex items-center gap-gutter-xs px-gutter-md h-10 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
          >
            <Icon name="manage_accounts" className="text-title-md text-light-secondary" />
            <span className="font-label text-label-md max-w-[96px] truncate">{firstName}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
            title={isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
          >
            <Icon name={isDark ? 'light_mode' : 'dark_mode'} className="text-title-md" />
          </button>

          <button
            type="button"
            onClick={onInspectNow}
            disabled={isInspecting}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-80"
          >
            <Icon
              name={isInspecting ? 'progress_activity' : inspectStatusText ? 'check' : 'sensors'}
              className={`text-title-lg ${isInspecting ? 'animate-spin' : ''}`}
            />
            <span className="text-label-lg font-label">
              {isInspecting
                ? inspectStatusText ?? 'Aguardando ESP32...'
                : inspectStatusText ?? 'Inspecionar Agora'}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Primary Action & Last Capture row */}
      <div className="flex md:hidden items-center justify-between gap-gutter-sm">
        <div className="flex flex-col">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Última captura{indicadores ? ` (${indicadores.tempoDesdeUltimaLabel})` : ''}
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
            {latestRecord ? `${latestRecord.shortDate} ${latestRecord.timeLabel}` : '--/-- --:--:--'}
          </span>
        </div>
        <button
          type="button"
          onClick={onInspectNow}
          disabled={isInspecting}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-2.5 rounded-full bg-light-primary text-light-on-primary font-label hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary transition-colors duration-state-change whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-80"
        >
          <Icon
            name={isInspecting ? 'progress_activity' : inspectStatusText ? 'check' : 'sensors'}
            className={`text-title-md ${isInspecting ? 'animate-spin' : ''}`}
          />
          <span className="text-label-md font-label">
            {isInspecting ? 'Aguardando...' : inspectStatusText ?? 'Inspecionar Agora'}
          </span>
        </button>
      </div>
    </>
  );
}
