import { useMemo, useState } from 'react';
import { Icon } from './Icon';
import { ThermalTankTwin } from './ThermalTankTwin';
import {
  EventoAbastecimento,
  LeituraCalculada,
  SelectedDetailItem,
  TankConfig,
  formatNumberBR,
  formatShortDateFromIso,
  formatSignedBR,
} from '../data/telemetryData';

interface AnalyticsViewProps {
  latestRecord: LeituraCalculada;
  filteredReadings: LeituraCalculada[];
  filteredEvents: EventoAbastecimento[];
  tankConfig: TankConfig;
  capacidadeTotalL: number;
  isDark: boolean;
  onSelectDetail: (item: SelectedDetailItem) => void;
}

function getTempCellStyle(
  temp: number | null,
  isDark: boolean
): { bg: string; text: string; weight: string } {
  if (temp === null) {
    return isDark
      ? { bg: '#112640', text: '#6B849E', weight: '400' }
      : { bg: '#EAF0F6', text: '#6C7E93', weight: '400' };
  }
  if (temp >= 34.0) return { bg: '#F59E0B', text: '#2C1700', weight: '700' };
  if (temp >= 31.0) return { bg: '#FCE8C5', text: '#4D2A00', weight: '400' };
  if (temp >= 27.0) return { bg: '#D4ECF9', text: '#083552', weight: '400' };
  return isDark
    ? { bg: '#173152', text: '#E7F0F8', weight: '400' }
    : { bg: '#DCE4EE', text: '#0D1B2A', weight: '400' };
}

function getOscCellStyle(
  val: number | null,
  maxVal: number,
  isDark: boolean
): { bg: string; text: string } {
  if (val === null) {
    return isDark ? { bg: '#112640', text: '#6B849E' } : { bg: '#EAF0F6', text: '#6C7E93' };
  }
  const ratio = maxVal > 0 ? val / maxVal : 0;
  if (ratio >= 0.75) return { bg: '#F59E0B', text: '#2C1700' };
  if (ratio >= 0.45) return { bg: '#FCE8C5', text: '#4D2A00' };
  if (ratio >= 0.2) return { bg: '#D4ECF9', text: '#083552' };
  return isDark ? { bg: '#173152', text: '#E7F0F8' } : { bg: '#DCE4EE', text: '#0D1B2A' };
}

export function AnalyticsView({
  latestRecord,
  filteredReadings,
  filteredEvents,
  tankConfig,
  capacidadeTotalL,
  isDark,
  onSelectDetail,
}: AnalyticsViewProps) {
  const [subTab, setSubTab] = useState<'heatmap' | 'matrix' | 'scatter'>('heatmap');
  const [hoveredEvo, setHoveredEvo] = useState<LeituraCalculada | null>(null);
  const [hoveredEvoEvt, setHoveredEvoEvt] = useState<EventoAbastecimento | null>(null);
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  const [hoveredScatter, setHoveredScatter] = useState<string | null>(null);

  const gridStroke = isDark ? '#1F3959' : '#DCE4EE';
  const labelFill = isDark ? '#9CB2C9' : '#3E4F63';
  const tempAxisFill = isDark ? '#F2B552' : '#A65E06';
  const primaryStroke = isDark ? '#5CBDF0' : '#0B2542';
  const secondaryStroke = isDark ? '#7DD3FC' : '#13679A';
  const errorStroke = isDark ? '#FF9E99' : '#BA1A1A';
  const dotOutline = isDark ? '#0B1D33' : '#FFFFFF';

  const tempReadings = useMemo(
    () => filteredReadings.filter((r) => r.temperaturaC !== null),
    [filteredReadings]
  );

  const avgTemp =
    tempReadings.length > 0
      ? tempReadings.reduce((acc, r) => acc + (r.temperaturaC ?? 0), 0) / tempReadings.length
      : null;
  const minTemp =
    tempReadings.length > 0 ? Math.min(...tempReadings.map((r) => r.temperaturaC ?? 0)) : null;
  const maxTemp =
    tempReadings.length > 0 ? Math.max(...tempReadings.map((r) => r.temperaturaC ?? 0)) : null;

  const totalIn = filteredEvents
    .filter((e) => e.volumeMovimentadoL > 0)
    .reduce((acc, e) => acc + e.volumeMovimentadoL, 0);
  const totalOut = filteredEvents
    .filter((e) => e.volumeMovimentadoL < 0)
    .reduce((acc, e) => acc + Math.abs(e.volumeMovimentadoL), 0);
  const netBalance = totalIn - totalOut;

  // Dual-axis Evolution Chart with threshold lines & event markers
  const evoChart = useMemo(() => {
    if (filteredReadings.length === 0) return null;
    const step = Math.max(1, Math.ceil(filteredReadings.length / 80));
    const sampled = filteredReadings.filter(
      (_, i) => i % step === 0 || i === filteredReadings.length - 1
    );

    const vols = sampled.flatMap((r) =>
      r.volume20CCalc !== null ? [r.volumeCalcL, r.volume20CCalc] : [r.volumeCalcL]
    );
    const vRawMin = Math.min(...vols);
    const vRawMax = Math.max(...vols);
    const vPad = Math.max(250, (vRawMax - vRawMin) * 0.12);
    const vMin = Math.max(0, vRawMin - vPad);
    const vMax = vRawMax + vPad;
    const vSpan = Math.max(1, vMax - vMin);

    const temps = sampled.map((r) => r.temperaturaC).filter((t): t is number => t !== null);
    const tMin = temps.length > 0 ? Math.floor(Math.min(...temps) - 1) : 20;
    const tMax = temps.length > 0 ? Math.ceil(Math.max(...temps) + 1) : 36;
    const tSpan = Math.max(1, tMax - tMin);

    const x0 = 70;
    const x1 = 1048;
    const yTop = 28;
    const yBot = 196;

    const tsMin = sampled[0].timestampMs;
    const tsMax = sampled[sampled.length - 1].timestampMs;
    const tsSpan = Math.max(1, tsMax - tsMin);

    const coords = sampled.map((r, i) => {
      const ratio = sampled.length === 1 ? 0.5 : i / (sampled.length - 1);
      const x = x0 + ratio * (x1 - x0);
      const vy = yBot - ((r.volumeCalcL - vMin) / vSpan) * (yBot - yTop);
      const v20y =
        r.volume20CCalc !== null
          ? yBot - ((r.volume20CCalc - vMin) / vSpan) * (yBot - yTop)
          : null;
      const ty =
        r.temperaturaC !== null
          ? yBot - ((r.temperaturaC - tMin) / tSpan) * (yBot - yTop)
          : null;
      return { x, vy, v20y, ty, r };
    });

    const volPath = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.vy.toFixed(1)}`)
      .join(' ');
    const areaPath = `${volPath} L ${coords[coords.length - 1].x.toFixed(1)} 212 L ${coords[0].x.toFixed(1)} 212 Z`;

    const v20Pts = coords.filter((c) => c.v20y !== null);
    const v20Path =
      v20Pts.length > 1
        ? v20Pts
            .map(
              (c, i) =>
                `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${(c.v20y as number).toFixed(1)}`
            )
            .join(' ')
        : null;

    const tPts = coords.filter((c) => c.ty !== null);
    const tempPath =
      tPts.length > 1
        ? tPts
            .map(
              (c, i) =>
                `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${(c.ty as number).toFixed(1)}`
            )
            .join(' ')
        : null;

    // Threshold dashed lines
    const normalVolL = (tankConfig.gatilhoVerde / 100) * capacidadeTotalL;
    const warnVolL = (tankConfig.gatilhoAmarelo / 100) * capacidadeTotalL;
    const normalY =
      normalVolL >= vMin && normalVolL <= vMax
        ? yBot - ((normalVolL - vMin) / vSpan) * (yBot - yTop)
        : null;
    const warnY =
      warnVolL >= vMin && warnVolL <= vMax
        ? yBot - ((warnVolL - vMin) / vSpan) * (yBot - yTop)
        : null;

    // Event markers over the volume curve
    const eventMarkers = filteredEvents
      .filter((e) => e.timestampMs >= tsMin && e.timestampMs <= tsMax)
      .slice(0, 24)
      .map((evt) => {
        const ratio = (evt.timestampMs - tsMin) / tsSpan;
        const x = x0 + ratio * (x1 - x0);
        const vol = evt.volumeFinalL ?? latestRecord.volumeCalcL;
        const y = Math.max(
          yTop + 4,
          Math.min(yBot - 4, yBot - ((vol - vMin) / vSpan) * (yBot - yTop))
        );
        return { x, y, evt };
      });

    const yGrid = [0, 1, 2, 3].map((idx) => {
      const f = idx / 3;
      const y = yTop + f * (yBot - yTop);
      const vVal = vMax - f * vSpan;
      const tVal = tMax - f * tSpan;
      return {
        y,
        vLabel: `${formatNumberBR(Math.round(vVal))} L`,
        tLabel: `${formatNumberBR(tVal, 0)} °C`,
      };
    });

    const xTickIndices =
      sampled.length <= 2
        ? [0, sampled.length - 1]
        : [
            0,
            Math.floor((sampled.length - 1) / 3),
            Math.floor(((sampled.length - 1) * 2) / 3),
            sampled.length - 1,
          ];
    const xTicks = Array.from(new Set(xTickIndices)).map((i) => ({
      x: coords[i].x,
      label: `${coords[i].r.shortDate} ${coords[i].r.shortTime}`,
    }));

    return {
      coords,
      volPath,
      areaPath,
      v20Path,
      tempPath,
      normalY,
      warnY,
      eventMarkers,
      yGrid,
      xTicks,
    };
  }, [filteredReadings, filteredEvents, tankConfig, capacidadeTotalL, latestRecord.volumeCalcL]);

  // Thermal Heatmap (Dia × Hora)
  const heatmapData = useMemo(() => {
    if (tempReadings.length === 0) return null;
    const daysSet = Array.from(new Set(tempReadings.map((r) => r.dataIso)))
      .sort()
      .reverse()
      .slice(0, 5);
    const hoursSet = Array.from(new Set(tempReadings.map((r) => r.horaNum))).sort((a, b) => a - b);

    const hours =
      hoursSet.length <= 8
        ? hoursSet
        : hoursSet.filter((_, i) => i % Math.ceil(hoursSet.length / 8) === 0).slice(0, 8);

    const grid: Record<string, (number | null)[]> = {};
    for (const day of daysSet) {
      grid[day] = hours.map((h) => {
        const matches = tempReadings.filter((r) => r.dataIso === day && r.horaNum === h);
        if (matches.length === 0) return null;
        return matches.reduce((a, b) => a + (b.temperaturaC ?? 0), 0) / matches.length;
      });
    }

    return { days: daysSet, hours, grid };
  }, [tempReadings]);

  // Matrix: Faixa Temperatura × Faixa Nível
  const matrixData = useMemo(() => {
    if (tempReadings.length < 2) return null;
    const levelBuckets = [
      { label: '0-20%', min: 0, max: 20 },
      { label: '20-40%', min: 20, max: 40 },
      { label: '40-60%', min: 40, max: 60 },
      { label: '60-80%', min: 60, max: 80 },
      { label: '80-100%', min: 80, max: 100.1 },
    ];
    const tMin = Math.min(...tempReadings.map((r) => r.temperaturaC ?? 0));
    const tMax = Math.max(...tempReadings.map((r) => r.temperaturaC ?? 0));
    const numRows = Math.min(
      5,
      Math.max(2, new Set(tempReadings.map((r) => Math.round(r.temperaturaC ?? 0))).size)
    );
    const step = Math.max(0.5, (tMax - tMin) / numRows);

    const rows: {
      label: string;
      cells: { avg: number | null; count: number }[];
    }[] = [];
    let maxAvg = 0;

    for (let r = numRows - 1; r >= 0; r--) {
      const lo = tMin + r * step;
      const hi = r === numRows - 1 ? tMax + 0.01 : tMin + (r + 1) * step;
      const cells = levelBuckets.map((lb) => {
        const items = tempReadings.filter(
          (rec) =>
            (rec.temperaturaC ?? 0) >= lo &&
            (rec.temperaturaC ?? 0) < hi &&
            rec.percentualCalc >= lb.min &&
            rec.percentualCalc < lb.max
        );
        if (items.length === 0) return { avg: null, count: 0 };
        const avg = items.reduce((acc, rec) => acc + rec.oscilacaoAbsL, 0) / items.length;
        if (avg > maxAvg) maxAvg = avg;
        return { avg, count: items.length };
      });
      rows.push({
        label: `${formatNumberBR(lo, 1)}–${formatNumberBR(Math.min(tMax, hi), 1)}°`,
        cells,
      });
    }

    return { rows, cols: levelBuckets.map((b) => b.label), maxAvg };
  }, [tempReadings]);

  // Scatter Plot: Temperatura × Desvio Térmico
  const scatterData = useMemo(() => {
    const pts = tempReadings.filter((r) => r.desvioTermicoL !== null);
    if (pts.length === 0) return null;

    const tMin = Math.min(...pts.map((r) => r.temperaturaC ?? 0));
    const tMax = Math.max(...pts.map((r) => r.temperaturaC ?? 0));
    const tSpan = Math.max(1, tMax - tMin);

    const dMin = Math.min(0, ...pts.map((r) => r.desvioTermicoL ?? 0));
    const dMax = Math.max(10, ...pts.map((r) => r.desvioTermicoL ?? 0));
    const dSpan = Math.max(1, dMax - dMin);

    const x0 = 70;
    const x1 = 560;
    const yTop = 26;
    const yBot = 178;

    const coords = pts.map((r) => {
      const x = x0 + (((r.temperaturaC ?? tMin) - tMin) / tSpan) * (x1 - x0);
      const y = yBot - (((r.desvioTermicoL ?? 0) - dMin) / dSpan) * (yBot - yTop);
      const color =
        r.desvioTermicoL !== null && r.desvioTermicoL > 80
          ? errorStroke
          : r.desvioTermicoL !== null && r.desvioTermicoL > 40
            ? '#D97707'
            : secondaryStroke;
      return { x, y, color, r };
    });

    const yZero = yBot - ((0 - dMin) / dSpan) * (yBot - yTop);
    const yTicks = [dMax, (dMax + dMin) / 2, dMin].map((val, i) => ({
      y: yTop + i * ((yBot - yTop) / 2),
      label: `${formatSignedBR(val, 0)} L`,
    }));

    return { coords, yZero, yTicks, tMin, tMax };
  }, [tempReadings, errorStroke, secondaryStroke]);

  // Waterfall / Bar chart from last 6 confirmed fueling events
  const barChartEvents = useMemo(() => {
    const recent = [...filteredEvents].slice(0, 6).reverse();
    if (recent.length === 0) return null;
    const maxAbs = Math.max(1, ...recent.map((e) => Math.abs(e.volumeMovimentadoL)));
    const barW = Math.min(48, Math.floor(300 / recent.length));
    const gap = (380 - barW * recent.length) / (recent.length + 1);
    const zeroY = 105;
    const maxH = 72;

    const bars = recent.map((evt, idx) => {
      const h = Math.max(8, (Math.abs(evt.volumeMovimentadoL) / maxAbs) * maxH);
      const isPos = evt.volumeMovimentadoL >= 0;
      const x = 20 + gap + idx * (barW + gap);
      const y = isPos ? zeroY - h : zeroY;
      return {
        evt,
        x,
        y,
        w: barW,
        h,
        fill: isPos ? primaryStroke : errorStroke,
        labelY: isPos ? y - 8 : y + h + 14,
        dateY: isPos ? zeroY + 14 : zeroY - 8,
      };
    });

    return { bars, zeroY };
  }, [filteredEvents, primaryStroke, errorStroke]);

  return (
    <main className="flex flex-col gap-gutter-md md:gap-gutter-lg">
      {/* Top 4 Calibration & Thermal Metric Cards */}
      <section
        aria-label="Métricas de compensação e calibração"
        className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
      >
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs md:gap-gutter-sm h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="hidden md:block font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              Desvio Térmico Atual
            </h2>
            <span className="md:hidden font-label text-label-sm text-light-on-surface-variant">
              Desvio Térmico
            </span>
            <Icon
              name="device_thermostat"
              className="hidden md:inline-block text-title-lg text-light-tertiary"
            />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-headline-md md:text-headline-lg text-light-on-surface tabular-nums">
              {latestRecord.desvioTermicoL !== null
                ? `${formatSignedBR(latestRecord.desvioTermicoL, 1)} L`
                : '—'}
            </span>
            <span className="font-mono md:font-body text-mono-sm md:text-body-md text-light-tertiary md:text-light-on-surface-variant tabular-nums">
              {latestRecord.temperaturaC !== null
                ? `${formatNumberBR(latestRecord.temperaturaC, 1)} °C vs. 20 °C`
                : 'Aguardando DS18B20'}
            </span>
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs md:gap-gutter-sm h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="hidden md:block font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              Média Térmica
            </h2>
            <span className="md:hidden font-label text-label-sm text-light-on-surface-variant">
              Média Térmica
            </span>
            <Icon
              name="thermostat"
              className="hidden md:inline-block text-title-lg text-light-secondary"
            />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-headline-md md:text-headline-lg text-light-on-surface tabular-nums">
              {avgTemp !== null ? `${formatNumberBR(avgTemp, 1)} °C` : '-- °C'}
            </span>
            <span className="font-mono md:font-body text-mono-sm md:text-body-md text-light-on-surface-variant tabular-nums">
              {minTemp !== null && maxTemp !== null
                ? `Mín ${formatNumberBR(minTemp, 1)}° • Máx ${formatNumberBR(maxTemp, 1)}°`
                : 'Sem leituras'}
            </span>
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs md:gap-gutter-sm h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="hidden md:block font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              Offset Régua / Sensor
            </h2>
            <span className="md:hidden font-label text-label-sm text-light-on-surface-variant">
              Offset Régua
            </span>
            <Icon
              name="straighten"
              className="hidden md:inline-block text-title-lg text-light-primary"
            />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-headline-md md:text-headline-lg text-light-on-surface tabular-nums">
              {formatSignedBR(tankConfig.desnivelRefCm, 1)} cm
            </span>
            <span className="font-mono md:font-body text-mono-sm md:text-body-md text-light-on-surface-variant tabular-nums">
              {formatNumberBR(latestRecord.alturaCalcCm, 1)} vs{' '}
              {formatNumberBR(latestRecord.laminaVisitaCm, 1)} cm
            </span>
          </div>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs md:gap-gutter-sm h-full">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="hidden md:block font-label text-label-md text-light-on-surface-variant uppercase tracking-wider">
              Velocidade do Som
            </h2>
            <span className="md:hidden font-label text-label-sm text-light-on-surface-variant">
              Vel. do Som
            </span>
            <Icon
              name="graphic_eq"
              className="hidden md:inline-block text-title-lg text-light-secondary"
            />
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-headline-md md:text-headline-lg text-light-on-surface tabular-nums">
              {latestRecord.velocidadeSomMs !== null
                ? `${formatNumberBR(latestRecord.velocidadeSomMs, 1)} m/s`
                : '—'}
            </span>
            <span className="font-mono md:font-body text-mono-sm md:text-body-md text-light-secondary md:text-light-on-surface-variant">
              RCWL-1655 calibrado
            </span>
          </div>
        </article>
      </section>

      {/* NEW: Gêmeo Digital do Mapa de Calor da Temperatura */}
      <section aria-label="Gêmeo Digital Térmico do Tanque">
        <ThermalTankTwin
          readings={filteredReadings}
          latestRecord={latestRecord}
          tankConfig={tankConfig}
          isDark={isDark}
        />
      </section>

      {/* Full-Width Dual-Axis Evolution Chart */}
      <section aria-label="Evolução Volume e Temperatura">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-gutter-xs md:gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="hidden md:block font-title text-title-lg text-light-on-surface">
                Evolução: Volume Corrigido × Volume 20 °C × Temperatura
              </h2>
              <h2 className="md:hidden font-title text-title-md text-light-on-surface">
                Volume × Temperatura
              </h2>
              <p className="hidden md:block font-body text-body-md text-light-on-surface-variant">
                Correlação com gatilhos de nível e marcadores de descarga (+) / abastecimento (−)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm md:gap-gutter-md">
              <span className="inline-flex items-center gap-gutter-xs md:px-gutter-sm md:py-gutter-xs rounded-full md:bg-light-surface-container">
                <span className="w-2 h-2 md:w-2.5 md:h-2.5 rounded-full bg-light-primary" />
                <span className="font-label text-label-sm text-light-on-surface">
                  Volume Real (L)
                </span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs md:px-gutter-sm md:py-gutter-xs rounded-full md:bg-light-surface-container">
                <span className="w-2 h-2 md:w-2.5 md:h-2.5 rounded-full bg-light-secondary" />
                <span className="font-label text-label-sm text-light-on-surface">
                  Volume 20 °C (L)
                </span>
              </span>
              <span className="inline-flex items-center gap-gutter-xs md:px-gutter-sm md:py-gutter-xs rounded-full md:bg-light-tertiary-container">
                <span className="w-2 h-2 md:w-2.5 md:h-2.5 rounded-full bg-light-tertiary" />
                <span className="font-label text-label-sm text-light-on-tertiary-container">
                  Temperatura (°C)
                </span>
              </span>
            </div>
          </header>

          <div className="w-full bg-light-surface-container-low rounded-md border border-light-outline-variant p-gutter-sm md:p-gutter-md relative">
            {evoChart ? (
              <svg
                viewBox="0 0 1120 260"
                className="w-full h-auto"
                role="img"
                aria-label="Gráfico de evolução comparando Volume Real, Volume a 20 graus e Temperatura"
              >
                <defs>
                  <linearGradient id="ana-vol-area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={secondaryStroke} stopOpacity="0.16" />
                    <stop offset="100%" stopColor={secondaryStroke} stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {evoChart.yGrid.map((g, i) => (
                  <g key={i}>
                    <line x1="68" y1={g.y} x2="1054" y2={g.y} stroke={gridStroke} strokeWidth="1" />
                    <text
                      x="6"
                      y={g.y + 4}
                      fill={labelFill}
                      fontFamily="Space Mono, monospace"
                      fontSize="11"
                    >
                      {g.vLabel}
                    </text>
                    <text
                      x="1064"
                      y={g.y + 4}
                      fill={tempAxisFill}
                      fontFamily="Space Mono, monospace"
                      fontSize="11"
                    >
                      {g.tLabel}
                    </text>
                  </g>
                ))}

                {/* Threshold dashed lines */}
                {evoChart.normalY !== null && (
                  <g>
                    <line
                      x1="68"
                      y1={evoChart.normalY}
                      x2="1054"
                      y2={evoChart.normalY}
                      stroke={secondaryStroke}
                      strokeOpacity="0.6"
                      strokeWidth="1.2"
                      strokeDasharray="6 5"
                    />
                    <text
                      x="74"
                      y={evoChart.normalY - 4}
                      fill={secondaryStroke}
                      fontFamily="Space Mono, monospace"
                      fontSize="9.5"
                    >
                      Normal ({tankConfig.gatilhoVerde}%)
                    </text>
                  </g>
                )}
                {evoChart.warnY !== null && (
                  <g>
                    <line
                      x1="68"
                      y1={evoChart.warnY}
                      x2="1054"
                      y2={evoChart.warnY}
                      stroke="#E59A23"
                      strokeOpacity="0.8"
                      strokeWidth="1.2"
                      strokeDasharray="6 5"
                    />
                    <text
                      x="74"
                      y={evoChart.warnY - 4}
                      fill="#E59A23"
                      fontFamily="Space Mono, monospace"
                      fontSize="9.5"
                    >
                      Atenção ({tankConfig.gatilhoAmarelo}%)
                    </text>
                  </g>
                )}

                <path d={evoChart.areaPath} fill="url(#ana-vol-area)" />
                <path
                  d={evoChart.volPath}
                  fill="none"
                  stroke={primaryStroke}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                {evoChart.v20Path && (
                  <path
                    d={evoChart.v20Path}
                    fill="none"
                    stroke={secondaryStroke}
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                )}
                {evoChart.tempPath && (
                  <path
                    d={evoChart.tempPath}
                    fill="none"
                    stroke="#D97707"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Event markers (+ Descarga / - Abastecimento) */}
                {evoChart.eventMarkers.map(({ x, y, evt }) => {
                  const isEntry = evt.volumeMovimentadoL > 0;
                  return (
                    <g
                      key={evt.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredEvoEvt(evt)}
                      onMouseLeave={() => setHoveredEvoEvt(null)}
                      onClick={() => onSelectDetail({ kind: 'evento', data: evt })}
                    >
                      <circle cx={x} cy={y} r="10" fill="transparent" />
                      <circle
                        cx={x}
                        cy={y}
                        r="5.5"
                        fill={isEntry ? primaryStroke : errorStroke}
                        stroke={dotOutline}
                        strokeWidth="1.5"
                      />
                      <text
                        x={x}
                        y={y - 9}
                        textAnchor="middle"
                        fill={isEntry ? primaryStroke : errorStroke}
                        fontFamily="Space Mono, monospace"
                        fontSize="10"
                        fontWeight="700"
                      >
                        {isEntry ? '+' : '−'}
                      </text>
                    </g>
                  );
                })}

                {evoChart.coords.map((c, idx) => {
                  const isLast = idx === evoChart.coords.length - 1;
                  const isHovered = hoveredEvo?.id === c.r.id;
                  return (
                    <g
                      key={c.r.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredEvo(c.r)}
                      onMouseLeave={() => setHoveredEvo(null)}
                      onClick={() => onSelectDetail({ kind: 'leitura', data: c.r })}
                    >
                      {isHovered && (
                        <line
                          x1={c.x}
                          y1="24"
                          x2={c.x}
                          y2="212"
                          stroke={labelFill}
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                      )}
                      <rect x={c.x - 10} y="20" width="20" height="196" fill="transparent" />
                      {(isLast || isHovered) && (
                        <>
                          <circle
                            cx={c.x}
                            cy={c.vy}
                            r={isHovered ? 6 : 5}
                            fill={primaryStroke}
                            stroke={dotOutline}
                            strokeWidth="2"
                          />
                          {c.ty !== null && (
                            <circle
                              cx={c.x}
                              cy={c.ty}
                              r={isHovered ? 6 : 5}
                              fill="#D97707"
                              stroke={dotOutline}
                              strokeWidth="2"
                            />
                          )}
                        </>
                      )}
                    </g>
                  );
                })}

                <g fill={labelFill} fontFamily="Space Mono, monospace" fontSize="11">
                  {evoChart.xTicks.map((tk, i) => (
                    <text
                      key={i}
                      x={tk.x}
                      y="236"
                      textAnchor={
                        i === 0 ? 'start' : i === evoChart.xTicks.length - 1 ? 'end' : 'middle'
                      }
                    >
                      {tk.label}
                    </text>
                  ))}
                </g>
              </svg>
            ) : (
              <div className="p-gutter-lg text-center text-light-on-surface-variant">
                Sem leituras no período selecionado.
              </div>
            )}

            {(hoveredEvoEvt || hoveredEvo) && (
              <div className="hidden md:flex absolute top-3 left-1/2 -translate-x-1/2 px-gutter-md py-gutter-xs rounded-md bg-light-inverse-surface text-light-inverse-on-surface font-mono text-mono-sm tabular-nums items-center gap-gutter-md shadow-md pointer-events-none whitespace-nowrap">
                {hoveredEvoEvt ? (
                  <>
                    <span className="font-bold">
                      {hoveredEvoEvt.shortDate} {hoveredEvoEvt.shortTime}
                    </span>
                    <span>{hoveredEvoEvt.tipoEvento}</span>
                    <span className="font-bold">
                      {formatSignedBR(hoveredEvoEvt.volumeMovimentadoL, 1)} L
                    </span>
                    <span>{hoveredEvoEvt.duracaoLabel}</span>
                  </>
                ) : hoveredEvo ? (
                  <>
                    <span className="font-bold">
                      {hoveredEvo.shortDate} {hoveredEvo.shortTime}
                    </span>
                    <span>Real: {formatNumberBR(Math.round(hoveredEvo.volumeCalcL))} L</span>
                    {hoveredEvo.volume20CCalc !== null && (
                      <span>20°C: {formatNumberBR(Math.round(hoveredEvo.volume20CCalc))} L</span>
                    )}
                    {hoveredEvo.temperaturaC !== null && (
                      <span>Temp: {formatNumberBR(hoveredEvo.temperaturaC, 1)} °C</span>
                    )}
                  </>
                ) : null}
              </div>
            )}
          </div>
        </article>
      </section>

      {/* 2-Column Analytical Grid: Thermal Heatmap Tabs + Fueling Waterfall */}
      <section
        aria-label="Mapas térmicos e balanço de movimentações"
        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md md:gap-gutter-lg items-stretch"
      >
        {/* Left: Mapa de Calor & Dispersão (7 cols) */}
        <article className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm md:gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md md:text-title-lg text-light-on-surface">
                Mapa de Calor e Oscilações
              </h2>
              <p className="hidden md:block font-body text-body-md text-light-on-surface-variant">
                Variação térmica por horário, faixa de nível e impacto no volume compensado
              </p>
            </div>
          </header>

          {tempReadings.length === 0 ? (
            <div className="border border-dashed border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <Icon name="thermostat" className="text-headline-lg text-light-outline" />
              <p className="font-body text-body-md text-light-on-surface-variant">
                Aguardando leituras com temperatura do DS18B20 para preencher o mapa de calor.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              <div
                role="tablist"
                aria-label="Modos de análise térmica"
                className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container border border-light-outline-variant self-start"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={subTab === 'heatmap'}
                  onClick={() => setSubTab('heatmap')}
                  className={`px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    subTab === 'heatmap'
                      ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <span className="font-label text-label-md">Hora × Dia</span>
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={subTab === 'matrix'}
                  onClick={() => setSubTab('matrix')}
                  className={`px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    subTab === 'matrix'
                      ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <span className="font-label text-label-md">Temp × Nível</span>
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={subTab === 'scatter'}
                  onClick={() => setSubTab('scatter')}
                  className={`px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    subTab === 'scatter'
                      ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <span className="font-label text-label-md">Temp × Desvio</span>
                </button>
              </div>

              {/* Tab 1: Mapa Térmico Hora x Dia */}
              {subTab === 'heatmap' && heatmapData && (
                <div className="w-full bg-light-surface-container-low rounded-md border border-light-outline-variant p-gutter-sm md:p-gutter-md relative overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${Math.max(420, 74 + heatmapData.hours.length * 80)} ${Math.max(
                      160,
                      56 + heatmapData.days.length * 38
                    )}`}
                    className="w-full h-auto min-w-[320px]"
                    role="img"
                    aria-label="Mapa térmico por hora e dia"
                  >
                    {heatmapData.days.map((day, rIdx) => {
                      const y = 20 + rIdx * 38;
                      return (
                        <g key={day}>
                          <text
                            x="6"
                            y={y + 20}
                            fill={labelFill}
                            fontFamily="Space Mono, monospace"
                            fontSize="11"
                          >
                            {formatShortDateFromIso(day)}
                          </text>
                          {heatmapData.grid[day].map((temp, cIdx) => {
                            const x = 62 + cIdx * 80;
                            const style = getTempCellStyle(temp, isDark);
                            const cellLabel =
                              temp !== null
                                ? `${formatShortDateFromIso(day)} às ${String(
                                    heatmapData.hours[cIdx]
                                  ).padStart(2, '0')}h • ${formatNumberBR(temp, 1)} °C`
                                : null;
                            return (
                              <g
                                key={`${day}-${cIdx}`}
                                onMouseEnter={() => cellLabel && setHoveredCell(cellLabel)}
                                onMouseLeave={() => setHoveredCell(null)}
                                className={temp !== null ? 'cursor-pointer' : ''}
                              >
                                <rect
                                  x={x}
                                  y={y}
                                  width="72"
                                  height="30"
                                  rx="6"
                                  fill={style.bg}
                                  stroke={temp === null ? gridStroke : 'none'}
                                  strokeDasharray={temp === null ? '3 3' : undefined}
                                />
                                <text
                                  x={x + 36}
                                  y={y + 19}
                                  textAnchor="middle"
                                  fill={style.text}
                                  fontFamily="Space Mono, monospace"
                                  fontSize="11"
                                  fontWeight={style.weight}
                                >
                                  {temp !== null ? `${formatNumberBR(temp, 1)}°` : '—'}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}
                    {heatmapData.hours.map((hr, cIdx) => (
                      <text
                        key={hr}
                        x={98 + cIdx * 80}
                        y={36 + heatmapData.days.length * 38}
                        textAnchor="middle"
                        fill={labelFill}
                        fontFamily="Space Mono, monospace"
                        fontSize="11"
                      >
                        {String(hr).padStart(2, '0')}h
                      </text>
                    ))}
                  </svg>
                  {hoveredCell && (
                    <div className="hidden md:block absolute top-2 right-3 px-gutter-sm py-gutter-xs rounded-sm bg-light-inverse-surface text-light-inverse-on-surface font-mono text-mono-sm tabular-nums pointer-events-none shadow-sm">
                      {hoveredCell}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Matriz Temp x Nível */}
              {subTab === 'matrix' && matrixData && (
                <div className="w-full bg-light-surface-container-low rounded-md border border-light-outline-variant p-gutter-sm md:p-gutter-md relative overflow-x-auto">
                  <svg
                    viewBox={`0 0 560 ${Math.max(160, 56 + matrixData.rows.length * 38)}`}
                    className="w-full h-auto min-w-[360px]"
                    role="img"
                    aria-label="Matriz de oscilação média por temperatura e nível"
                  >
                    {matrixData.rows.map((row, rIdx) => {
                      const y = 20 + rIdx * 38;
                      return (
                        <g key={row.label}>
                          <text
                            x="4"
                            y={y + 20}
                            fill={labelFill}
                            fontFamily="Space Mono, monospace"
                            fontSize="10"
                          >
                            {row.label}
                          </text>
                          {row.cells.map((cell, cIdx) => {
                            const x = 96 + cIdx * 90;
                            const style = getOscCellStyle(cell.avg, matrixData.maxAvg, isDark);
                            return (
                              <g key={`${row.label}-${cIdx}`}>
                                <rect
                                  x={x}
                                  y={y}
                                  width="82"
                                  height="30"
                                  rx="6"
                                  fill={style.bg}
                                  stroke={cell.avg === null ? gridStroke : 'none'}
                                  strokeDasharray={cell.avg === null ? '3 3' : undefined}
                                />
                                <text
                                  x={x + 41}
                                  y={y + 19}
                                  textAnchor="middle"
                                  fill={style.text}
                                  fontFamily="Space Mono, monospace"
                                  fontSize="10"
                                  fontWeight={cell.avg !== null ? '600' : '400'}
                                >
                                  {cell.avg !== null
                                    ? `${formatNumberBR(cell.avg, 0)} L (${cell.count})`
                                    : '—'}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}
                    {matrixData.cols.map((col, cIdx) => (
                      <text
                        key={col}
                        x={137 + cIdx * 90}
                        y={36 + matrixData.rows.length * 38}
                        textAnchor="middle"
                        fill={labelFill}
                        fontFamily="Space Mono, monospace"
                        fontSize="10"
                      >
                        {col}
                      </text>
                    ))}
                  </svg>
                </div>
              )}

              {/* Tab 3: Dispersão Temp x Desvio Térmico */}
              {subTab === 'scatter' && scatterData && (
                <div className="w-full bg-light-surface-container-low rounded-md border border-light-outline-variant p-gutter-sm md:p-gutter-md relative">
                  <svg
                    viewBox="0 0 600 220"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Dispersão entre temperatura e desvio térmico"
                  >
                    {scatterData.yTicks.map((tk, i) => (
                      <g key={i}>
                        <line x1="65" y1={tk.y} x2="570" y2={tk.y} stroke={gridStroke} strokeWidth="1" />
                        <text
                          x="6"
                          y={tk.y + 4}
                          fill={labelFill}
                          fontFamily="Space Mono, monospace"
                          fontSize="11"
                        >
                          {tk.label}
                        </text>
                      </g>
                    ))}
                    {scatterData.yZero >= 26 && scatterData.yZero <= 178 && (
                      <line
                        x1="65"
                        y1={scatterData.yZero}
                        x2="570"
                        y2={scatterData.yZero}
                        stroke={labelFill}
                        strokeWidth="1.2"
                        strokeDasharray="4 4"
                      />
                    )}
                    {scatterData.coords.map((pt) => (
                      <g
                        key={pt.r.id}
                        className="cursor-pointer"
                        onMouseEnter={() =>
                          setHoveredScatter(
                            `${pt.r.shortDate} ${pt.r.shortTime} • ${formatNumberBR(
                              pt.r.temperaturaC,
                              1
                            )} °C • ${formatSignedBR(pt.r.desvioTermicoL, 1)} L`
                          )
                        }
                        onMouseLeave={() => setHoveredScatter(null)}
                        onClick={() => onSelectDetail({ kind: 'leitura', data: pt.r })}
                      >
                        <circle cx={pt.x} cy={pt.y} r="9" fill="transparent" />
                        <circle cx={pt.x} cy={pt.y} r="4.5" fill={pt.color} opacity="0.85" />
                      </g>
                    ))}
                    <text
                      x="70"
                      y="204"
                      fill={labelFill}
                      fontFamily="Space Mono, monospace"
                      fontSize="11"
                    >
                      {formatNumberBR(scatterData.tMin, 1)} °C
                    </text>
                    <text
                      x="560"
                      y="204"
                      textAnchor="end"
                      fill={labelFill}
                      fontFamily="Space Mono, monospace"
                      fontSize="11"
                    >
                      {formatNumberBR(scatterData.tMax, 1)} °C
                    </text>
                  </svg>
                  {hoveredScatter && (
                    <div className="hidden md:block absolute top-2 right-3 px-gutter-sm py-gutter-xs rounded-sm bg-light-inverse-surface text-light-inverse-on-surface font-mono text-mono-sm tabular-nums pointer-events-none shadow-sm">
                      {hoveredScatter}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </article>

        {/* Right: Balanço de Movimentações (> 20s) (5 cols) */}
        <article className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-md md:text-title-lg text-light-on-surface">
              Balanço de Movimentações
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Entradas e saídas confirmadas (&gt; 20s) no período
            </p>
          </header>

          {barChartEvents ? (
            <div className="w-full bg-light-surface-container-low rounded-md border border-light-outline-variant p-gutter-sm md:p-gutter-md">
              <svg
                viewBox="0 0 420 200"
                className="w-full h-auto"
                role="img"
                aria-label="Gráfico de barras de entradas e saídas de diesel"
              >
                <line
                  x1="16"
                  y1={barChartEvents.zeroY}
                  x2="404"
                  y2={barChartEvents.zeroY}
                  stroke={labelFill}
                  strokeWidth="1.5"
                />
                {barChartEvents.bars.map((b) => (
                  <g
                    key={b.evt.id}
                    onClick={() => onSelectDetail({ kind: 'evento', data: b.evt })}
                    className="cursor-pointer transition-opacity hover:opacity-85"
                  >
                    <title>{`${b.evt.shortDate} ${b.evt.shortTime} — ${b.evt.tipoEvento}: ${formatSignedBR(
                      b.evt.volumeMovimentadoL,
                      1
                    )} L`}</title>
                    <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill={b.fill} />
                    <text
                      x={b.x + b.w / 2}
                      y={b.labelY}
                      textAnchor="middle"
                      fill={b.fill}
                      fontFamily="Space Mono, monospace"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {formatSignedBR(b.evt.volumeMovimentadoL, 0)} L
                    </text>
                    <text
                      x={b.x + b.w / 2}
                      y={b.dateY}
                      textAnchor="middle"
                      fill={labelFill}
                      fontFamily="Space Mono, monospace"
                      fontSize="9.5"
                    >
                      {b.evt.shortTime}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <div className="border border-dashed border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <Icon name="bar_chart" className="text-headline-lg text-light-outline" />
              <p className="font-body text-body-md text-light-on-surface-variant">
                Nenhuma movimentação registrada neste período.
              </p>
            </div>
          )}

          <footer className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Saldo líquido do período
              </span>
              <span
                className={`font-mono text-mono-md font-bold tabular-nums ${
                  netBalance >= 0 ? 'text-light-primary' : 'text-light-error'
                }`}
              >
                {formatSignedBR(netBalance, 1)} L
              </span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
                +{formatNumberBR(totalIn, 1)} L
              </span>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm tabular-nums">
                -{formatNumberBR(totalOut, 1)} L
              </span>
            </div>
          </footer>
        </article>
      </section>
    </main>
  );
}
