"use client";

import { useState, useTransition } from "react";
import { createUser, updateUser, resetUserPassword } from "@/app/actions/users";
import { Shield, UserPlus, KeyRound, ChevronDown, ChevronUp } from "lucide-react";

type User = {
  id: string;
  fullName: string;
  email: string;
  role: "owner" | "socio" | "funcionario";
  active: boolean;
  totpEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  individualPermissions: string[];
};

type Permission = {
  id: string;
  code: string;
  description: string;
};

const ROLE_LABELS: Record<string, string> = {
  owner: "Administrador",
  socio: "Sócio",
  funcionario: "Funcionário",
};

const ROLE_COLORS: Record<string, string> = {
  owner: "bg-amber-500/20 text-amber-400",
  socio: "bg-status-info-bg text-status-info",
  funcionario: "bg-ink-700 text-ink-300",
};

export function UserList({
  users,
  permissions,
  actorId,
}: {
  users: User[];
  permissions: Permission[];
  actorId: string;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleCreate(formData: FormData) {
    startTransition(async () => {
      const result = await createUser(formData);
      if ("error" in result && result.error) {
        setMessage({ type: "error", text: result.error as string });
      } else {
        setMessage({ type: "ok", text: "Usuário criado." });
        setShowCreate(false);
      }
    });
  }

  async function handleUpdate(formData: FormData) {
    startTransition(async () => {
      const result = await updateUser(formData);
      if ("error" in result && result.error) {
        setMessage({ type: "error", text: result.error as string });
      } else {
        setMessage({ type: "ok", text: "Usuário atualizado." });
      }
    });
  }

  async function handleResetPassword(formData: FormData) {
    startTransition(async () => {
      const result = await resetUserPassword(formData);
      if ("error" in result && result.error) {
        setMessage({ type: "error", text: result.error as string });
      } else {
        setMessage({ type: "ok", text: "Senha redefinida." });
      }
    });
  }

  return (
    <div className="space-y-4">
      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-medium ${
            message.type === "ok" ? "bg-status-paid-bg text-status-paid" : "bg-status-overdue-bg text-status-overdue"
          }`}
        >
          {message.text}
          <button onClick={() => setMessage(null)} className="ml-3 opacity-60 hover:opacity-100">
            &times;
          </button>
        </div>
      )}

      <button
        onClick={() => setShowCreate(!showCreate)}
        className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-ink-950 transition hover:bg-amber-400"
      >
        <UserPlus className="size-4" />
        Novo usuário
      </button>

      {showCreate && (
        <div className="card-premium rounded-xl p-6">
          <h2 className="font-display mb-4 text-lg font-bold text-ink-50">Criar usuário</h2>
          <form action={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-ink-300">Nome completo</span>
                <input name="fullName" required minLength={2} className="mt-1 block w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-50 focus:border-amber-500 focus:outline-none" />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-ink-300">E-mail</span>
                <input name="email" type="email" required className="mt-1 block w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-50 focus:border-amber-500 focus:outline-none" />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-ink-300">Papel</span>
                <select name="role" required className="mt-1 block w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-50 focus:border-amber-500 focus:outline-none">
                  <option value="funcionario">Funcionário</option>
                  <option value="socio">Sócio</option>
                  <option value="owner">Administrador</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-ink-300">Senha temporária</span>
                <input name="tempPassword" type="text" required minLength={8} className="mt-1 block w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-50 focus:border-amber-500 focus:outline-none" />
              </label>
            </div>

            <div>
              <span className="text-xs font-medium text-ink-300">Permissões adicionais</span>
              <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                {permissions.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 rounded-lg border border-ink-700 px-3 py-2 text-sm transition hover:border-ink-600">
                    <input type="checkbox" name="permissions" value={p.code} className="rounded border-ink-600 bg-ink-800 text-amber-500 focus:ring-amber-500" />
                    <div>
                      <span className="font-medium text-ink-100">{p.description}</span>
                      <span className="ml-2 text-xs text-ink-500">{p.code}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button type="submit" disabled={isPending} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-amber-400 disabled:opacity-50">
                {isPending ? "Criando..." : "Criar"}
              </button>
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-ink-700 px-4 py-2 text-sm font-medium text-ink-300 transition hover:bg-ink-800">
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-2">
        {users.map((u) => {
          const isExpanded = expandedUser === u.id;
          const isSelf = u.id === actorId;
          return (
            <div key={u.id} className="card-premium rounded-xl overflow-hidden">
              <button
                onClick={() => setExpandedUser(isExpanded ? null : u.id)}
                className="flex w-full items-center gap-4 px-5 py-4 text-left"
              >
                <div className="flex size-10 items-center justify-center rounded-full bg-ink-800 text-sm font-bold text-ink-100">
                  {u.fullName.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-ink-50 truncate">{u.fullName}</span>
                    {isSelf && <span className="text-[10px] text-ink-500">(você)</span>}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${ROLE_COLORS[u.role]}`}>
                      {ROLE_LABELS[u.role]}
                    </span>
                    {!u.active && (
                      <span className="rounded-full bg-status-overdue-bg px-2 py-0.5 text-[10px] font-bold text-status-overdue uppercase">
                        Inativo
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-500">{u.email}</div>
                </div>
                <div className="flex items-center gap-3 text-xs text-ink-500">
                  {u.totpEnabled && (
                    <span className="flex items-center gap-1 text-status-paid">
                      <Shield className="size-3" /> 2FA
                    </span>
                  )}
                  {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                </div>
              </button>

              {isExpanded && !isSelf && (
                <div className="border-t border-ink-700 px-5 py-4 space-y-4">
                  <form action={handleUpdate} className="space-y-4">
                    <input type="hidden" name="userId" value={u.id} />
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <label className="block">
                        <span className="text-xs font-medium text-ink-300">Nome</span>
                        <input name="fullName" defaultValue={u.fullName} className="mt-1 block w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-50 focus:border-amber-500 focus:outline-none" />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-ink-300">Papel</span>
                        <select name="role" defaultValue={u.role} className="mt-1 block w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-50 focus:border-amber-500 focus:outline-none">
                          <option value="funcionario">Funcionário</option>
                          <option value="socio">Sócio</option>
                          <option value="owner">Administrador</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-ink-300">Status</span>
                        <select name="active" defaultValue={String(u.active)} className="mt-1 block w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-50 focus:border-amber-500 focus:outline-none">
                          <option value="true">Ativo</option>
                          <option value="false">Inativo</option>
                        </select>
                      </label>
                    </div>

                    <div>
                      <span className="text-xs font-medium text-ink-300">Permissões individuais</span>
                      <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                        {permissions.map((p) => (
                          <label key={p.id} className="flex items-center gap-2 rounded-lg border border-ink-700 px-3 py-2 text-sm transition hover:border-ink-600">
                            <input
                              type="checkbox"
                              name="permissions"
                              value={p.code}
                              defaultChecked={u.individualPermissions.includes(p.code)}
                              className="rounded border-ink-600 bg-ink-800 text-amber-500 focus:ring-amber-500"
                            />
                            <div>
                              <span className="font-medium text-ink-100">{p.description}</span>
                              <span className="ml-2 text-xs text-ink-500">{p.code}</span>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>

                    <button type="submit" disabled={isPending} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-amber-400 disabled:opacity-50">
                      {isPending ? "Salvando..." : "Salvar alterações"}
                    </button>
                  </form>

                  <div className="border-t border-ink-700 pt-4">
                    <form action={handleResetPassword} className="flex items-end gap-3">
                      <input type="hidden" name="userId" value={u.id} />
                      <label className="block flex-1">
                        <span className="text-xs font-medium text-ink-300">Redefinir senha</span>
                        <input name="newPassword" type="text" minLength={8} placeholder="Nova senha (mín. 8 caracteres)" className="mt-1 block w-full rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm text-ink-50 focus:border-amber-500 focus:outline-none" />
                      </label>
                      <button type="submit" disabled={isPending} className="inline-flex items-center gap-2 rounded-lg border border-ink-700 px-4 py-2 text-sm font-medium text-ink-300 transition hover:bg-ink-800 disabled:opacity-50">
                        <KeyRound className="size-4" />
                        Redefinir
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
