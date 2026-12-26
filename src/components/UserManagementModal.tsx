import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import {
  AuthUser,
  atualizarMinhaSenha,
  cadastrarUsuario,
} from '../services/supabase';

interface UserManagementModalProps {
  open: boolean;
  currentUser: AuthUser;
  onClose: () => void;
  onLogout: () => void;
  onNotify: (msg: string, kind?: 'ok' | 'warn' | 'err') => void;
}

type ModalTab = 'novo' | 'conta';

const CARGOS = ['Operador', 'Gestor de Frota', 'Engenharia', 'Administrador'];

export function UserManagementModal({
  open,
  currentUser,
  onClose,
  onLogout,
  onNotify,
}: UserManagementModalProps) {
  const [tab, setTab] = useState<ModalTab>('novo');

  // New user form
  const [nome, setNome] = useState('');
  const [cargo, setCargo] = useState('Operador');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Change own password form
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdUsers, setCreatedUsers] = useState<{ nome: string; email: string; cargo: string }[]>(
    []
  );

  useEffect(() => {
    if (!open) {
      setPassword('');
      setConfirmPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setErrorMsg(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleRegisterOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (nome.trim().length < 2) {
      setErrorMsg('Informe o nome completo do usuário.');
      return;
    }
    if (!email.trim().includes('@')) {
      setErrorMsg('Informe um e-mail válido.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('As senhas não coincidem.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await cadastrarUsuario({
        nome: nome.trim(),
        cargo,
        email: email.trim(),
        password,
      });

      setCreatedUsers((prev) => [
        { nome: nome.trim(), email: result.userEmail, cargo },
        ...prev,
      ]);

      setNome('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');

      if (result.requiresEmailConfirmation) {
        onNotify(
          `Usuário ${result.userEmail} criado! Peça para confirmar o e-mail antes do primeiro acesso.`,
          'warn'
        );
      } else {
        onNotify(`Usuário ${result.userEmail} cadastrado com sucesso!`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao cadastrar usuário.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('As novas senhas não coincidem.');
      return;
    }

    setSubmitting(true);
    try {
      await atualizarMinhaSenha(newPassword);
      setNewPassword('');
      setConfirmNewPassword('');
      onNotify('Sua senha foi atualizada com sucesso!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar senha.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-scrim/50 flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="users-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          <div>
            <h2 id="users-modal-title" className="font-title text-title-lg text-light-on-surface">
              Usuários e Acesso
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Cadastre login e senha para operadores ou gerencie sua conta.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de usuários"
            className="w-9 h-9 rounded-full inline-flex items-center justify-center hover:bg-light-surface-container text-light-on-surface-variant cursor-pointer"
          >
            <Icon name="close" className="text-title-md" />
          </button>
        </header>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Opções de usuários"
          className="grid grid-cols-2 gap-1 p-1 rounded-full bg-light-surface-container border border-light-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'novo'}
            onClick={() => {
              setTab('novo');
              setErrorMsg(null);
            }}
            className={`py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
              tab === 'novo'
                ? 'bg-light-primary text-light-on-primary shadow-xs'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Cadastrar Novo Usuário
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'conta'}
            onClick={() => {
              setTab('conta');
              setErrorMsg(null);
            }}
            className={`py-2 rounded-full font-label text-label-md transition-colors cursor-pointer ${
              tab === 'conta'
                ? 'bg-light-primary text-light-on-primary shadow-xs'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Minha Conta
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-md bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-sm flex items-start gap-gutter-sm"
          >
            <Icon name="error" className="text-title-md shrink-0 mt-0.5" />
            <span className="font-body text-body-md">{errorMsg}</span>
          </div>
        )}

        {tab === 'novo' ? (
          <form onSubmit={handleRegisterOperator} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Nome completo
                </span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Carlos Souza"
                  className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Função / Perfil
                </span>
                <select
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary cursor-pointer"
                >
                  {CARGOS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                E-mail (login do usuário)
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operador@dsasolucoes.com.br"
                className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Senha inicial
                </span>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-gutter-sm pr-9 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((prev) => !prev)}
                    aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full inline-flex items-center justify-center text-light-on-surface-variant cursor-pointer"
                  >
                    <Icon name={showPass ? 'visibility_off' : 'visibility'} className="text-body-md" />
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Confirmar senha
                </span>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors cursor-pointer disabled:opacity-65"
            >
              <Icon
                name={submitting ? 'progress_activity' : 'person_add'}
                className={`text-title-md ${submitting ? 'animate-spin' : ''}`}
              />
              <span>{submitting ? 'Cadastrando...' : 'Cadastrar Usuário'}</span>
            </button>

            {createdUsers.length > 0 && (
              <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-sm flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Cadastrados nesta sessão:
                </span>
                <ul className="divide-y divide-light-outline-variant">
                  {createdUsers.map((u) => (
                    <li
                      key={u.email}
                      className="py-1.5 flex items-center justify-between gap-2 text-body-md"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-medium text-light-on-surface truncate">{u.nome}</span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                          {u.email}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm shrink-0">
                        {u.cargo}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            <div className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
                  {currentUser.nome.slice(0, 2).toUpperCase()}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-light-on-surface truncate">
                    {currentUser.nome}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                    {currentUser.email}
                  </span>
                </div>
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm shrink-0">
                {currentUser.cargo}
              </span>
            </div>

            <form onSubmit={handleChangePassword} className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface">
                Alterar minha senha
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nova senha (mín. 6)"
                  className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirmar nova senha"
                  className="px-gutter-sm py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="self-start px-gutter-lg py-2 rounded-full bg-light-surface-container text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-high font-label text-label-md cursor-pointer disabled:opacity-65"
              >
                {submitting ? 'Salvando...' : 'Atualizar Senha'}
              </button>
            </form>

            <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-error-container text-light-on-error-container font-label text-label-md hover:opacity-90 cursor-pointer"
              >
                <Icon name="logout" className="text-body-md" />
                <span>Sair da conta</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-gutter-md py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md hover:bg-light-surface-container-high cursor-pointer"
              >
                Fechar
              </button>
            </footer>
          </div>
        )}
      </div>
    </div>
  );
}
