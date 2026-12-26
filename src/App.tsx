import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { OverviewView } from './components/OverviewView';
import { AnalyticsView } from './components/AnalyticsView';
import { HistoryView } from './components/HistoryView';
import { MeasurementModal, TankParamsModal } from './components/MeasurementModal';
import { AuthScreen } from './components/AuthScreen';
import { UserManagementModal } from './components/UserManagementModal';
import { Icon } from './components/Icon';
import {
  DEFAULT_TANK_CONFIG,
  EventoAbastecimento,
  LeituraCalculada,
  SelectedDetailItem,
  TabId,
  TankConfig,
  calcularIndicadoresOperacionais,
  formatNumberBR,
  processarAbastecimentos,
  processarLeituras,
} from './data/telemetryData';
import {
  AuthSession,
  RawAbastecimento,
  RawLeitura,
  atualizarHorariosAgendados,
  carregarAbastecimentos,
  carregarLeituras,
  encerrarSessao,
  obterControleTanque,
  setAuthAccessToken,
  solicitarInspecaoRemota,
} from './services/supabase';

const STORAGE_CONFIG_KEY = 'dsa_diesel_tank_config_v3';
const STORAGE_THEME_KEY = 'dsa_diesel_theme_v1';

function loadTankConfig(): TankConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_TANK_CONFIG;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_TANK_CONFIG, ...parsed };
  } catch {
    return DEFAULT_TANK_CONFIG;
  }
}

function loadInitialDark(): boolean {
  try {
    return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
  } catch {
    return false;
  }
}

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [usersModalOpen, setUsersModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>('visao-geral');
  const [tankConfig, setTankConfig] = useState<TankConfig>(loadTankConfig);
  const [isDark, setIsDark] = useState<boolean>(loadInitialDark);

  const [rawLeituras, setRawLeituras] = useState<RawLeitura[]>([]);
  const [rawAbast, setRawAbast] = useState<RawAbastecimento[]>([]);
  const [horariosAgendados, setHorariosAgendados] = useState<string>('07:00,12:00,18:00');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [startDateIso, setStartDateIso] = useState<string>('');
  const [endDateIso, setEndDateIso] = useState<string>('');
  const [selectedOrigins, setSelectedOrigins] = useState<string[]>([]);
  const originsInitialized = useRef(false);

  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectStatusText, setInspectStatusText] = useState<string | null>(null);

  const [selectedDetail, setSelectedDetail] = useState<SelectedDetailItem | null>(null);
  const [paramsOpen, setParamsOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'warn' | 'err' } | null>(null);

  const showToast = useCallback((msg: string, kind: 'ok' | 'warn' | 'err' = 'ok') => {
    setToast({ msg, kind });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3500);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(tankConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [tankConfig]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage quota errors
    }
  }, [isDark]);

  const fetchAllData = useCallback(async (initial = false) => {
    if (initial) setIsLoading(true);
    else setIsRefreshing(true);
    setErrorMsg(null);

    try {
      const [leiturasData, abastData, ctrlData] = await Promise.all([
        carregarLeituras(2000),
        carregarAbastecimentos(500),
        obterControleTanque(),
      ]);

      setRawLeituras(leiturasData);
      setRawAbast(abastData);
      setHorariosAgendados(ctrlData.horarios_agendados);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao conectar com o Supabase.';
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const isAuthenticated = authSession !== null;

  const handleAuthenticated = useCallback(
    (session: AuthSession) => {
      setAuthAccessToken(session.accessToken);
      setAuthSession(session);
      showToast(`Bem-vindo, ${session.user.nome}!`);
    },
    [showToast]
  );

  const handleLogout = useCallback(async () => {
    setUsersModalOpen(false);
    setParamsOpen(false);
    setSelectedDetail(null);
    await encerrarSessao();
    setAuthSession(null);
    setRawLeituras([]);
    setRawAbast([]);
    setStartDateIso('');
    setEndDateIso('');
    originsInitialized.current = false;
  }, []);

  // Initial load + background refresh every 30s only when authenticated
  useEffect(() => {
    if (!isAuthenticated) return;
    fetchAllData(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchAllData(false);
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, [fetchAllData, isAuthenticated]);

  // Process raw rows using exact Streamlit formulas & current tankConfig
  const { leituras, capacidadeTotalL } = useMemo(
    () => processarLeituras(rawLeituras, tankConfig),
    [rawLeituras, tankConfig]
  );

  const abastecimentos = useMemo(() => processarAbastecimentos(rawAbast), [rawAbast]);

  // Determine available date bounds & origins dynamically from real Supabase data
  const { minDateIso, maxDateIso, availableOrigins } = useMemo(() => {
    if (leituras.length === 0) {
      return { minDateIso: null, maxDateIso: null, availableOrigins: [] as string[] };
    }
    const dates = leituras.map((l) => l.dataIso).sort();
    const origins = Array.from(new Set(leituras.map((l) => l.origem))).sort();
    return {
      minDateIso: dates[0],
      maxDateIso: dates[dates.length - 1],
      availableOrigins: origins,
    };
  }, [leituras]);

  // Initialize date bounds & origins once real data arrives
  useEffect(() => {
    if (minDateIso && maxDateIso && !startDateIso && !endDateIso) {
      setStartDateIso(minDateIso);
      setEndDateIso(maxDateIso);
    }
  }, [minDateIso, maxDateIso, startDateIso, endDateIso]);

  useEffect(() => {
    if (availableOrigins.length > 0 && !originsInitialized.current) {
      setSelectedOrigins(availableOrigins);
      originsInitialized.current = true;
    }
  }, [availableOrigins]);

  const filteredReadings = useMemo(() => {
    return leituras.filter((r) => {
      if (startDateIso && r.dataIso < startDateIso) return false;
      if (endDateIso && r.dataIso > endDateIso) return false;
      if (originsInitialized.current && !selectedOrigins.includes(r.origem)) return false;
      return true;
    });
  }, [leituras, startDateIso, endDateIso, selectedOrigins]);

  const filteredEvents = useMemo(() => {
    return abastecimentos.filter((e) => {
      if (startDateIso && e.dataIso < startDateIso) return false;
      if (endDateIso && e.dataIso > endDateIso) return false;
      return true;
    });
  }, [abastecimentos, startDateIso, endDateIso]);

  const latestRecord =
    filteredReadings.length > 0
      ? filteredReadings[filteredReadings.length - 1]
      : leituras.length > 0
        ? leituras[leituras.length - 1]
        : null;

  const indicadores = useMemo(() => {
    if (!latestRecord) return null;
    return calcularIndicadoresOperacionais(
      filteredReadings,
      filteredEvents,
      latestRecord,
      tankConfig,
      capacidadeTotalL
    );
  }, [filteredReadings, filteredEvents, latestRecord, tankConfig, capacidadeTotalL]);

  const handleToggleOrigin = (origin: string) => {
    setSelectedOrigins((prev) =>
      prev.includes(origin) ? prev.filter((o) => o !== origin) : [...prev, origin]
    );
  };

  // Real ESP32 remote inspection command + 18s polling flow (exact match to Streamlit!)
  const handleInspectNow = async () => {
    if (isInspecting) return;
    setIsInspecting(true);
    setInspectStatusText('Enviando ao ESP32...');

    try {
      const antes = await carregarLeituras(5);
      const ultimoIdAntes =
        antes.length > 0 ? Math.max(...antes.map((r) => Number(r.id) || 0)) : 0;

      const ok = await solicitarInspecaoRemota();
      if (!ok) {
        showToast('Falha ao enviar comando ao Supabase.', 'err');
        setInspectStatusText(null);
        setIsInspecting(false);
        return;
      }

      setInspectStatusText('Aguardando leitura...');
      let chegou = false;

      for (let i = 0; i < 18; i++) {
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
        const check = await carregarLeituras(5);
        const maxId = check.length > 0 ? Math.max(...check.map((r) => Number(r.id) || 0)) : 0;
        if (maxId > ultimoIdAntes) {
          chegou = true;
          break;
        }
        const ctrlAtual = await obterControleTanque();
        if (!ctrlAtual.inspecionar_agora) {
          break;
        }
      }

      await fetchAllData(false);

      if (chegou) {
        showToast('Nova leitura recebida e gravada no Supabase!', 'ok');
        setInspectStatusText('Leitura Recebida');
        window.setTimeout(() => setInspectStatusText(null), 2200);
      } else {
        showToast(
          'ESP32 não retornou nova leitura em 18s. Confira o Wi-Fi ou sensor.',
          'warn'
        );
        setInspectStatusText(null);
      }
    } catch {
      showToast('Erro durante a inspeção remota.', 'err');
      setInspectStatusText(null);
    } finally {
      setIsInspecting(false);
    }
  };

  const handleSaveParams = async (next: TankConfig, nextHorarios: string) => {
    setTankConfig(next);
    const cleanedHorarios = nextHorarios
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(',');

    if (cleanedHorarios && cleanedHorarios !== horariosAgendados) {
      const ok = await atualizarHorariosAgendados(cleanedHorarios);
      if (ok) {
        setHorariosAgendados(cleanedHorarios);
        showToast('Parâmetros e horários agendados salvos no Supabase!');
      } else {
        showToast(
          'Parâmetros salvos localmente, mas não foi possível atualizar horários no Supabase.',
          'warn'
        );
      }
      return;
    }

    showToast('Parâmetros do tanque atualizados.');
  };

  const handleExportEventsCsv = (rows: EventoAbastecimento[]) => {
    const header = [
      'data_evento',
      'hora_inicio',
      'hora_fim',
      'duracao_segundos',
      'tipo_evento',
      'volume_inicial_l',
      'volume_final_l',
      'volume_movimentado_l',
      'volume_20c_movimentado_l',
      'temperatura_c',
      'origem',
    ];
    const lines = [
      header.join(','),
      ...rows.map((e) =>
        [
          e.dataEvento ?? e.dateLabel,
          e.horaInicio ?? e.timeLabel,
          e.horaFim ?? '',
          e.duracaoSegundos,
          `"${e.tipoEvento.replace(/"/g, '""')}"`,
          e.volumeInicialL ?? '',
          e.volumeFinalL ?? '',
          e.volumeMovimentadoL,
          e.volume20CMovimentadoL ?? '',
          e.temperaturaC ?? '',
          `"${e.origem.replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `abastecimentos_tanque_${startDateIso}_${endDateIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exportados ${rows.length} abastecimentos em CSV.`);
  };

  const handleExportReadingsCsv = (rows: LeituraCalculada[]) => {
    const header = [
      'Data/Hora (BR)',
      'Origem',
      'Temperatura (°C)',
      'Distância (cm)',
      'Lâmina Sensor (cm)',
      'Lâmina Régua (cm)',
      'Volume Real (L)',
      'Volume 20°C (L)',
      'Nível (%)',
    ];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          `${r.dateLabel} ${r.timeLabel}`,
          `"${r.origem.replace(/"/g, '""')}"`,
          r.temperaturaC ?? '',
          r.distanciaCm ?? '',
          r.alturaCalcCm.toFixed(1),
          r.laminaVisitaCm.toFixed(1),
          r.volumeCalcL.toFixed(1),
          r.volume20CCalc !== null ? r.volume20CCalc.toFixed(1) : '',
          r.percentualCalc.toFixed(1),
        ].join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `telemetria_diesel_${startDateIso}_${endDateIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exportadas ${rows.length} leituras em CSV.`);
  };

  if (!authSession) {
    return (
      <AuthScreen
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-md md:py-gutter-lg gap-gutter-md md:gap-gutter-lg">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        latestRecord={latestRecord}
        indicadores={indicadores}
        tankConfig={tankConfig}
        capacidadeTotalL={capacidadeTotalL}
        isInspecting={isInspecting}
        inspectStatusText={inspectStatusText}
        onInspectNow={handleInspectNow}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        currentUser={authSession.user}
        onOpenUsers={() => setUsersModalOpen(true)}
      />

      <div className="block">
        <FilterBar
          activeTab={activeTab}
          minDateIso={minDateIso}
          maxDateIso={maxDateIso}
          startDateIso={startDateIso}
          endDateIso={endDateIso}
          onDateRangeChange={(s, e) => {
            setStartDateIso(s);
            setEndDateIso(e);
          }}
          availableOrigins={availableOrigins}
          selectedOrigins={selectedOrigins}
          onToggleOrigin={handleToggleOrigin}
          filteredCount={filteredReadings.length}
          horariosAgendados={horariosAgendados}
          tankConfig={tankConfig}
          isRefreshing={isRefreshing}
          onRefresh={() => fetchAllData(false)}
          onOpenSettings={() => setParamsOpen(true)}
        />
      </div>

      {/* Loading / Error / Empty states */}
      {isLoading ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col items-center justify-center gap-gutter-md min-h-[320px]">
          <Icon name="progress_activity" className="text-display-lg text-light-secondary animate-spin" />
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Carregando leituras reais do Supabase...
          </p>
        </div>
      ) : errorMsg ? (
        <div className="bg-light-error-container border border-light-error rounded-lg p-gutter-xl flex flex-col items-center justify-center gap-gutter-md text-center">
          <Icon name="cloud_off" className="text-display-lg text-light-error" />
          <p className="font-body text-body-lg text-light-on-error-container">{errorMsg}</p>
          <button
            type="button"
            onClick={() => fetchAllData(true)}
            className="px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            Tentar Novamente
          </button>
        </div>
      ) : !latestRecord ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col items-center justify-center gap-gutter-md text-center">
          <Icon name="propane_tank" className="text-display-lg text-light-outline" />
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Ainda não há leituras registradas na tabela leituras_nivel_agua.
          </p>
        </div>
      ) : (
        <>
          {filteredReadings.length === 0 && (
            <div className="bg-light-tertiary-container text-light-on-tertiary-container rounded-md px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md">
              <span className="font-label text-label-md">
                Nenhuma leitura encontrada para o filtro selecionado. Mostrando a última leitura disponível ({formatNumberBR(Math.round(latestRecord.volumeCalcL))} L).
              </span>
              <button
                type="button"
                onClick={() => {
                  if (minDateIso && maxDateIso) {
                    setStartDateIso(minDateIso);
                    setEndDateIso(maxDateIso);
                  }
                  setSelectedOrigins(availableOrigins);
                }}
                className="font-label text-label-md underline whitespace-nowrap cursor-pointer"
              >
                Limpar filtros
              </button>
            </div>
          )}

          {activeTab === 'visao-geral' && indicadores && (
            <OverviewView
              latestRecord={latestRecord}
              filteredReadings={filteredReadings}
              filteredEvents={filteredEvents}
              indicadores={indicadores}
              tankConfig={tankConfig}
              capacidadeTotalL={capacidadeTotalL}
              isDark={isDark}
              onNavigate={setActiveTab}
              onSelectDetail={setSelectedDetail}
              onEditCalibration={() => setParamsOpen(true)}
              onChangeBocalCm={(alturaBocalCm) =>
                setTankConfig((prev) => ({ ...prev, alturaBocalCm }))
              }
            />
          )}

          {activeTab === 'analises' && (
            <AnalyticsView
              latestRecord={latestRecord}
              filteredReadings={filteredReadings}
              filteredEvents={filteredEvents}
              tankConfig={tankConfig}
              capacidadeTotalL={capacidadeTotalL}
              isDark={isDark}
              onSelectDetail={setSelectedDetail}
            />
          )}

          {activeTab === 'historico' && (
            <HistoryView
              filteredReadings={filteredReadings}
              filteredEvents={filteredEvents}
              onSelectDetail={setSelectedDetail}
              onExportEventsCsv={handleExportEventsCsv}
              onExportReadingsCsv={handleExportReadingsCsv}
            />
          )}
        </>
      )}

      {/* Modals */}
      <MeasurementModal item={selectedDetail} onClose={() => setSelectedDetail(null)} />
      <TankParamsModal
        open={paramsOpen}
        config={tankConfig}
        horariosAgendados={horariosAgendados}
        onSave={handleSaveParams}
        onClose={() => setParamsOpen(false)}
      />
      <UserManagementModal
        open={usersModalOpen}
        currentUser={authSession.user}
        onClose={() => setUsersModalOpen(false)}
        onLogout={handleLogout}
        onNotify={showToast}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full shadow-lg font-label text-label-md max-w-[92vw] ${
            toast.kind === 'err'
              ? 'bg-light-error text-light-on-error'
              : toast.kind === 'warn'
                ? 'bg-light-tertiary text-light-on-tertiary'
                : 'bg-light-inverse-surface text-light-inverse-on-surface'
          }`}
        >
          <Icon
            name={
              toast.kind === 'err'
                ? 'error'
                : toast.kind === 'warn'
                  ? 'warning'
                  : 'check_circle'
            }
            className="text-title-md shrink-0"
          />
          <span className="truncate">{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
