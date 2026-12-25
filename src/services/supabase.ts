export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://sfvbwgmwyrfsnmehsjbt.supabase.co';

export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNmdmJ3Z213eXJmc25tZWhzamJ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxMTIxMzcsImV4cCI6MjEwODY4ODEzN30.7o4pfXEAjBLuzJ598djf-VsdZ7-qj0fvePOn369REPM';

function buildHeaders(jsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
  };
  if (jsonBody) {
    headers['Content-Type'] = 'application/json';
    headers['Prefer'] = 'return=minimal';
  }
  return headers;
}

export interface RawLeitura {
  id: number;
  criado_em?: string;
  created_at?: string;
  data_hora?: string;
  timestamp?: string;
  distancia_cm?: number | string | null;
  nivel_agua_cm?: number | string | null;
  percentual?: number | string | null;
  volume_litros?: number | string | null;
  temperatura_c?: number | string | null;
  volume_20c_litros?: number | string | null;
  velocidade_som_ms?: number | string | null;
  origem?: string | null;
  [key: string]: unknown;
}

export interface RawAbastecimento {
  id: number;
  criado_em?: string;
  created_at?: string;
  data_hora?: string;
  timestamp?: string;
  data_evento?: string | null;
  hora_inicio?: string | null;
  hora_fim?: string | null;
  duracao_segundos?: number | string | null;
  tipo_evento?: string | null;
  volume_inicial_l?: number | string | null;
  volume_final_l?: number | string | null;
  volume_movimentado_l?: number | string | null;
  volume_20c_movimentado_l?: number | string | null;
  nivel_inicial_cm?: number | string | null;
  nivel_final_cm?: number | string | null;
  temperatura_c?: number | string | null;
  origem?: string | null;
  [key: string]: unknown;
}

export interface ControleTanque {
  inspecionar_agora: boolean;
  horarios_agendados: string;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function carregarLeituras(limite = 2000): Promise<RawLeitura[]> {
  const url = `${SUPABASE_URL}/rest/v1/leituras_nivel_agua?select=*&order=id.desc&limit=${limite}`;
  const res = await fetchWithTimeout(url, { headers: buildHeaders() }, 12000);
  if (!res.ok) {
    throw new Error(`Erro ao carregar leituras do Supabase (HTTP ${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function carregarAbastecimentos(limite = 500): Promise<RawAbastecimento[]> {
  const url = `${SUPABASE_URL}/rest/v1/eventos_abastecimento?select=*&order=id.desc&limit=${limite}`;
  try {
    const res = await fetchWithTimeout(url, { headers: buildHeaders() }, 12000);
    if (res.status === 404) return [];
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function obterControleTanque(): Promise<ControleTanque> {
  const url = `${SUPABASE_URL}/rest/v1/controle_tanque?id=eq.1&select=inspecionar_agora,horarios_agendados`;
  try {
    const res = await fetchWithTimeout(url, { headers: buildHeaders() }, 8000);
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        return {
          inspecionar_agora: Boolean(rows[0].inspecionar_agora),
          horarios_agendados: String(rows[0].horarios_agendados ?? '07:00,12:00,18:00'),
        };
      }
    }
  } catch {
    // Return fallback
  }
  return { inspecionar_agora: false, horarios_agendados: '07:00,12:00,18:00' };
}

export async function solicitarInspecaoRemota(): Promise<boolean> {
  const url = `${SUPABASE_URL}/rest/v1/controle_tanque?id=eq.1`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'PATCH',
        headers: buildHeaders(true),
        body: JSON.stringify({ inspecionar_agora: true }),
      },
      8000
    );
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
}

export async function atualizarHorariosAgendados(horarios: string): Promise<boolean> {
  const url = `${SUPABASE_URL}/rest/v1/controle_tanque?id=eq.1`;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'PATCH',
        headers: buildHeaders(true),
        body: JSON.stringify({ horarios_agendados: horarios }),
      },
      8000
    );
    return res.status >= 200 && res.status < 300;
  } catch {
    return false;
  }
}
