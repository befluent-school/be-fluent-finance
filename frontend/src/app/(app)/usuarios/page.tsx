import { eq, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { withUser } from "@/lib/db";
import { profiles, users, permissions, userPermissions } from "@/lib/db/schema";
import { UserList } from "./user-list";

export const metadata = { title: "Usuários | Be Fluent Financeiro" };

export default async function UsuariosPage() {
  const actor = await requireUser(Policies.manageUsers);

  const data = await withUser(actor.id, async (tx) => {
    const allUsers = await tx
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        role: profiles.role,
        active: profiles.active,
        email: users.email,
        lastLoginAt: users.lastLoginAt,
        totpEnabled: users.totpEnabledAt,
        createdAt: profiles.createdAt,
      })
      .from(profiles)
      .innerJoin(users, eq(users.id, profiles.id))
      .orderBy(profiles.fullName);

    const allPerms = await tx
      .select({ id: permissions.id, code: permissions.code, description: permissions.description })
      .from(permissions)
      .orderBy(permissions.code);

    const userPerms = await tx
      .select({
        userId: userPermissions.userId,
        code: permissions.code,
        granted: userPermissions.granted,
      })
      .from(userPermissions)
      .innerJoin(permissions, eq(permissions.id, userPermissions.permissionId));

    const usersWithPerms = allUsers.map((u) => ({
      ...u,
      totpEnabled: Boolean(u.totpEnabled),
      individualPermissions: userPerms
        .filter((up) => up.userId === u.id && up.granted)
        .map((up) => up.code),
    }));

    return { users: usersWithPerms, permissions: allPerms };
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-50">Usuários</h1>
          <p className="text-sm text-ink-300">Gerencie o acesso ao sistema</p>
        </div>
      </div>
      <UserList
        users={data.users}
        permissions={data.permissions}
        actorId={actor.id}
      />
    </div>
  );
}
