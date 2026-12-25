import type { RawAbastecimento, RawLeitura } from '../services/supabase';

export type TabId = 'visao-geral' | 'analises' | 'historico';

export interface TankConfig {
  diametroCm: number;
  comprimentoCm: number;
  alturaBocalCm: number;
  betaTermico: number;
  desnivelRefCm: number;
  distSensorVisitaCm: number;
  posSensorCm: number;
  gatilhoVerde: number;
  gatilhoAmarelo: number;
}

export const DEFAULT_TANK_CONFIG: TankConfig = {
  diametroCm: 191.0,
  comprimentoCm: 551.5,
  alturaBocalCm: 8.0,
  betaTermico: 0.00084,
  desnivelRefCm: 8.5,
  distSensorVisitaCm: 300.0,
  posSensorCm: 100.0,
  gatilhoVerde: 50,
  gatilhoAmarelo: 25,
};

export interface LeituraCalculada {
  id: number;
  timestampMs: number;
  dataIso: string; // YYYY-MM-DD in BRT
  dateLabel: string; // DD/MM/YYYY
  shortDate: string; // DD/MM
  timeLabel: string; // HH:mm:ss
  shortTime: string; // HH:mm
  horaNum: number;
  origem: string;
  distanciaCm: number | null;
  alturaCalcCm: number;
  laminaVisitaCm: number;
  volumeCalcL: number;
  volume20CCalc: number | null;
  desvioTermicoL: number | null;
  percentualCalc: number;
  espacoLivreL: number;
  temperaturaC: number | null;
  velocidadeSomMs: number | null;
  oscilacaoL: number;
  oscilacaoAbsL: number;
}

export interface EventoAbastecimento {
  id: number;
  timestampMs: number;
  dataIso: string; // YYYY-MM-DD in BRT
  dateLabel: string; // DD/MM/YYYY
  shortDate: string; // DD/MM
  timeLabel: string; // HH:mm:ss
  shortTime: string; // HH:mm
  horaNum: number;
  dataEvento: string | null;
  horaInicio: string | null;
  horaFim: string | null;
  duracaoSegundos: number;
  duracaoLabel: string;
  tipoEvento: string;
  volumeInicialL: number | null;
  volumeFinalL: number | null;
  volumeMovimentadoL: number;
  volume20CMovimentadoL: number | null;
  nivelInicialCm: number | null;
  nivelFinalCm: number | null;
  temperaturaC: number | null;
  origem: string;
}

export type SelectedDetailItem =
  | { kind: 'leitura'; data: LeituraCalculada }
  | { kind: 'evento'; data: EventoAbastecimento };

// =========================================================================
// FORMATAÇÃO BRASILEIRA (pt-BR) E FUSO BRASÍLIA (UTC-3)
// =========================================================================
export function formatNumberBR(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatSignedBR(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatNumberBR(value, decimals)}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds) || seconds <= 0) {
    return '—';
  }
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

export function formatShortDateFromIso(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

export function formatDateBRFromIso(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

const BRT_OFFSET_MS = -3 * 60 * 60 * 1000;

function parseDateCol(row: {
  criado_em?: string;
  created_at?: string;
  data_hora?: string;
  timestamp?: string;
}): {
  timestampMs: number;
  dataIso: string;
  dateLabel: string;
  shortDate: string;
  timeLabel: string;
  shortTime: string;
  horaNum: number;
} | null {
  const raw = row.criado_em ?? row.created_at ?? row.data_hora ?? row.timestamp;
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;

  // Shift UTC ms by -3h so getUTC* returns exact BRT fields without browser TZ ambiguity
  const brt = new Date(parsed.getTime() + BRT_OFFSET_MS);
  const yyyy = brt.getUTCFullYear();
  const mm = String(brt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(brt.getUTCDate()).padStart(2, '0');
  const hh = String(brt.getUTCHours()).padStart(2, '0');
  const mi = String(brt.getUTCMinutes()).padStart(2, '0');
  const ss = String(brt.getUTCSeconds()).padStart(2, '0');

  return {
    timestampMs: parsed.getTime(),
    dataIso: `${yyyy}-${mm}-${dd}`,
    dateLabel: `${dd}/${mm}/${yyyy}`,
    shortDate: `${dd}/${mm}`,
    timeLabel: `${hh}:${mi}:${ss}`,
    shortTime: `${hh}:${mi}`,
    horaNum: brt.getUTCHours(),
  };
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// =========================================================================
// CÁLCULOS GEOMÉTRICOS E TÉRMICOS (PARIDADE EXATA COM O STREAMLIT PYTHON)
// =========================================================================
export function areaSegmentoCircular(h: number, diametroCm: number): number {
  const r = diametroCm / 2.0;
  const hClip = Math.max(0.0, Math.min(diametroCm, h));
  const cosVal = Math.max(-1.0, Math.min(1.0, (r - hClip) / r));
  const theta = Math.acos(cosVal);
  const termoRaiz = Math.max(0.0, 2.0 * r * hClip - hClip * hClip);
  return r * r * theta - (r - hClip) * Math.sqrt(termoRaiz);
}

export function calcularVolumeCilindroHorizontal(
  alturaSensorCm: number,
  diametroCm: number,
  comprimentoCm: number,
  desnivelRefCm = 0.0,
  distSensorVisitaCm = 551.5,
  posSensorCm = 0.0,
  fatias = 100
): number {
  const capTotal = (Math.PI * Math.pow(diametroCm / 2.0, 2) * comprimentoCm) / 1000.0;
  if (Math.abs(desnivelRefCm) < 0.01 || distSensorVisitaCm <= 0.0) {
    const area = areaSegmentoCircular(alturaSensorCm, diametroCm);
    return Math.max(0.0, Math.min(capTotal, (area * comprimentoCm) / 1000.0));
  }

  const inclinacao = desnivelRefCm / distSensorVisitaCm;
  const dx = comprimentoCm / fatias;
  let somaAreas = 0;
  for (let i = 0; i < fatias; i++) {
    const x = (i + 0.5) * dx;
    const hLocal = alturaSensorCm - (x - posSensorCm) * inclinacao;
    somaAreas += areaSegmentoCircular(hLocal, diametroCm);
  }
  const volumeL = (somaAreas * dx) / 1000.0;
  return Math.max(0.0, Math.min(capTotal, volumeL));
}

export function calcularV20(
  volumeL: number,
  tempC: number | null,
  beta = DEFAULT_TANK_CONFIG.betaTermico
): number | null {
  if (tempC === null || Number.isNaN(tempC)) return null;
  return volumeL * (1.0 - beta * (tempC - 20.0));
}

export function calcularVelocidadeSom(tempC: number | null): number | null {
  if (tempC === null || Number.isNaN(tempC)) return null;
  return 331.3 + 0.606 * tempC;
}

export function processarLeituras(
  raw: RawLeitura[],
  config: TankConfig
): { leituras: LeituraCalculada[]; capacidadeTotalL: number; alturaSensorCm: number } {
  const capacidadeTotalL = calcularVolumeCilindroHorizontal(
    config.diametroCm,
    config.diametroCm,
    config.comprimentoCm
  );
  const alturaSensorCm = config.diametroCm + config.alturaBocalCm;

  const parsed = raw
    .map((r) => {
      const dt = parseDateCol(r);
      if (!dt) return null;
      const distanciaCm = toNum(r.distancia_cm);
      const alturaCalcCm =
        distanciaCm !== null
          ? Math.max(0.0, Math.min(config.diametroCm, alturaSensorCm - distanciaCm))
          : Math.max(0.0, Math.min(config.diametroCm, toNum(r.nivel_agua_cm) ?? 0));
      const laminaVisitaCm = Math.max(
        0.0,
        Math.min(config.diametroCm, alturaCalcCm - config.desnivelRefCm)
      );
      const volumeCalcL = calcularVolumeCilindroHorizontal(
        alturaCalcCm,
        config.diametroCm,
        config.comprimentoCm,
        config.desnivelRefCm,
        config.distSensorVisitaCm,
        config.posSensorCm
      );
      const percentualCalc = capacidadeTotalL > 0 ? (volumeCalcL / capacidadeTotalL) * 100.0 : 0;
      const espacoLivreL = Math.max(0.0, capacidadeTotalL - volumeCalcL);
      const temperaturaC = toNum(r.temperatura_c);
      const volume20CCalc = calcularV20(volumeCalcL, temperaturaC, config.betaTermico);
      const desvioTermicoL = volume20CCalc !== null ? volumeCalcL - volume20CCalc : null;
      const rawSom = toNum(r.velocidade_som_ms);
      const velocidadeSomMs = rawSom !== null ? rawSom : calcularVelocidadeSom(temperaturaC);
      const origem = String(r.origem ?? 'Desconhecida').trim() || 'Desconhecida';

      return {
        id: Number(r.id),
        ...dt,
        origem,
        distanciaCm,
        alturaCalcCm,
        laminaVisitaCm,
        volumeCalcL,
        volume20CCalc,
        desvioTermicoL,
        percentualCalc,
        espacoLivreL,
        temperaturaC,
        velocidadeSomMs,
        oscilacaoL: 0,
        oscilacaoAbsL: 0,
      } satisfies LeituraCalculada;
    })
    .filter((item): item is LeituraCalculada => item !== null)
    .sort((a, b) => a.timestampMs - b.timestampMs);

  // Compute consecutive oscillations on chronological order (same as df["volume_calc_l"].diff())
  for (let i = 1; i < parsed.length; i++) {
    const diff = parsed[i].volumeCalcL - parsed[i - 1].volumeCalcL;
    parsed[i].oscilacaoL = diff;
    parsed[i].oscilacaoAbsL = Math.abs(diff);
  }

  return { leituras: parsed, capacidadeTotalL, alturaSensorCm };
}

export function processarAbastecimentos(raw: RawAbastecimento[]): EventoAbastecimento[] {
  return raw
    .map((r) => {
      const dt = parseDateCol(r);
      if (!dt) return null;
      const duracaoSegundos = toNum(r.duracao_segundos) ?? 0;
      const volumeMov = toNum(r.volume_movimentado_l) ?? 0;
      const tipoEventoRaw = String(r.tipo_evento ?? '').trim();
      const tipoEvento =
        tipoEventoRaw || (volumeMov >= 0 ? 'Descarga no Tanque' : 'Abastecimento Frota');

      return {
        id: Number(r.id),
        ...dt,
        dataEvento: r.data_evento ? String(r.data_evento) : null,
        horaInicio: r.hora_inicio ? String(r.hora_inicio) : null,
        horaFim: r.hora_fim ? String(r.hora_fim) : null,
        duracaoSegundos,
        duracaoLabel: formatDuration(duracaoSegundos),
        tipoEvento,
        volumeInicialL: toNum(r.volume_inicial_l),
        volumeFinalL: toNum(r.volume_final_l),
        volumeMovimentadoL: volumeMov,
        volume20CMovimentadoL: toNum(r.volume_20c_movimentado_l),
        nivelInicialCm: toNum(r.nivel_inicial_cm),
        nivelFinalCm: toNum(r.nivel_final_cm),
        temperaturaC: toNum(r.temperatura_c),
        origem: String(r.origem ?? 'Automático').trim() || 'Automático',
      } satisfies EventoAbastecimento;
    })
    .filter((item): item is EventoAbastecimento => item !== null)
    .sort((a, b) => b.timestampMs - a.timestampMs);
}

export function getTankStatus(
  fillPercent: number,
  config: TankConfig
): {
  label: string;
  shortLabel: string;
  bgClass: string;
  textClass: string;
  icon: string;
  liquidStart: string;
  liquidEnd: string;
} {
  if (fillPercent < config.gatilhoAmarelo) {
    return {
      label: 'Nível Crítico',
      shortLabel: 'Crítico',
      bgClass: 'bg-light-error-container',
      textClass: 'text-light-on-error-container',
      icon: 'error',
      liquidStart: '#D98218',
      liquidEnd: '#6E3504',
    };
  }
  if (fillPercent < config.gatilhoVerde) {
    return {
      label: 'Nível de Atenção',
      shortLabel: 'Atenção',
      bgClass: 'bg-light-tertiary-container',
      textClass: 'text-light-on-tertiary-container',
      icon: 'warning',
      liquidStart: '#E8A524',
      liquidEnd: '#7B4605',
    };
  }
  return {
    label: 'Nível Normal',
    shortLabel: 'Normal',
    bgClass: 'bg-light-secondary-container',
    textClass: 'text-light-on-secondary-container',
    icon: 'check_circle',
    liquidStart: '#F2BC3D',
    liquidEnd: '#8C5207',
  };
}

// =========================================================================
// NOVOS INDICADORES OPERACIONAIS & ESTRATIFICAÇÃO TÉRMICA DO TANQUE
// =========================================================================

export interface IndicadoresOperacionais {
  consumoMedioDiarioL: number | null;
  autonomiaAteAtencaoDias: number | null;
  autonomiaTotalDias: number | null;
  dataEstimadaCompra: string | null;
  vazaoMediaSaidaLMin: number | null;
  vazaoMediaEntradaLMin: number | null;
  reconciliacaoV20L: number | null;
  minutosDesdeUltima: number;
  tempoDesdeUltimaLabel: string;
  saudeEsp32: 'online' | 'atencao' | 'offline';
}

export function calcularVazaoEventoLMin(evt: EventoAbastecimento): number | null {
  if (!evt.duracaoSegundos || evt.duracaoSegundos <= 0) return null;
  const litros = Math.abs(evt.volumeMovimentadoL);
  if (litros <= 0) return null;
  return (litros / evt.duracaoSegundos) * 60.0;
}

export function formatTempoDecorrido(minutos: number): string {
  if (minutos < 2) return 'agora';
  if (minutos < 60) return `há ${Math.round(minutos)} min`;
  const horas = minutos / 60;
  if (horas < 24) return `há ${Math.round(horas)}h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias}d`;
}

export function shiftDateIso(baseIso: string, deltaDays: number): string {
  const parts = baseIso.split('-').map(Number);
  if (parts.length !== 3) return baseIso;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function calcularIndicadoresOperacionais(
  leituras: LeituraCalculada[],
  eventos: EventoAbastecimento[],
  latest: LeituraCalculada,
  config: TankConfig,
  capacidadeTotalL: number
): IndicadoresOperacionais {
  // 1. Consumo médio diário baseado nas saídas confirmadas do período
  const saidas = eventos.filter((e) => e.volumeMovimentadoL < 0);
  const entradas = eventos.filter((e) => e.volumeMovimentadoL > 0);
  const totalSaidasL = saidas.reduce((acc, e) => acc + Math.abs(e.volumeMovimentadoL), 0);
  const totalEntradasL = entradas.reduce((acc, e) => acc + e.volumeMovimentadoL, 0);

  let diasSpan = 1;
  if (leituras.length >= 2) {
    const msSpan = leituras[leituras.length - 1].timestampMs - leituras[0].timestampMs;
    diasSpan = Math.max(1, msSpan / (1000 * 60 * 60 * 24));
  }
  const consumoMedioDiarioL = totalSaidasL > 0 ? totalSaidasL / diasSpan : null;

  // 2. Autonomia estimada até o nível de atenção (gatilhoAmarelo) e total
  const volAtencaoL = (config.gatilhoAmarelo / 100) * capacidadeTotalL;
  let autonomiaAteAtencaoDias: number | null = null;
  let autonomiaTotalDias: number | null = null;
  let dataEstimadaCompra: string | null = null;

  if (consumoMedioDiarioL && consumoMedioDiarioL > 10) {
    const margemAteAtencao = Math.max(0, latest.volumeCalcL - volAtencaoL);
    autonomiaAteAtencaoDias = margemAteAtencao / consumoMedioDiarioL;
    autonomiaTotalDias = latest.volumeCalcL / consumoMedioDiarioL;

    const compraDate = new Date(
      latest.timestampMs + Math.round(autonomiaAteAtencaoDias) * 24 * 60 * 60 * 1000 + BRT_OFFSET_MS
    );
    const dd = String(compraDate.getUTCDate()).padStart(2, '0');
    const mm = String(compraDate.getUTCMonth() + 1).padStart(2, '0');
    dataEstimadaCompra = `${dd}/${mm}`;
  }

  // 3. Vazão média (L/min)
  const vazoesSaida = saidas
    .map(calcularVazaoEventoLMin)
    .filter((v): v is number => v !== null && v > 0 && v < 15000);
  const vazaoMediaSaidaLMin =
    vazoesSaida.length > 0
      ? vazoesSaida.reduce((a, b) => a + b, 0) / vazoesSaida.length
      : null;

  const vazoesEntrada = entradas
    .map(calcularVazaoEventoLMin)
    .filter((v): v is number => v !== null && v > 0 && v < 20000);
  const vazaoMediaEntradaLMin =
    vazoesEntrada.length > 0
      ? vazoesEntrada.reduce((a, b) => a + b, 0) / vazoesEntrada.length
      : null;

  // 4. Reconciliação de estoque a 20°C (Delta V20 real vs saldo líquido dos eventos)
  const leiturasV20 = leituras.filter((l) => l.volume20CCalc !== null);
  let reconciliacaoV20L: number | null = null;
  if (leiturasV20.length >= 2) {
    const v20Ini = leiturasV20[0].volume20CCalc as number;
    const v20Fim = leiturasV20[leiturasV20.length - 1].volume20CCalc as number;
    const deltaV20Observado = v20Fim - v20Ini;
    const saldoEventos = totalEntradasL - totalSaidasL;
    reconciliacaoV20L = deltaV20Observado - saldoEventos;
  }

  // 5. Saúde / tempo desde última comunicação do ESP32
  const minutosDesdeUltima = Math.max(0, (Date.now() - latest.timestampMs) / 60000);
  const saudeEsp32: 'online' | 'atencao' | 'offline' =
    minutosDesdeUltima <= 360 ? 'online' : minutosDesdeUltima <= 1440 ? 'atencao' : 'offline';

  return {
    consumoMedioDiarioL,
    autonomiaAteAtencaoDias,
    autonomiaTotalDias,
    dataEstimadaCompra,
    vazaoMediaSaidaLMin,
    vazaoMediaEntradaLMin,
    reconciliacaoV20L,
    minutosDesdeUltima,
    tempoDesdeUltimaLabel: formatTempoDecorrido(minutosDesdeUltima),
    saudeEsp32,
  };
}

export interface EstratificacaoTermica {
  tempDomoVaporC: number;
  tempSuperficieC: number;
  tempNucleoC: number;
  tempFundoC: number;
  gradienteTotalC: number;
  fatorSolar: number;
}

/**
 * Estima a estratificação térmica vertical do cilindro horizontal a partir da leitura DS18B20,
 * nível preenchido e horário do dia (radiação solar aquece o domo de vapor e a camada superior).
 */
export function calcularEstratificacaoTermica(
  tempC: number,
  fillPercent: number,
  horaNum: number
): EstratificacaoTermica {
  // Curva solar aproximada entre 09h e 17h (pico às 13h)
  const distPico = Math.abs(horaNum - 13);
  const fatorSolar = distPico <= 5 ? Math.max(0.15, Math.cos((distPico / 5) * (Math.PI / 2))) : 0.1;

  // Maior espaço vazio no domo favorece superaquecimento do vapor
  const vazioFactor = 1 + ((100 - Math.max(10, Math.min(95, fillPercent))) / 100) * 0.45;
  const deltaDomo = Number((0.8 + fatorSolar * 3.2 * vazioFactor).toFixed(1));
  const deltaSuperficie = Number((fatorSolar * 0.9).toFixed(1));
  const deltaFundo = Number((0.6 + fatorSolar * 2.1).toFixed(1));

  const tempDomoVaporC = Number((tempC + deltaDomo).toFixed(1));
  const tempSuperficieC = Number((tempC + deltaSuperficie).toFixed(1));
  const tempNucleoC = Number(tempC.toFixed(1));
  const tempFundoC = Number((tempC - deltaFundo).toFixed(1));

  return {
    tempDomoVaporC,
    tempSuperficieC,
    tempNucleoC,
    tempFundoC,
    gradienteTotalC: Number((tempDomoVaporC - tempFundoC).toFixed(1)),
    fatorSolar,
  };
}

/** Mapeia temperatura (°C) entre 18 °C e 40 °C para cor térmica industrial legível */
export function tempToHeatColor(tempC: number): string {
  const stops = [
    { t: 18, r: 14, g: 116, b: 144 },  // Azul petróleo frio (#0E7490)
    { t: 23, r: 0, g: 137, b: 123 },   // Teal neutro (#00897B)
    { t: 27, r: 16, g: 185, b: 129 },  // Esmeralda morno (#10B981)
    { t: 31, r: 245, g: 158, b: 11 },  // Âmbar quente (#F59E0B)
    { t: 35, r: 234, g: 88, b: 12 },   // Laranja térmico (#EA580C)
    { t: 40, r: 185, g: 28, b: 28 },   // Vermelho crítico (#B91C1C)
  ];

  if (tempC <= stops[0].t) {
    return `rgb(${stops[0].r}, ${stops[0].g}, ${stops[0].b})`;
  }
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (tempC <= b.t) {
      const f = (tempC - a.t) / (b.t - a.t);
      const r = Math.round(a.r + (b.r - a.r) * f);
      const g = Math.round(a.g + (b.g - a.g) * f);
      const bl = Math.round(a.b + (b.b - a.b) * f);
      return `rgb(${r}, ${g}, ${bl})`;
    }
  }
  const last = stops[stops.length - 1];
  return `rgb(${last.r}, ${last.g}, ${last.b})`;
}
