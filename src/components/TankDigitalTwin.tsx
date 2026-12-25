import { useState } from 'react';
import { Icon } from './Icon';
import {
  LeituraCalculada,
  TankConfig,
  formatNumberBR,
  formatSignedBR,
  getTankStatus,
} from '../data/telemetryData';

interface TankDigitalTwinProps {
  record: LeituraCalculada;
  tankConfig: TankConfig;
  capacidadeTotalL: number;
  isDark: boolean;
  onEditCalibration: () => void;
  onChangeBocalCm: (alturaBocalCm: number) => void;
}

export function TankDigitalTwin({
  record,
  tankConfig,
  capacidadeTotalL,
  isDark,
  onEditCalibration,
  onChangeBocalCm,
}: TankDigitalTwinProps) {
  const [hovered, setHovered] = useState(false);
  const [editingBocal, setEditingBocal] = useState(false);
  const status = getTankStatus(record.percentualCalc, tankConfig);
  const clampedPct = Math.max(0, Math.min(100, record.percentualCalc));

  // Visual bocal height proportional to alturaBocalCm (0..60 cm -> 10..34 px)
  const bocalHeightPx = Math.max(10, Math.min(34, 12 + tankConfig.alturaBocalCm * 0.65));
  const bocalTopY = Math.max(2, 28 - bocalHeightPx);
  const mobileBocalH = Math.max(8, Math.min(20, 8 + tankConfig.alturaBocalCm * 0.45));
  const mobileBocalY = Math.max(2, 20 - mobileBocalH);

  // Desktop SVG geometry: inner rect y=28, height=168
  const desktopLiquidY = 28 + 168 * (1 - clampedPct / 100);
  const desktopLiquidH = 196 - desktopLiquidY;
  const desktopNormalY = 28 + 168 * (1 - tankConfig.gatilhoVerde / 100);
  const desktopWarnY = 28 + 168 * (1 - tankConfig.gatilhoAmarelo / 100);

  // Mobile SVG geometry: inner rect y=20, height=112
  const mobileLiquidY = 20 + 112 * (1 - clampedPct / 100);
  const mobileLiquidH = 132 - mobileLiquidY;
  const mobileNormalY = 20 + 112 * (1 - tankConfig.gatilhoVerde / 100);
  const mobileWarnY = 20 + 112 * (1 - tankConfig.gatilhoAmarelo / 100);

  const adjustBocal = (delta: number) => {
    const next = Math.max(0, Math.min(100, Math.round((tankConfig.alturaBocalCm + delta) * 10) / 10));
    onChangeBocalCm(next);
  };

  // DSA Soluções theme-aware SVG palette
  const shellFill = isDark ? '#061322' : '#FFFFFF';
  const shellStroke = isDark ? '#2B496E' : '#B5C5D8';
  const neckFill = isDark ? '#112640' : '#EAF0F6';
  const tickStroke = isDark ? '#6B849E' : '#6C7E93';
  const textMain = isDark ? '#E7F0F8' : '#0D1B2A';
  const textMuted = isDark ? '#9CB2C9' : '#3E4F63';
  const accentText = isDark ? '#7DD3FC' : '#13679A';
  const beamColor = isDark ? '#5CBDF0' : '#13679A';
  const readoutBg = isDark ? '#0B1D33' : '#FFFFFF';
  const normalLineColor = isDark ? '#5CBDF0' : '#13679A';
  const warnLineColor = isDark ? '#F2B552' : '#C26D06';

  // Characteristic Diesel Oil (S10 / S500 golden-amber translucent oil)
  const dieselMeniscus = '#FDE89E';
  const dieselTop = status.liquidStart;
  const dieselMid = '#C67B0C';
  const dieselDeep = status.liquidEnd;

  return (
    <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md md:gap-gutter-lg">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md md:text-title-lg text-light-on-surface">
            Gêmeo Digital do Tanque
          </h2>
          <p className="hidden md:block font-body text-body-md text-light-on-surface-variant">
            Leitura ultrassônica RCWL-1655 com compensação térmica DS18B20
          </p>
        </div>

        {/* Desktop Anti-vibration & Fuel Chips */}
        <div className="hidden md:flex items-center gap-gutter-sm">
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-tertiary-container text-light-on-tertiary-container whitespace-nowrap">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                background: 'linear-gradient(135deg, #F7CD5E 0%, #B36A08 100%)',
              }}
            />
            <span className="font-label text-label-md">Óleo Diesel</span>
          </span>
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface-variant whitespace-nowrap">
            <Icon name="shield" className="text-body-md text-light-secondary" />
            <span className="font-label text-label-md">Anti-vibração &gt; 20s</span>
          </span>
        </div>

        {/* Mobile Sensor Label */}
        <span className="md:hidden font-label text-label-sm text-light-on-surface-variant">
          RCWL-1655
        </span>
      </header>

      {/* Interactive SVG Tank Container */}
      <div
        className="relative w-full bg-light-surface-container-low rounded-md md:rounded-lg border border-light-outline-variant p-gutter-md md:p-gutter-lg flex flex-col items-center justify-center gap-gutter-sm md:gap-gutter-md"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Interactive Sensor Dome & Bocal Size Control (Desktop + Mobile) */}
        <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
          <div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant">
            <Icon name="sensors" className="text-body-md text-light-secondary" />
            <span className="font-label text-label-sm md:text-label-md text-light-on-surface-variant">
              Bocal:
            </span>
            {editingBocal ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => adjustBocal(-0.5)}
                  aria-label="Diminuir tamanho do bocal em 0,5 cm"
                  className="w-6 h-6 rounded-full bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high inline-flex items-center justify-center font-mono text-mono-sm font-bold cursor-pointer"
                >
                  −
                </button>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={tankConfig.alturaBocalCm}
                  onChange={(e) => {
                    const val = Number(e.target.value.replace(',', '.'));
                    if (!Number.isNaN(val) && val >= 0 && val <= 100) {
                      onChangeBocalCm(val);
                    }
                  }}
                  aria-label="Tamanho do bocal do tanque em centímetros"
                  className="w-16 px-1.5 py-0.5 rounded-sm bg-light-surface-container-low border border-light-secondary font-mono text-mono-sm text-light-on-surface text-center tabular-nums focus:outline-none"
                />
                <span className="font-mono text-mono-sm text-light-on-surface-variant">cm</span>
                <button
                  type="button"
                  onClick={() => adjustBocal(0.5)}
                  aria-label="Aumentar tamanho do bocal em 0,5 cm"
                  className="w-6 h-6 rounded-full bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high inline-flex items-center justify-center font-mono text-mono-sm font-bold cursor-pointer"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => setEditingBocal(false)}
                  aria-label="Concluir ajuste do bocal"
                  className="ml-1 px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                >
                  OK
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingBocal(true)}
                title="Clique para alterar o tamanho do bocal do tanque"
                className="inline-flex items-center gap-1 font-mono text-mono-sm font-bold text-light-on-surface hover:text-light-secondary transition-colors cursor-pointer tabular-nums"
              >
                <span>{formatNumberBR(tankConfig.alturaBocalCm, 1)} cm</span>
                <Icon name="edit" className="text-label-sm text-light-secondary" />
              </button>
            )}
            <span className="hidden sm:inline text-light-outline-variant mx-1" aria-hidden="true">
              •
            </span>
            <button
              type="button"
              onClick={onEditCalibration}
              title="Ajustar todos os parâmetros do tanque"
              className="hidden sm:inline font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface tabular-nums cursor-pointer"
            >
              Inclinação {formatSignedBR(tankConfig.desnivelRefCm, 1)} cm
            </button>
          </div>
        </div>

        {/* Desktop Tank SVG */}
        <div className="hidden md:block w-full max-w-2xl relative">
          <svg
            viewBox="0 0 676 220"
            className="w-full h-auto"
            role="img"
            aria-label={`Tanque cilíndrico horizontal com ${formatNumberBR(
              Math.round(record.volumeCalcL)
            )} litros de óleo diesel, equivalente a ${formatNumberBR(
              clampedPct,
              1
            )}% da capacidade total de ${formatNumberBR(Math.round(capacidadeTotalL))} litros`}
          >
            <defs>
              <clipPath id="tank-body-clip">
                <rect x="60" y="28" width="520" height="168" rx="84" ry="84" />
              </clipPath>
              {/* Authentic Golden-Amber Diesel Oil Vertical Depth Gradient */}
              <linearGradient id="diesel-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={dieselTop} stopOpacity="0.94" />
                <stop offset="28%" stopColor="#DC9616" stopOpacity="0.96" />
                <stop offset="68%" stopColor={dieselMid} stopOpacity="0.98" />
                <stop offset="100%" stopColor={dieselDeep} stopOpacity="1" />
              </linearGradient>
              {/* Subtle horizontal cylinder specular highlight on the oil */}
              <linearGradient id="diesel-sheen" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#3B1E02" stopOpacity="0.28" />
                <stop offset="16%" stopColor="#FFE99B" stopOpacity="0.16" />
                <stop offset="50%" stopColor="#FFF2BF" stopOpacity="0.06" />
                <stop offset="84%" stopColor="#FFE99B" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#3B1E02" stopOpacity="0.28" />
              </linearGradient>
              {/* Oil meniscus glow band just under the surface */}
              <linearGradient id="diesel-meniscus-glow" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF3C4" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#F5C344" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Sensor Neck / Bocal (altura proporcional ao parâmetro alturaBocalCm) */}
            <rect
              x="176"
              y={bocalTopY}
              width="48"
              height={bocalHeightPx}
              rx="6"
              fill={neckFill}
              stroke={tickStroke}
              strokeWidth="2"
              style={{ transition: 'y 220ms ease-out, height 220ms ease-out' }}
            />
            <line
              x1="200"
              y1="28"
              x2="200"
              y2={Math.max(38, desktopLiquidY - 1)}
              stroke={beamColor}
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <ellipse
              cx="200"
              cy={desktopLiquidY}
              rx="11"
              ry="2.6"
              fill="none"
              stroke={dieselMeniscus}
              strokeWidth="1.6"
              opacity={hovered ? 1 : 0.78}
            />

            {/* Tank Outer Shell */}
            <rect
              x="60"
              y="28"
              width="520"
              height="168"
              rx="84"
              ry="84"
              fill={shellFill}
              stroke={shellStroke}
              strokeWidth="2.5"
            />

            {/* Liquid Level + Specular Oil Layer + Threshold Dashed Lines inside tank */}
            <g clipPath="url(#tank-body-clip)">
              <rect
                x="60"
                y={desktopLiquidY}
                width="520"
                height={Math.max(0, desktopLiquidH)}
                fill="url(#diesel-fill)"
                style={{ transition: 'y 400ms ease-out, height 400ms ease-out' }}
              />
              {/* Cylindrical oil curvature & depth shading */}
              <rect
                x="60"
                y={desktopLiquidY}
                width="520"
                height={Math.max(0, desktopLiquidH)}
                fill="url(#diesel-sheen)"
                style={{ transition: 'y 400ms ease-out, height 400ms ease-out' }}
              />
              {/* Meniscus refraction highlight right below the oil surface */}
              {desktopLiquidH > 6 && (
                <rect
                  x="60"
                  y={desktopLiquidY}
                  width="520"
                  height={Math.min(14, desktopLiquidH)}
                  fill="url(#diesel-meniscus-glow)"
                />
              )}
              <line
                x1="60"
                y1={desktopLiquidY}
                x2="580"
                y2={desktopLiquidY}
                stroke={dieselMeniscus}
                strokeWidth="2.5"
                style={{ transition: 'transform 400ms ease-out' }}
              />

              {/* Gatilho Normal */}
              <line
                x1="60"
                y1={desktopNormalY}
                x2="580"
                y2={desktopNormalY}
                stroke={normalLineColor}
                strokeOpacity="0.72"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
              {/* Gatilho Atenção */}
              <line
                x1="60"
                y1={desktopWarnY}
                x2="580"
                y2={desktopWarnY}
                stroke={warnLineColor}
                strokeOpacity="0.9"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
            </g>

            {/* Right-side Threshold Labels */}
            <g fontFamily="Space Mono, monospace" fontSize="10">
              <line
                x1="584"
                y1={desktopNormalY}
                x2="594"
                y2={desktopNormalY}
                stroke={normalLineColor}
                strokeWidth="1.5"
              />
              <text x="598" y={desktopNormalY + 3.5} fill={normalLineColor} fontWeight="700">
                {tankConfig.gatilhoVerde}% Normal
              </text>

              <line
                x1="584"
                y1={desktopWarnY}
                x2="594"
                y2={desktopWarnY}
                stroke={warnLineColor}
                strokeWidth="1.5"
              />
              <text x="598" y={desktopWarnY + 3.5} fill={warnLineColor} fontWeight="700">
                {tankConfig.gatilhoAmarelo}% Atenção
              </text>
            </g>

            {/* Graduation Scale on Left */}
            <g fill={textMuted} fontFamily="Space Mono, monospace" fontSize="11">
              <line x1="40" y1="28" x2="52" y2="28" stroke={tickStroke} strokeWidth="1.5" />
              <text x="8" y="32">100%</text>
              <line x1="44" y1="112" x2="52" y2="112" stroke={tickStroke} strokeWidth="1.5" />
              <text x="14" y="116">50%</text>
              <line x1="40" y1="196" x2="52" y2="196" stroke={tickStroke} strokeWidth="1.5" />
              <text x="20" y="200">0%</text>
            </g>

            {/* Centered Volume Readout Card */}
            <rect
              x="210"
              y="66"
              width="220"
              height="88"
              rx="16"
              fill={readoutBg}
              fillOpacity="0.96"
              stroke={shellStroke}
              strokeWidth="1.5"
            />
            <text
              x="320"
              y="106"
              textAnchor="middle"
              fill={textMain}
              fontFamily="Space Grotesk, sans-serif"
              fontSize="32"
              fontWeight="700"
            >
              {formatNumberBR(Math.round(record.volumeCalcL))} L
            </text>
            <text
              x="320"
              y="134"
              textAnchor="middle"
              fill={accentText}
              fontFamily="Space Mono, monospace"
              fontSize="13"
              fontWeight="700"
            >
              {formatNumberBR(clampedPct, 1)}% de {formatNumberBR(Math.round(capacidadeTotalL))} L
            </text>
          </svg>

          {hovered && (
            <div className="hidden md:flex absolute top-2 right-2 items-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-md bg-light-inverse-surface text-light-inverse-on-surface text-label-sm font-mono tabular-nums pointer-events-none shadow-sm">
              <span>
                Vazio:{' '}
                {record.distanciaCm !== null
                  ? `${formatNumberBR(record.distanciaCm, 1)} cm`
                  : '—'}
              </span>
              <span aria-hidden="true">•</span>
              <span>
                Som:{' '}
                {record.velocidadeSomMs !== null
                  ? `${formatNumberBR(record.velocidadeSomMs, 1)} m/s`
                  : '—'}
              </span>
            </div>
          )}
        </div>

        {/* Mobile Tank SVG */}
        <div className="md:hidden w-full">
          <svg
            viewBox="0 0 340 150"
            className="w-full h-auto"
            role="img"
            aria-label={`Tanque com ${formatNumberBR(
              Math.round(record.volumeCalcL)
            )} litros de óleo diesel, ${formatNumberBR(clampedPct, 1)}% de capacidade`}
          >
            <defs>
              <clipPath id="m-tank-clip">
                <rect x="20" y="20" width="300" height="112" rx="56" ry="56" />
              </clipPath>
              <linearGradient id="m-diesel-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={dieselTop} stopOpacity="0.94" />
                <stop offset="30%" stopColor="#DC9616" stopOpacity="0.96" />
                <stop offset="70%" stopColor={dieselMid} stopOpacity="0.98" />
                <stop offset="100%" stopColor={dieselDeep} stopOpacity="1" />
              </linearGradient>
              <linearGradient id="m-diesel-sheen" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#3B1E02" stopOpacity="0.26" />
                <stop offset="20%" stopColor="#FFE99B" stopOpacity="0.16" />
                <stop offset="80%" stopColor="#FFE99B" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#3B1E02" stopOpacity="0.26" />
              </linearGradient>
            </defs>
            <rect
              x="92"
              y={mobileBocalY}
              width="32"
              height={mobileBocalH}
              rx="4"
              fill={neckFill}
              stroke={tickStroke}
              strokeWidth="1.5"
            />
            <rect
              x="20"
              y="20"
              width="300"
              height="112"
              rx="56"
              ry="56"
              fill={shellFill}
              stroke={shellStroke}
              strokeWidth="2"
            />
            <g clipPath="url(#m-tank-clip)">
              <rect
                x="20"
                y={mobileLiquidY}
                width="300"
                height={Math.max(0, mobileLiquidH)}
                fill="url(#m-diesel-fill)"
              />
              <rect
                x="20"
                y={mobileLiquidY}
                width="300"
                height={Math.max(0, mobileLiquidH)}
                fill="url(#m-diesel-sheen)"
              />
              <line
                x1="20"
                y1={mobileLiquidY}
                x2="320"
                y2={mobileLiquidY}
                stroke={dieselMeniscus}
                strokeWidth="2"
              />
              <line
                x1="20"
                y1={mobileNormalY}
                x2="320"
                y2={mobileNormalY}
                stroke={normalLineColor}
                strokeOpacity="0.7"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <line
                x1="20"
                y1={mobileWarnY}
                x2="320"
                y2={mobileWarnY}
                stroke={warnLineColor}
                strokeOpacity="0.88"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
            </g>
            <rect
              x="85"
              y="44"
              width="170"
              height="62"
              rx="12"
              fill={readoutBg}
              fillOpacity="0.96"
              stroke={shellStroke}
              strokeWidth="1.5"
            />
            <text
              x="170"
              y="74"
              textAnchor="middle"
              fill={textMain}
              fontFamily="Space Grotesk, sans-serif"
              fontSize="24"
              fontWeight="700"
            >
              {formatNumberBR(Math.round(record.volumeCalcL))} L
            </text>
            <text
              x="170"
              y="94"
              textAnchor="middle"
              fill={accentText}
              fontFamily="Space Mono, monospace"
              fontSize="11"
              fontWeight="700"
            >
              {formatNumberBR(clampedPct, 1)}% de {formatNumberBR(Math.round(capacidadeTotalL))} L
            </text>
          </svg>
        </div>

        {/* Calibration Comparison Strip */}
        <div className="w-full grid grid-cols-2 md:flex md:flex-wrap items-center justify-center gap-gutter-sm md:gap-gutter-xl pt-gutter-sm border-t border-light-outline-variant text-center md:text-left">
          <div className="flex flex-col md:flex-row md:items-center md:gap-gutter-sm">
            <span className="hidden md:inline-flex">
              <Icon name="height" className="text-title-md text-light-secondary" />
            </span>
            <span className="font-label text-label-sm md:font-body md:text-body-md text-light-on-surface-variant">
              <span className="md:hidden">Lâmina Sensor</span>
              <span className="hidden md:inline">Lâmina Sensor:</span>
            </span>
            <span className="font-mono text-mono-md font-bold text-light-on-surface tabular-nums">
              {formatNumberBR(record.alturaCalcCm, 1)} cm
            </span>
          </div>

          <button
            type="button"
            onClick={onEditCalibration}
            title="Clique para ajustar parâmetros e inclinação do tanque"
            className="flex flex-col md:flex-row md:items-center md:gap-gutter-sm rounded-sm px-gutter-xs py-gutter-xs -my-gutter-xs hover:bg-light-surface-container transition-colors duration-state-change cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
          >
            <span className="hidden md:inline-flex">
              <Icon name="straighten" className="text-title-md text-light-tertiary" />
            </span>
            <span className="font-label text-label-sm md:font-body md:text-body-md text-light-on-surface-variant">
              <span className="md:hidden">Régua (Visita)</span>
              <span className="hidden md:inline">Régua (Visita):</span>
            </span>
            <span className="font-mono text-mono-md font-bold text-light-on-surface tabular-nums inline-flex items-center justify-center gap-1">
              {formatNumberBR(record.laminaVisitaCm, 1)} cm
              <Icon
                name="edit"
                className="text-label-sm text-light-on-surface-variant opacity-70"
              />
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
