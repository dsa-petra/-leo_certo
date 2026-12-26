export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://sfvbwgmwyrfsnmehsjbt.supabase.co';

export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNmdmJ3Z213eXJmc25tZWhzamJ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxMTIxMzcsImV4cCI6MjEwODY4ODEzN30.7o4pfXEAjBLuzJ598djf-VsdZ7-qj0fvePOn369REPM';

let activeAccessToken: string | null = null;

export function setAuthAccessToken(token: string | null): void {
  activeAccessToken = token;
}

function buildHeaders(jsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${activeAccessToken || SUPABASE_KEY}`,
  };
  if (jsonBody) {
    headers['Content-Type'] = 'application/json';
    headers['Prefer'] = 'return=minimal';
  }
  return headers;
}

export interface AuthUser {
  id: string;
  email: string;
  nome: string;
  cargo: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: AuthUser;
}

function parseAuthUser(raw: Record<string, unknown> | null | undefined): AuthUser | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id : '';
  const email = typeof raw.email === 'string' ? raw.email : '';
  if (!id || !email) return null;
  const meta =
    raw.user_metadata && typeof raw.user_metadata === 'object'
      ? (raw.user_metadata as Record<string, unknown>)
      : {};
  const nomeRaw = typeof meta.nome === 'string' ? meta.nome.trim() : '';
  const cargoRaw = typeof meta.cargo === 'string' ? meta.cargo.trim() : '';
  return {
    id,
    email,
    nome: nomeRaw || email.split('@')[0],
    cargo: cargoRaw || 'Operador',
  };
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials') || lower.includes('invalid_grant')) {
    return 'E-mail ou senha incorretos.';
  }
  if (lower.includes('email not confirmed')) {
    return 'E-mail ainda não confirmado. Verifique sua caixa de entrada ou desative a confirmação de e-mail no Supabase.';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'Este e-mail já está cadastrado no sistema.';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Informe um endereço de e-mail válido.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }
  if (lower.includes('signup is disabled')) {
    return 'O cadastro de novos usuários está desativado nas configurações do Supabase.';
  }
  if (lower.includes('new password should be different')) {
    return 'A nova senha precisa ser diferente da senha atual.';
  }
  return message || 'Não foi possível concluir a autenticação.';
}

async function extractErrorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as Record<string, unknown>;
    const raw =
      (typeof body.error_description === 'string' && body.error_description) ||
      (typeof body.msg === 'string' && body.msg) ||
      (typeof body.message === 'string' && body.message) ||
      (typeof body.error === 'string' && body.error) ||
      `Erro HTTP ${res.status}`;
    return translateAuthError(raw);
  } catch {
    return `Erro ao comunicar com o servidor de autenticação (HTTP ${res.status}).`;
  }
}

export async function autenticarUsuario(email: string, password: string): Promise<AuthSession> {
  const url = `${SUPABASE_URL}/auth/v1/token?grant_type=password`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    },
    12000
  );

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }

  const data = (await res.json()) as Record<string, unknown>;
  const accessToken = typeof data.access_token === 'string' ? data.access_token : '';
  const refreshToken = typeof data.refresh_token === 'string' ? data.refresh_token : '';
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600;
  const user = parseAuthUser(data.user as Record<string, unknown>);

  if (!accessToken || !user) {
    throw new Error('Resposta de autenticação inválida do Supabase.');
  }

  return {
    accessToken,
    refreshToken,
    expiresAt: Date.now() + expiresIn * 1000,
    user,
  };
}

export interface CadastroResultado {
  session: AuthSession | null;
  requiresEmailConfirmation: boolean;
  userEmail: string;
}

export async function cadastrarUsuario(params: {
  nome: string;
  cargo: string;
  email: string;
  password: string;
}): Promise<CadastroResultado> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanNome = params.nome.trim().slice(0, 80);
  const cleanCargo = params.cargo.trim().slice(0, 40) || 'Operador';

  const url = `${SUPABASE_URL}/auth/v1/signup`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: cleanEmail,
        password: params.password,
        data: {
          nome: cleanNome,
          cargo: cleanCargo,
        },
      }),
    },
    12000
  );

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }

  const data = (await res.json()) as Record<string, unknown>;
  const accessToken = typeof data.access_token === 'string' ? data.access_token : '';
  const refreshToken = typeof data.refresh_token === 'string' ? data.refresh_token : '';
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600;
  const user = parseAuthUser(
    (data.user as Record<string, unknown>) || (data as Record<string, unknown>)
  );

  if (accessToken && user) {
    return {
      session: {
        accessToken,
        refreshToken,
        expiresAt: Date.now() + expiresIn * 1000,
        user,
      },
      requiresEmailConfirmation: false,
      userEmail: user.email,
    };
  }

  return {
    session: null,
    requiresEmailConfirmation: true,
    userEmail: cleanEmail,
  };
}

export async function recuperarSenha(email: string): Promise<void> {
  const url = `${SUPABASE_URL}/auth/v1/recover`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    },
    12000
  );

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }
}

export async function atualizarMinhaSenha(newPassword: string): Promise<void> {
  if (!activeAccessToken) {
    throw new Error('Sessão expirada. Faça login novamente.');
  }
  const url = `${SUPABASE_URL}/auth/v1/user`;
  const res = await fetchWithTimeout(
    url,
    {
      method: 'PUT',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${activeAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: newPassword }),
    },
    12000
  );

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res));
  }
}

export async function encerrarSessao(): Promise<void> {
  if (!activeAccessToken) return;
  const token = activeAccessToken;
  activeAccessToken = null;
  try {
    await fetchWithTimeout(
      `${SUPABASE_URL}/auth/v1/logout`,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${token}`,
        },
      },
      6000
    );
  } catch {
    // Ignore network failures on logout after clearing client token
  }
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
