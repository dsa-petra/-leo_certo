import { useState } from 'react';
import { Icon } from './Icon';
import {
  AuthSession,
  autenticarUsuario,
  cadastrarUsuario,
  recuperarSenha,
} from '../services/supabase';

interface AuthScreenProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (session: AuthSession) => void;
}

type AuthMode = 'login' | 'register' | 'recover';

const CARGOS = ['Operador', 'Gestor de Frota', 'Engenharia', 'Administrador'];

export function AuthScreen({ isDark, onToggleTheme, onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');

  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('Operador');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Informe um e-mail válido.');
      return;
    }

    if (mode === 'recover') {
      setLoading(true);
      try {
        await recuperarSenha(trimmedEmail);
        setInfoMsg(
          'Enviamos as instruções de redefinição de senha para o seu e-mail, caso ele esteja cadastrado.'
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Erro ao solicitar recuperação de senha.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (mode === 'register') {
      if (nome.trim().length < 2) {
        setErrorMsg('Informe o nome completo do usuário.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('As senhas informadas não coincidem.');
        return;
      }

      setLoading(true);
      try {
        const result = await cadastrarUsuario({
          nome: nome.trim(),
          cargo,
          email: trimmedEmail,
          password,
        });
        setPassword('');
        setConfirmPassword('');

        if (result.session) {
          onAuthenticated(result.session);
        } else {
          setInfoMsg(
            `Usuário ${result.userEmail} cadastrado! Confirme o e-mail enviado (ou desative "Confirm email" em Authentication → Providers → Email no Supabase) e faça login.`
          );
          setMode('login');
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Erro ao cadastrar usuário.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Login
    setLoading(true);
    try {
      const session = await autenticarUsuario(trimmedEmail, password);
      setPassword('');
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-gutter-md py-gutter-xl bg-light-surface">
      {/* Top-right Theme Toggle */}
      <div className="fixed top-4 right-4 z-20">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
          title={isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
        >
          <Icon name={isDark ? 'light_mode' : 'dark_mode'} className="text-title-md" />
        </button>
      </div>

      <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden shadow-lg">
        {/* Branded DSA Soluções Navy Header */}
        <div className="bg-[#071A2F] px-gutter-lg py-gutter-lg flex flex-col items-center text-center gap-gutter-sm border-b border-[#1F3959]">
          <div className="h-20 w-44 rounded-md overflow-hidden flex items-center justify-center">
            <img
              src="/assets/aistudio/logo_dsa.png_764d3788.jpeg"
              alt="DSA Soluções — Engenharia & Visão Computacional"
              className="w-full h-full object-cover object-center scale-[1.5]"
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <h1 className="font-headline text-headline-md text-[#E7F0F8]">Monitor de Diesel</h1>
            <p className="font-body text-body-md text-[#9CB2C9]">
              Telemetria Industrial • Acesso ao Painel
            </p>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          {/* Mode Switcher */}
          {mode !== 'recover' && (
            <div
              role="tablist"
              aria-label="Modo de acesso"
              className="grid grid-cols-2 gap-1 p-1 rounded-full bg-light-surface-container border border-light-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-light-primary text-light-on-primary shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-light-primary text-light-on-primary shadow-xs'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Cadastrar Usuário
              </button>
            </div>
          )}

          {mode === 'recover' && (
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface">Recuperar Senha</h2>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-label text-label-md text-light-secondary hover:underline cursor-pointer"
              >
                Voltar ao login
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-md bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-sm flex items-start gap-gutter-sm"
            >
              <Icon name="error" className="text-title-md shrink-0 mt-0.5" />
              <span className="font-body text-body-md">{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="rounded-md bg-light-secondary-container text-light-on-secondary-container px-gutter-md py-gutter-sm flex items-start gap-gutter-sm"
            >
              <Icon name="check_circle" className="text-title-md shrink-0 mt-0.5" />
              <span className="font-body text-body-md">{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            {mode === 'register' && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Nome completo
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    autoComplete="name"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex.: João Silva"
                    className="px-gutter-md py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-secondary"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Função / Perfil
                  </span>
                  <select
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    className="px-gutter-md py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary cursor-pointer"
                  >
                    {CARGOS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                E-mail de acesso
              </span>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="usuario@dsasolucoes.com.br"
                className="px-gutter-md py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>

            {mode !== 'recover' && (
              <label className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-light-on-surface">Senha</span>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('recover')}
                      className="font-label text-label-sm text-light-secondary hover:underline cursor-pointer"
                    >
                      Esqueci minha senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-gutter-md pr-11 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-secondary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    <Icon
                      name={showPassword ? 'visibility_off' : 'visibility'}
                      className="text-title-md"
                    />
                  </button>
                </div>
              </label>
            )}

            {mode === 'register' && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">
                  Confirmar senha
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="px-gutter-md py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-secondary"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-65"
            >
              <Icon
                name={
                  loading
                    ? 'progress_activity'
                    : mode === 'register'
                      ? 'person_add'
                      : mode === 'recover'
                        ? 'mail'
                        : 'login'
                }
                className={`text-title-md ${loading ? 'animate-spin' : ''}`}
              />
              <span>
                {loading
                  ? 'Processando...'
                  : mode === 'register'
                    ? 'Cadastrar e Acessar'
                    : mode === 'recover'
                      ? 'Enviar link de recuperação'
                      : 'Entrar no Painel'}
              </span>
            </button>
          </form>

          <p className="text-center font-body text-label-sm text-light-on-surface-variant pt-1 border-t border-light-outline-variant">
            Autenticação segura gerenciada pelo seu servidor Supabase.
          </p>
        </div>
      </div>
    </div>
  );
}
