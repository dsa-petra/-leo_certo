import { useMemo, useState } from 'react';
import { Icon } from './Icon';
import { TankDigitalTwin } from './TankDigitalTwin';
import {
  EventoAbastecimento,
  IndicadoresOperacionais,
  LeituraCalculada,
  SelectedDetailItem,
  TabId,
  TankConfig,
  calcularVazaoEventoLMin,
  formatNumberBR,
  formatSignedBR,
} from '../data/telemetryData';

interface OverviewViewProps {
  latestRecord: LeituraCalculada;
  filteredReadings: LeituraCalculada[];
  filteredEvents: EventoAbastecimento[];
  indicadores: IndicadoresOperacionais;
  tankConfig: TankConfig;
  capacidadeTotalL: number;
  isDark: boolean;
  onNavigate: (tab: TabId) => void;
  onSelectDetail: (item: SelectedDetailItem) => void;
  onEditCalibration: () => void;
  onChangeBocalCm: (alturaBocalCm: number) => void;
}

export function OverviewView({
  latestRecord,
  filteredReadings,
  filteredEvents,
  indicadores,
  tankConfig,
  capacidadeTotalL,
  isDark,
  onNavigate,
  onSelectDetail,
  onEditCalibration,
  onChangeBocalCm,
}: OverviewViewProps) {
  const [hoveredPoint, setHoveredPoint] = useState<LeituraCalculada | null>(null);
  const [hoveredEvent, setHoveredEvent] = useState<EventoAbastecimento | null>(null);

  const totalIn = filteredEvents
    .filter((e) => e.volumeMovimentadoL > 0)
    .reduce((acc, e) => acc + e.volumeMovimentadoL, 0);
  const totalOut = filteredEvents
    .filter((e) => e.volumeMovimentadoL < 0)
    .reduce((acc, e) => acc + Math.abs(e.volumeMovimentadoL), 0);
  const totalMoved = totalIn + totalOut;

  // Dynamic sparkline computation with threshold lines and event markers
  const sparkData = useMemo(() => {
    const src = filteredReadings;
    if (src.length === 0) return null;

    const step = Math.max(1, Math.ceil(src.length / 60));
    const sampled = src.filter((_, i) => i % step === 0 || i === src.length - 1);

    const vols = sampled.flatMap((r) =>
      r.volume20CCalc !== null ? [r.volumeCalcL, r.volume20CCalc] : [r.volumeCalcL]
    );
    const rawMin = Math.min(...vols);
    const rawMax = Math.max(...vols);
    const pad = Math.max(200, (rawMax - rawMin) * 0.12);
    const yMin = Math.max(0, rawMin - pad);
    const yMax = rawMax + pad;
    const span = Math.max(1, yMax - yMin);

    const x0 = 45;
    const x1 = 440;
    const yTop = 20;
    const yBot = 136;

    const tMin = sampled[0].timestampMs;
    const tMax = sampled[sampled.length - 1].timestampMs;
    const tSpan = Math.max(1, tMax - tMin);

    const coords = sampled.map((r, i) => {
      const t = sampled.length === 1 ? 0.5 : i / (sampled.length - 1);
      const x = x0 + t * (x1 - x0);
      const yReal = yBot - ((r.volumeCalcL - yMin) / span) * (yBot - yTop);
      const y20 =
        r.volume20CCalc !== null
          ? yBot - ((r.volume20CCalc - yMin) / span) * (yBot - yTop)
          : null;
      return { x, yReal, y20, r };
    });

    const realPath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.yReal.toFixed(1)}`)
      .join(' ');
    const areaPath = `${realPath} L ${coords[coords.length - 1].x.toFixed(1)} 150 L ${coords[0].x.toFixed(1)} 150 Z`;

    const v20Coords = coords.filter((c) => c.y20 !== null);
    const v20Path =
      v20Coords.length > 1
        ? v20Coords
            .map(
              (c, i) =>
                `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${(c.y20 as number).toFixed(1)}`
            )
            .join(' ')
        : null;

    // Threshold horizontal lines (only if within visible Y range)
    const normalVolL = (tankConfig.gatilhoVerde / 100) * capacidadeTotalL;
    const warnVolL = (tankConfig.gatilhoAmarelo / 100) * capacidadeTotalL;
    const normalY =
      normalVolL >= yMin && normalVolL <= yMax
        ? yBot - ((normalVolL - yMin) / span) * (yBot - yTop)
        : null;
    const warnY =
      warnVolL >= yMin && warnVolL <= yMax
        ? yBot - ((warnVolL - yMin) / span) * (yBot - yTop)
        : null;

    // Event markers mapped onto the curve
    const eventMarkers = filteredEvents
      .filter((e) => e.timestampMs >= tMin && e.timestampMs <= tMax)
      .slice(0, 14)
      .map((evt) => {
        const ratio = (evt.timestampMs - tMin) / tSpan;
        const x = x0 + ratio * (x1 - x0);
        const vol = evt.volumeFinalL ?? latestRecord.volumeCalcL;
        const y = Math.max(
          yTop + 4,
          Math.min(yBot - 4, yBot - ((vol - yMin) / span) * (yBot - yTop))
        );
        return { x, y, evt };
      });

    const yTicks = [yMax, (yMax + yMin) / 2, yMin].map((val, idx) => ({
      y: yTop + idx * ((yBot - yTop) / 2),
      label: `${(val / 1000).toFixed(1).replace('.', ',')}k`,
    }));

    const xTickIndices =
      sampled.length <= 2
        ? [0, sampled.length - 1]
        : [
            0,
            Math.floor((sampled.length - 1) / 3),
            Math.floor(((sampled.length - 1) * 2) / 3),
            sampled.length - 1,
          ];
    const uniqueXIdx = Array.from(new Set(xTickIndices));
    const xTicks = uniqueXIdx.map((i) => ({ x: coords[i].x, label: coords[i].r.shortDate }));

    return {
      coords,
      realPath,
      areaPath,
      v20Path,
      normalY,
      warnY,
      eventMarkers,
      yTicks,
      xTicks,
    };
  }, [filteredReadings, filteredEvents, tankConfig, capacidadeTotalL, latestRecord.volumeCalcL]);

  const dateSpanLabel =
    filteredReadings.length > 0
      ? `${filteredReadings[0].shortDate} – ${filteredReadings[filteredReadings.length - 1].shortDate}`
      : '';

  const gridStroke = isDark ? '#1F3959' : '#DCE4EE';
  const labelFill = isDark ? '#9CB2C9' : '#3E4F63';
  const dieselStroke = isDark ? '#F2B552' : '#B87209';
  const primaryStroke = isDark ? '#5CBDF0' : '#0B2542';
  const secondaryStroke = isDark ? '#7DD3FC' : '#13679A';
  const errorStroke = isDark ? '#FF9E99' : '#BA1A1A';
  const dotOutline = isDark ? '#0B1D33' : '#FFFFFF';

  return (
    <main className="flex flex-col gap-gutter-md md:gap-gutter-lg">
      {/* HERO: Full-Width Tank Digital Twin + Integrated Live Stats */}
      <section
        aria-label="Gêmeo Digital do Tanque"
        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md md:gap-gutter-lg items-stretch"
      >
        <TankDigitalTwin
          record={latestRecord}
          tankConfig={tankConfig}
          capacidadeTotalL={capacidadeTotalL}
          isDark={isDark}
          onEditCalibration={onEditCalibration}
          onChangeBocalCm={onChangeBocalCm}
        />

        {/* Desktop Integrated Live Stats Column (4 cols) */}
        <div className="hidden md:grid lg:col-span-4 grid-cols-1 gap-gutter-md items-stretch">
          {/* KPI 1: Espaço Livre */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
                Espaço Livre no Tanque
              </h3>
              <Icon name="space_bar" className="text-title-lg text-light-secondary" />
            </header>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {formatNumberBR(Math.round(latestRecord.espacoLivreL))} L
              </span>
              <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                Vazio:{' '}
                {latestRecord.distanciaCm !== null
                  ? `${formatNumberBR(latestRecord.distanciaCm, 1)} cm`
                  : '—'}
              </span>
            </div>
          </article>

          {/* KPI 2: Temperatura & Volume 20°C */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
                Temperatura &amp; Vol. 20 °C
              </h3>
              <Icon name="thermostat" className="text-title-lg text-light-tertiary" />
            </header>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {latestRecord.temperaturaC !== null
                  ? `${formatNumberBR(latestRecord.temperaturaC, 1)} °C`
                  : '-- °C'}
              </span>
              <span className="font-mono text-mono-md text-light-secondary tabular-nums">
                {latestRecord.volume20CCalc !== null
                  ? `${formatNumberBR(Math.round(latestRecord.volume20CCalc))} L (${formatSignedBR(
                      latestRecord.desvioTermicoL,
                      1
                    )} L)`
                  : 'Aguardando DS18B20'}
              </span>
            </div>
          </article>

          {/* KPI 3: Movimentações (> 20s) */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-sm">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
                Abastecimentos (&gt; 20s)
              </h3>
              <Icon name="swap_vert" className="text-title-lg text-light-primary" />
            </header>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {filteredEvents.length} {filteredEvents.length === 1 ? 'evento' : 'eventos'}
              </span>
              <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                {formatNumberBR(Math.round(totalMoved))} L mov.
              </span>
            </div>
          </article>
        </div>

        {/* Mobile Compact 2-Col KPI Grid */}
        <div className="grid md:hidden grid-cols-2 gap-gutter-md items-stretch">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Espaço Livre
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {formatNumberBR(Math.round(latestRecord.espacoLivreL))} L
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {latestRecord.distanciaCm !== null
                ? `${formatNumberBR(latestRecord.distanciaCm, 1)} cm vazio`
                : '—'}
            </span>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Temperatura
            </span>
            <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
              {latestRecord.temperaturaC !== null
                ? `${formatNumberBR(latestRecord.temperaturaC, 1)} °C`
                : '-- °C'}
            </span>
            <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
              {latestRecord.volume20CCalc !== null
                ? `20°C: ${formatNumberBR(Math.round(latestRecord.volume20CCalc))} L`
                : 'Sem DS18B20'}
            </span>
          </article>
        </div>
      </section>

      {/* OPERATIONAL INTELLIGENCE STRIP (Autonomia, Consumo, Vazão, Reconciliação V20) */}
      <section
        aria-label="Indicadores operacionais"
        className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Autonomia Estimada
            </span>
            <Icon name="schedule" className="text-body-md text-light-primary" />
          </div>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {indicadores.autonomiaAteAtencaoDias !== null
              ? `${formatNumberBR(indicadores.autonomiaAteAtencaoDias, 1)} dias`
              : '—'}
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {indicadores.dataEstimadaCompra
              ? `Repor até ${indicadores.dataEstimadaCompra} (${tankConfig.gatilhoAmarelo}%)`
              : 'Sem saídas no período'}
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Consumo Médio / Dia
            </span>
            <Icon name="local_gas_station" className="text-body-md text-light-tertiary" />
          </div>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {indicadores.consumoMedioDiarioL !== null
              ? `${formatNumberBR(Math.round(indicadores.consumoMedioDiarioL))} L/dia`
              : '—'}
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {indicadores.autonomiaTotalDias !== null
              ? `Total até zerar: ${formatNumberBR(indicadores.autonomiaTotalDias, 1)} dias`
              : 'Aguardando histórico'}
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Vazão Média Bomba
            </span>
            <Icon name="speed" className="text-body-md text-light-secondary" />
          </div>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {indicadores.vazaoMediaSaidaLMin !== null
              ? `${formatNumberBR(indicadores.vazaoMediaSaidaLMin, 0)} L/min`
              : '—'}
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {indicadores.vazaoMediaEntradaLMin !== null
              ? `Descarga: ${formatNumberBR(indicadores.vazaoMediaEntradaLMin, 0)} L/min`
              : 'Saída para frota'}
          </span>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Balanço 20 °C / ESP32
            </span>
            <Icon
              name={indicadores.saudeEsp32 === 'offline' ? 'wifi_off' : 'verified'}
              className={`text-body-md ${
                indicadores.saudeEsp32 === 'offline'
                  ? 'text-light-error'
                  : indicadores.saudeEsp32 === 'atencao'
                    ? 'text-light-tertiary'
                    : 'text-light-secondary'
              }`}
            />
          </div>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {indicadores.reconciliacaoV20L !== null
              ? `${formatSignedBR(indicadores.reconciliacaoV20L, 0)} L`
              : '—'}
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            ESP32: {indicadores.tempoDesdeUltimaLabel}
          </span>
        </article>
      </section>

      {/* LOWER 2-COLUMN GRID: Evolution Sparkline + Confirmed Fueling Events */}
      <section
        aria-label="Evolução e Abastecimentos"
        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md md:gap-gutter-lg items-stretch"
      >
        {/* Left: Volume & Temperature Evolution */}
        <article className="hidden md:flex lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Evolução do Volume
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Volume Real, 20 °C e marcadores ({dateSpanLabel})
              </p>
            </div>
            <div className="flex items-center gap-gutter-md shrink-0">
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-light-tertiary" />
                <span className="font-label text-label-sm text-light-on-surface-variant">Diesel</span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="w-2.5 h-2.5 rounded-full bg-light-secondary" />
                <span className="font-label text-label-sm text-light-on-surface-variant">20 °C</span>
              </span>
            </div>
          </header>

          {/* Interactive Dynamic SVG Area/Line Sparkline */}
          <div className="w-full py-gutter-sm relative">
            {sparkData ? (
              <svg
                viewBox="0 0 460 180"
                className="w-full h-auto"
                role="img"
                aria-label="Gráfico de evolução do volume de diesel com linhas de gatilho e eventos"
              >
                <defs>
                  <linearGradient id="vol-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={dieselStroke} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={dieselStroke} stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {sparkData.yTicks.map((tk, i) => (
                  <g key={i}>
                    <line x1="42" y1={tk.y} x2="445" y2={tk.y} stroke={gridStroke} strokeWidth="1" />
                    <text
                      x="2"
                      y={tk.y + 4}
                      fill={labelFill}
                      fontFamily="Space Mono, monospace"
                      fontSize="10"
                    >
                      {tk.label}
                    </text>
                  </g>
                ))}

                {/* Threshold dashed lines */}
                {sparkData.normalY !== null && (
                  <line
                    x1="42"
                    y1={sparkData.normalY}
                    x2="445"
                    y2={sparkData.normalY}
                    stroke={secondaryStroke}
                    strokeOpacity="0.55"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                )}
                {sparkData.warnY !== null && (
                  <line
                    x1="42"
                    y1={sparkData.warnY}
                    x2="445"
                    y2={sparkData.warnY}
                    stroke={dieselStroke}
                    strokeOpacity="0.75"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                )}

                <path d={sparkData.areaPath} fill="url(#vol-area)" />
                <path
                  d={sparkData.realPath}
                  fill="none"
                  stroke={dieselStroke}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {sparkData.v20Path && (
                  <path
                    d={sparkData.v20Path}
                    fill="none"
                    stroke={secondaryStroke}
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                )}

                {/* Event markers (+ Descarga / - Abastecimento) */}
                {sparkData.eventMarkers.map(({ x, y, evt }) => {
                  const isEntry = evt.volumeMovimentadoL > 0;
                  return (
                    <g
                      key={evt.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredEvent(evt)}
                      onMouseLeave={() => setHoveredEvent(null)}
                      onClick={() => onSelectDetail({ kind: 'evento', data: evt })}
                    >
                      <circle cx={x} cy={y} r="9" fill="transparent" />
                      <circle
                        cx={x}
                        cy={y}
                        r="4"
                        fill={isEntry ? primaryStroke : errorStroke}
                        stroke={dotOutline}
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}

                {sparkData.coords.map((pt, idx) => {
                  const isLast = idx === sparkData.coords.length - 1;
                  const isHovered = hoveredPoint?.id === pt.r.id;
                  return (
                    <g
                      key={pt.r.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredPoint(pt.r)}
                      onMouseLeave={() => setHoveredPoint(null)}
                      onClick={() => onSelectDetail({ kind: 'leitura', data: pt.r })}
                    >
                      <circle cx={pt.x} cy={pt.yReal} r="8" fill="transparent" />
                      {(isLast || isHovered) && (
                        <circle
                          cx={pt.x}
                          cy={pt.yReal}
                          r={isHovered ? 6 : 5}
                          fill={dieselStroke}
                          stroke={dotOutline}
                          strokeWidth="2"
                        />
                      )}
                    </g>
                  );
                })}
                <g fill={labelFill} fontFamily="Space Mono, monospace" fontSize="10">
                  {sparkData.xTicks.map((tk, i) => (
                    <text
                      key={i}
                      x={tk.x}
                      y="168"
                      textAnchor={
                        i === 0 ? 'start' : i === sparkData.xTicks.length - 1 ? 'end' : 'middle'
                      }
                    >
                      {tk.label}
                    </text>
                  ))}
                </g>
              </svg>
            ) : null}

            {(hoveredEvent || hoveredPoint) && (
              <div className="absolute top-0 right-0 px-gutter-sm py-gutter-xs rounded-md bg-light-inverse-surface text-light-inverse-on-surface font-mono text-mono-sm tabular-nums pointer-events-none shadow-sm">
                {hoveredEvent ? (
                  <>
                    <div>
                      {hoveredEvent.shortDate} {hoveredEvent.shortTime} • {hoveredEvent.tipoEvento}
                    </div>
                    <div>
                      {formatSignedBR(hoveredEvent.volumeMovimentadoL, 1)} L ({hoveredEvent.duracaoLabel})
                    </div>
                  </>
                ) : hoveredPoint ? (
                  <>
                    <div>
                      {hoveredPoint.shortDate} {hoveredPoint.shortTime}
                    </div>
                    <div>
                      Real: {formatNumberBR(Math.round(hoveredPoint.volumeCalcL))} L
                      {hoveredPoint.volume20CCalc !== null
                        ? ` • 20°C: ${formatNumberBR(Math.round(hoveredPoint.volume20CCalc))} L`
                        : ''}
                    </div>
                  </>
                ) : null}
              </div>
            )}
          </div>

          <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
              {latestRecord.desvioTermicoL !== null
                ? `Desvio térmico atual: ${formatSignedBR(latestRecord.desvioTermicoL, 1)} L`
                : 'Aguardando leitura térmica'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('analises')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high transition-colors duration-state-change whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
            >
              <span className="font-label text-label-md">Abrir Análises</span>
              <Icon name="arrow_forward" className="text-body-md" />
            </button>
          </footer>
        </article>

        {/* Right: Confirmed Fueling Events (> 20s) */}
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md">
          {/* Desktop Card Header */}
          <header className="hidden md:flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Últimos Abastecimentos Confirmados
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Movimentações sustentadas (&gt; 20s) no período selecionado
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container text-light-on-error-container whitespace-nowrap">
                <Icon name="arrow_upward" className="text-label-md" />
                <span className="font-label text-label-md tabular-nums">
                  Saída: {formatNumberBR(totalOut, 1)} L
                </span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container whitespace-nowrap">
                <Icon name="arrow_downward" className="text-label-md" />
                <span className="font-label text-label-md tabular-nums">
                  Entrada: {formatNumberBR(totalIn, 1)} L
                </span>
              </span>
            </div>
          </header>

          {/* Mobile Card Header */}
          <div className="flex md:hidden flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Abastecimentos (&gt; 20s)
                </h2>
                <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  {filteredEvents.length} eventos • {dateSpanLabel}
                </span>
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-mono text-mono-sm tabular-nums">
                {formatNumberBR(Math.round(totalMoved))} L
              </span>
            </header>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-error-container text-light-on-error-container">
                <span className="font-label text-label-sm tabular-nums">
                  Saída: {formatNumberBR(totalOut, 1)} L
                </span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container">
                <span className="font-label text-label-sm tabular-nums">
                  Entrada: {formatNumberBR(totalIn, 1)} L
                </span>
              </span>
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="border border-dashed border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <Icon name="local_shipping" className="text-headline-lg text-light-outline" />
              <p className="font-body text-body-md text-light-on-surface-variant">
                Nenhum abastecimento confirmado neste período. Oscilações rápidas em até 20s são
                filtradas automaticamente como vibração.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Clean Scannable Table */}
              <div className="hidden md:block w-full overflow-x-auto border border-light-outline-variant rounded-md">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-gutter-md py-gutter-sm">
                        <span className="font-label text-label-md text-light-on-surface-variant">
                          Data / Horário
                        </span>
                      </th>
                      <th scope="col" className="px-gutter-md py-gutter-sm">
                        <span className="font-label text-label-md text-light-on-surface-variant">
                          Operação
                        </span>
                      </th>
                      <th scope="col" className="px-gutter-md py-gutter-sm">
                        <span className="font-label text-label-md text-light-on-surface-variant">
                          Duração / Vazão
                        </span>
                      </th>
                      <th scope="col" className="px-gutter-md py-gutter-sm text-right">
                        <span className="font-label text-label-md text-light-on-surface-variant">
                          Volume
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {filteredEvents.slice(0, 4).map((evt) => {
                      const isEntry = evt.volumeMovimentadoL > 0;
                      const vazao = calcularVazaoEventoLMin(evt);
                      return (
                        <tr
                          key={evt.id}
                          onClick={() => onSelectDetail({ kind: 'evento', data: evt })}
                          className="hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer"
                        >
                          <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                            <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                              {evt.shortDate} {evt.shortTime}
                            </span>
                          </td>
                          <td className="px-gutter-md py-gutter-md">
                            <span
                              className={`inline-flex items-center gap-gutter-xs ${
                                isEntry ? 'text-light-primary' : 'text-light-error'
                              }`}
                            >
                              <Icon
                                name={isEntry ? 'local_shipping' : 'local_gas_station'}
                                className="text-body-md"
                              />
                              <span className="font-body text-body-md font-medium">
                                {evt.tipoEvento}
                              </span>
                            </span>
                          </td>
                          <td className="px-gutter-md py-gutter-md whitespace-nowrap">
                            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                              {evt.duracaoLabel}
                              {vazao ? ` • ${formatNumberBR(vazao, 0)} L/m` : ''}
                            </span>
                          </td>
                          <td className="px-gutter-md py-gutter-md text-right whitespace-nowrap">
                            <span
                              className={`font-mono text-mono-md font-bold tabular-nums ${
                                isEntry ? 'text-light-primary' : 'text-light-error'
                              }`}
                            >
                              {formatSignedBR(evt.volumeMovimentadoL, 1)} L
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile List */}
              <ul className="md:hidden divide-y divide-light-outline-variant">
                {filteredEvents.slice(0, 3).map((evt) => {
                  const isEntry = evt.volumeMovimentadoL > 0;
                  const vazao = calcularVazaoEventoLMin(evt);
                  return (
                    <li key={evt.id}>
                      <button
                        type="button"
                        onClick={() => onSelectDetail({ kind: 'evento', data: evt })}
                        className="w-full py-gutter-sm flex items-center justify-between gap-gutter-sm text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <Icon
                            name={isEntry ? 'local_shipping' : 'local_gas_station'}
                            className={`text-title-md shrink-0 ${
                              isEntry ? 'text-light-primary' : 'text-light-error'
                            }`}
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-body text-body-md font-medium text-light-on-surface truncate">
                              {evt.tipoEvento}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                              {evt.shortDate} {evt.shortTime} • {evt.duracaoLabel}
                              {vazao ? ` • ${formatNumberBR(vazao, 0)} L/m` : ''}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`font-mono text-mono-md font-bold tabular-nums shrink-0 ${
                            isEntry ? 'text-light-primary' : 'text-light-error'
                          }`}
                        >
                          {formatSignedBR(evt.volumeMovimentadoL, 1)} L
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          <footer className="pt-gutter-sm border-t md:border-t-0 border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="hidden md:inline font-body text-body-md text-light-on-surface-variant">
              Mostrando {Math.min(4, filteredEvents.length)} de {filteredEvents.length} eventos
              confirmados
            </span>
            <span className="md:hidden font-label text-label-sm text-light-on-surface-variant">
              Mostrando {Math.min(3, filteredEvents.length)} de {filteredEvents.length}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('historico')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs md:py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high transition-colors duration-state-change whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
            >
              <span className="hidden md:inline font-label text-label-md">
                Ver Histórico Completo
              </span>
              <span className="md:hidden font-label text-label-md">Ver Histórico</span>
              <Icon name="arrow_forward" className="text-body-md" />
            </button>
          </footer>
        </article>
      </section>
    </main>
  );
}
