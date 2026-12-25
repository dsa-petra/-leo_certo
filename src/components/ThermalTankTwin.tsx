import { useEffect, useMemo, useState } from 'react';
import { Icon } from './Icon';
import {
  LeituraCalculada,
  TankConfig,
  calcularEstratificacaoTermica,
  formatNumberBR,
  formatSignedBR,
  tempToHeatColor,
} from '../data/telemetryData';

interface ThermalTankTwinProps {
  readings: LeituraCalculada[];
  latestRecord: LeituraCalculada;
  tankConfig: TankConfig;
  isDark: boolean;
}

export function ThermalTankTwin({
  readings,
  latestRecord,
  tankConfig,
  isDark,
}: ThermalTankTwinProps) {
  const tempReadings = useMemo(
    () => readings.filter((r) => r.temperaturaC !== null),
    [readings]
  );

  // null = pinned to live latest reading
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Reset scrub if dataset shrinks
  useEffect(() => {
    if (scrubIndex !== null && scrubIndex >= tempReadings.length) {
      setScrubIndex(null);
      setIsPlaying(false);
    }
  }, [tempReadings.length, scrubIndex]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || tempReadings.length < 2) return;
    const timer = window.setInterval(() => {
      setScrubIndex((curr) => {
        const next = curr === null ? 0 : curr + 1;
        if (next >= tempReadings.length - 1) {
          setIsPlaying(false);
          return tempReadings.length - 1;
        }
        return next;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, tempReadings.length]);

  const activeRecord =
    scrubIndex !== null && tempReadings[scrubIndex]
      ? tempReadings[scrubIndex]
      : tempReadings.length > 0
        ? tempReadings[tempReadings.length - 1]
        : latestRecord;

  const activeIdx =
    scrubIndex !== null ? scrubIndex : Math.max(0, tempReadings.length - 1);

  const tempC = activeRecord.temperaturaC;
  const clampedPct = Math.max(0, Math.min(100, activeRecord.percentualCalc));

  const strat =
    tempC !== null
      ? calcularEstratificacaoTermica(tempC, clampedPct, activeRecord.horaNum)
      : null;

  // SVG Cylinder coordinates (viewBox 0 0 760 270)
  // Tank shell: x=86, y=38, w=480, h=180, rx=90
  const shellTop = 38;
  const shellHeight = 180;
  const shellBottom = shellTop + shellHeight;
  const liquidY = shellTop + shellHeight * (1 - clampedPct / 100);
  const liquidH = Math.max(0, shellBottom - liquidY);

  const domoColor = strat ? tempToHeatColor(strat.tempDomoVaporC) : '#475569';
  const supColor = strat ? tempToHeatColor(strat.tempSuperficieC) : '#E5A424';
  const nucColor = strat ? tempToHeatColor(strat.tempNucleoC) : '#C67B0C';
  const fundoColor = strat ? tempToHeatColor(strat.tempFundoC) : '#7B4605';

  // Position on the 18°C - 40°C scale legend (0 to 100%)
  const scaleMarkerPct =
    tempC !== null ? Math.max(0, Math.min(100, ((tempC - 18) / (40 - 18)) * 100)) : 50;

  // Visual bocal height proportional to tankConfig.alturaBocalCm
  const thermalBocalH = Math.max(12, Math.min(34, 14 + tankConfig.alturaBocalCm * 0.65));
  const thermalBocalY = Math.max(4, shellTop - thermalBocalH + 2);

  const textMain = isDark ? '#E7F0F8' : '#0D1B2A';
  const textMuted = isDark ? '#9CB2C9' : '#3E4F63';
  const shellStroke = isDark ? '#2B496E' : '#9EB1C6';
  const cardBg = isDark ? '#0B1D33' : '#FFFFFF';
  const cardStroke = isDark ? '#1F3959' : '#C3D0DF';
  const neckFill = isDark ? '#112640' : '#EAF0F6';

  const handleTogglePlay = () => {
    if (tempReadings.length < 2) return;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (scrubIndex === null || scrubIndex >= tempReadings.length - 1) {
        setScrubIndex(0);
      }
      setIsPlaying(true);
    }
  };

  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
      <header className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-title text-title-md md:text-title-lg text-light-on-surface">
              Gêmeo Digital Térmico do Tanque
            </h2>
            <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-sm">
              <Icon name="local_fire_department" className="text-label-sm" />
              Mapa de Calor
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Estratificação térmica estimada (domo de vapor, superfície, núcleo e fundo) a partir do
            DS18B20 e do nível atual
          </p>
        </div>

        {/* Timestamp & Live Reset */}
        <div className="flex items-center gap-gutter-sm">
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {activeRecord.shortDate} {activeRecord.timeLabel}
          </span>
          {scrubIndex !== null && scrubIndex !== tempReadings.length - 1 && (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setScrubIndex(null);
              }}
              className="px-gutter-sm py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer hover:bg-light-primary-container transition-colors"
            >
              Ao Vivo
            </button>
          )}
        </div>
      </header>

      {tempC === null || !strat ? (
        <div className="border border-dashed border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <Icon name="device_thermostat" className="text-headline-lg text-light-outline" />
          <p className="font-body text-body-md text-light-on-surface-variant">
            Aguardando leitura do sensor de temperatura DS18B20 para renderizar o mapa de calor do
            tanque.
          </p>
        </div>
      ) : (
        <>
          {/* Interactive Cross-Section Thermal SVG */}
          <div className="w-full bg-light-surface-container-low rounded-md border border-light-outline-variant p-gutter-sm md:p-gutter-md">
            <svg
              viewBox="0 0 760 264"
              className="w-full h-auto"
              role="img"
              aria-label={`Gêmeo digital térmico do tanque a ${formatNumberBR(
                tempC,
                1
              )} graus Celsius, domo de vapor a ${formatNumberBR(
                strat.tempDomoVaporC,
                1
              )} graus e fundo a ${formatNumberBR(strat.tempFundoC, 1)} graus`}
            >
              <defs>
                <clipPath id="thermal-tank-clip">
                  <rect x="86" y={shellTop} width="480" height={shellHeight} rx="90" ry="90" />
                </clipPath>

                {/* Headspace vapor dome heat gradient */}
                <linearGradient id="vapor-heat-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={domoColor} stopOpacity="0.46" />
                  <stop offset="100%" stopColor={supColor} stopOpacity="0.18" />
                </linearGradient>

                {/* Liquid vertical thermal stratification gradient */}
                <linearGradient id="diesel-heat-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={supColor} stopOpacity="0.96" />
                  <stop offset="48%" stopColor={nucColor} stopOpacity="0.94" />
                  <stop offset="100%" stopColor={fundoColor} stopOpacity="0.96" />
                </linearGradient>

                {/* Subtle solar radiant halo above the tank shell */}
                <radialGradient id="solar-crown" cx="50%" cy="100%" r="75%">
                  <stop
                    offset="0%"
                    stopColor={domoColor}
                    stopOpacity={0.18 + strat.fatorSolar * 0.25}
                  />
                  <stop offset="100%" stopColor={domoColor} stopOpacity="0" />
                </radialGradient>

                {/* Legend horizontal spectrum */}
                <linearGradient id="heat-legend-bar" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0E7490" />
                  <stop offset="22%" stopColor="#00897B" />
                  <stop offset="42%" stopColor="#10B981" />
                  <stop offset="62%" stopColor="#F59E0B" />
                  <stop offset="80%" stopColor="#EA580C" />
                  <stop offset="100%" stopColor="#B91C1C" />
                </linearGradient>
              </defs>

              {/* Solar crown radiation above top shell */}
              <ellipse cx="326" cy={shellTop + 6} rx="220" ry="26" fill="url(#solar-crown)" />

              {/* Sensor Nozzle (Bocal + DS18B20) */}
              <rect
                x="196"
                y={thermalBocalY}
                width="48"
                height={thermalBocalH}
                rx="6"
                fill={neckFill}
                stroke={shellStroke}
                strokeWidth="2"
              />
              <circle cx="220" cy={thermalBocalY + thermalBocalH / 2} r="5" fill={domoColor} />

              {/* Outer Tank Shell */}
              <rect
                x="86"
                y={shellTop}
                width="480"
                height={shellHeight}
                rx="90"
                ry="90"
                fill={cardBg}
                stroke={shellStroke}
                strokeWidth="2.5"
              />

              {/* Thermal Interior Clipped to Cylinder */}
              <g clipPath="url(#thermal-tank-clip)">
                {/* Vapor / Air Headspace Thermal Field */}
                <rect
                  x="86"
                  y={shellTop}
                  width="480"
                  height={Math.max(0, liquidY - shellTop)}
                  fill="url(#vapor-heat-grad)"
                />

                {/* Ultrasonic acoustic beam through heated vapor */}
                <line
                  x1="220"
                  y1={shellTop}
                  x2="220"
                  y2={liquidY}
                  stroke={textMain}
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />

                {/* Liquid Thermal Stratification Field */}
                <rect
                  x="86"
                  y={liquidY}
                  width="480"
                  height={liquidH}
                  fill="url(#diesel-heat-grad)"
                  style={{ transition: 'y 320ms ease-out, height 320ms ease-out' }}
                />

                {/* Isotherm contour lines inside liquid */}
                {liquidH > 36 && (
                  <>
                    <line
                      x1="86"
                      y1={liquidY + liquidH * 0.35}
                      x2="566"
                      y2={liquidY + liquidH * 0.35}
                      stroke="#FFFFFF"
                      strokeOpacity="0.22"
                      strokeWidth="1"
                      strokeDasharray="6 6"
                    />
                    <line
                      x1="86"
                      y1={liquidY + liquidH * 0.72}
                      x2="566"
                      y2={liquidY + liquidH * 0.72}
                      stroke="#FFFFFF"
                      strokeOpacity="0.22"
                      strokeWidth="1"
                      strokeDasharray="6 6"
                    />
                  </>
                )}

                {/* Meniscus highlight line */}
                <line
                  x1="86"
                  y1={liquidY}
                  x2="566"
                  y2={liquidY}
                  stroke="#FFFFFF"
                  strokeOpacity="0.9"
                  strokeWidth="2.5"
                />
              </g>

              {/* Left Depth Labels */}
              <g fill={textMuted} fontFamily="Space Mono, monospace" fontSize="10.5">
                <text x="12" y={shellTop + 16}>
                  Topo
                </text>
                <text x="12" y={Math.max(shellTop + 34, Math.min(shellBottom - 16, liquidY + 4))}>
                  {formatNumberBR(clampedPct, 0)}%
                </text>
                <text x="12" y={shellBottom - 6}>
                  Base
                </text>
              </g>

              {/* Center Floating Thermal Telemetry Card */}
              <rect
                x="230"
                y="84"
                width="192"
                height="86"
                rx="14"
                fill={cardBg}
                fillOpacity="0.94"
                stroke={cardStroke}
                strokeWidth="1.5"
              />
              <text
                x="326"
                y="117"
                textAnchor="middle"
                fill={textMain}
                fontFamily="Space Grotesk, sans-serif"
                fontSize="28"
                fontWeight="700"
              >
                {formatNumberBR(tempC, 1)} °C
              </text>
              <text
                x="326"
                y="139"
                textAnchor="middle"
                fill={nucColor}
                fontFamily="Space Mono, monospace"
                fontSize="12"
                fontWeight="700"
              >
                ΔV: {formatSignedBR(activeRecord.desvioTermicoL, 1)} L
              </text>
              <text
                x="326"
                y="157"
                textAnchor="middle"
                fill={textMuted}
                fontFamily="Space Mono, monospace"
                fontSize="10.5"
              >
                Som:{' '}
                {activeRecord.velocidadeSomMs !== null
                  ? `${formatNumberBR(activeRecord.velocidadeSomMs, 1)} m/s`
                  : '—'}
              </text>

              {/* Right-side Thermal Zone Callouts (4 stratified layers) */}
              <g fontFamily="Space Mono, monospace">
                {/* 1. Domo de Vapor */}
                <line
                  x1="542"
                  y1={shellTop + 20}
                  x2="584"
                  y2="58"
                  stroke={domoColor}
                  strokeWidth="1.5"
                />
                <circle cx="584" cy="58" r="4.5" fill={domoColor} />
                <text x="596" y="54" fill={textMuted} fontSize="10">
                  Domo Vapor
                </text>
                <text x="596" y="68" fill={textMain} fontSize="12.5" fontWeight="700">
                  {formatNumberBR(strat.tempDomoVaporC, 1)} °C
                </text>

                {/* 2. Superfície / Menisco */}
                <line
                  x1="558"
                  y1={Math.max(shellTop + 26, Math.min(shellBottom - 36, liquidY))}
                  x2="584"
                  y2="106"
                  stroke={supColor}
                  strokeWidth="1.5"
                />
                <circle cx="584" cy="106" r="4.5" fill={supColor} />
                <text x="596" y="102" fill={textMuted} fontSize="10">
                  Superfície
                </text>
                <text x="596" y="116" fill={textMain} fontSize="12.5" fontWeight="700">
                  {formatNumberBR(strat.tempSuperficieC, 1)} °C
                </text>

                {/* 3. Núcleo DS18B20 */}
                <line
                  x1="560"
                  y1={Math.min(shellBottom - 24, liquidY + liquidH * 0.45)}
                  x2="584"
                  y2="154"
                  stroke={nucColor}
                  strokeWidth="1.5"
                />
                <circle cx="584" cy="154" r="4.5" fill={nucColor} />
                <text x="596" y="150" fill={textMuted} fontSize="10">
                  Núcleo (DS18B20)
                </text>
                <text x="596" y="164" fill={textMain} fontSize="12.5" fontWeight="700">
                  {formatNumberBR(strat.tempNucleoC, 1)} °C
                </text>

                {/* 4. Fundo do Tanque */}
                <line
                  x1="538"
                  y1={shellBottom - 16}
                  x2="584"
                  y2="202"
                  stroke={fundoColor}
                  strokeWidth="1.5"
                />
                <circle cx="584" cy="202" r="4.5" fill={fundoColor} />
                <text x="596" y="198" fill={textMuted} fontSize="10">
                  Fundo Tanque
                </text>
                <text x="596" y="212" fill={textMain} fontSize="12.5" fontWeight="700">
                  {formatNumberBR(strat.tempFundoC, 1)} °C
                </text>
              </g>

              {/* Bottom Thermal Spectrum Legend (18°C → 40°C) */}
              <g>
                <rect x="86" y="236" width="480" height="8" rx="4" fill="url(#heat-legend-bar)" />
                {/* Active temp marker */}
                <circle
                  cx={86 + (scaleMarkerPct / 100) * 480}
                  cy="240"
                  r="6"
                  fill={cardBg}
                  stroke={nucColor}
                  strokeWidth="2.5"
                />
                <g fill={textMuted} fontFamily="Space Mono, monospace" fontSize="10">
                  <text x="86" y="258">
                    18 °C (Frio)
                  </text>
                  <text x="246" y="258" textAnchor="middle">
                    25 °C (Ideal)
                  </text>
                  <text x="410" y="258" textAnchor="middle">
                    32 °C (Quente)
                  </text>
                  <text x="566" y="258" textAnchor="end">
                    40 °C (Crítico)
                  </text>
                </g>
              </g>
            </svg>
          </div>

          {/* Interactive Timeline Scrubber + Summary Strip */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md pt-gutter-xs">
            {tempReadings.length > 1 ? (
              <div className="flex items-center gap-gutter-sm flex-1 max-w-xl">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? 'Pausar linha do tempo térmica' : 'Reproduzir evolução térmica'}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-high transition-colors shrink-0 cursor-pointer"
                >
                  <Icon name={isPlaying ? 'pause' : 'play_arrow'} className="text-title-md" />
                </button>
                <div className="flex flex-col flex-1 gap-0.5">
                  <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    <span>Reprodução térmica ({tempReadings.length} leituras)</span>
                    <span>
                      {activeRecord.shortDate} {activeRecord.shortTime} •{' '}
                      {formatNumberBR(Math.round(activeRecord.volumeCalcL))} L
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={tempReadings.length - 1}
                    value={activeIdx}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setScrubIndex(Number(e.target.value));
                    }}
                    aria-label="Selecionar leitura na linha do tempo térmica"
                    className="w-full accent-[var(--c-secondary)] cursor-pointer"
                  />
                </div>
              </div>
            ) : (
              <span className="font-body text-body-md text-light-on-surface-variant">
                Mostrando leitura térmica mais recente
              </span>
            )}

            <div className="flex flex-wrap items-center gap-gutter-md font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              <span>
                Gradiente: <strong className="text-light-on-surface">Δ {formatNumberBR(strat.gradienteTotalC, 1)} °C</strong>
              </span>
              <span>
                β: <strong className="text-light-on-surface">{formatNumberBR(tankConfig.betaTermico, 5)} / °C</strong>
              </span>
            </div>
          </div>
        </>
      )}
    </article>
  );
}
