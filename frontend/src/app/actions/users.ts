"use server";

import { revalidatePath } from "next/cache";
import * as z from "zod";
import { and, eq, sql } from "drizzle-orm";
import { getActionUser } from "@/lib/auth/session";
import { Policies } from "@/lib/auth/policies";
import { withSystem, withUser } from "@/lib/db";
import {
  users,
  profiles,
  permissions,
  userPermissions,
} from "@/lib/db/schema";
import { hashPassword, passwordProblem } from "@/lib/auth/password";
import { randomToken, sha256 } from "@/lib/auth/tokens";

const createUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2),
  role: z.enum(["owner", "socio", "funcionario"]),
  tempPassword: z.string().min(8),
  permissionCodes: z.array(z.string()).optional(),
});

export async function createUser(formData: FormData) {
  const actor = await getActionUser(Policies.manageUsers);
  if (!actor) return { error: "Sem permissão." };

  const parsed = createUserSchema.safeParse({
    email: formData.get("email"),
    fullName: formData.get("fullName"),
    role: formData.get("role"),
    tempPassword: formData.get("tempPassword"),
    permissionCodes: formData.getAll("permissions"),
  });

  if (!parsed.success) return { error: "Dados inválidos." };
  const { email, fullName, role, tempPassword, permissionCodes } = parsed.data;

  const problem = passwordProblem(tempPassword);
  if (problem) return { error: problem };

  const passwordHash = await hashPassword(tempPassword);

  const result = await withSystem(async (tx) => {
    const existing = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.toLowerCase()));

    if (existing.length > 0) return { error: "E-mail já cadastrado." };

    const [newUser] = await tx
      .insert(users)
      .values({ email: email.toLowerCase(), passwordHash })
      .returning({ id: users.id });

    await tx.insert(profiles).values({
      id: newUser.id,
      fullName,
      role,
    });

    if (permissionCodes && permissionCodes.length > 0) {
      const allPerms = await tx
        .select({ id: permissions.id, code: permissions.code })
        .from(permissions);

      const grants = allPerms.filter((p) => permissionCodes.includes(p.code));
      if (grants.length > 0) {
        await tx.insert(userPermissions).values(
          grants.map((p) => ({
            userId: newUser.id,
            permissionId: p.id,
            granted: true,
            grantedBy: actor.id,
          }))
        );
      }
    }

    return { success: true };
  });

  if ("error" in result) return result;
  revalidatePath("/usuarios");
  return { success: true };
}

const updateUserSchema = z.object({
  userId: z.string().uuid(),
  fullName: z.string().min(2).optional(),
  role: z.enum(["owner", "socio", "funcionario"]).optional(),
  active: z.enum(["true", "false"]).optional(),
  permissionCodes: z.array(z.string()).optional(),
});

export async function updateUser(formData: FormData) {
  const actor = await getActionUser(Policies.manageUsers);
  if (!actor) return { error: "Sem permissão." };

  const parsed = updateUserSchema.safeParse({
    userId: formData.get("userId"),
    fullName: formData.get("fullName") || undefined,
    role: formData.get("role") || undefined,
    active: formData.get("active") || undefined,
    permissionCodes: formData.getAll("permissions"),
  });

  if (!parsed.success) return { error: "Dados inválidos." };
  const { userId, fullName, role, active, permissionCodes } = parsed.data;

  if (userId === actor.id) return { error: "Você não pode alterar suas próprias permissões." };

  await withUser(actor.id, async (tx) => {
    const updates: Record<string, unknown> = { updatedAt: sql`now()` };
    if (fullName) updates.fullName = fullName;
    if (role) updates.role = role;
    if (active !== undefined) updates.active = active === "true";

    await tx.update(profiles).set(updates).where(eq(profiles.id, userId));

    if (permissionCodes) {
      await tx
        .delete(userPermissions)
        .where(eq(userPermissions.userId, userId));

      if (permissionCodes.length > 0) {
        const allPerms = await tx
          .select({ id: permissions.id, code: permissions.code })
          .from(permissions);

        const grants = allPerms.filter((p) => permissionCodes.includes(p.code));
        if (grants.length > 0) {
          await tx.insert(userPermissions).values(
            grants.map((p) => ({
              userId,
              permissionId: p.id,
              granted: true,
              grantedBy: actor.id,
            }))
          );
        }
      }
    }
  });

  revalidatePath("/usuarios");
  return { success: true };
}

export async function resetUserPassword(formData: FormData) {
  const actor = await getActionUser(Policies.manageUsers);
  if (!actor) return { error: "Sem permissão." };

  const userId = formData.get("userId") as string;
  const newPassword = formData.get("newPassword") as string;

  if (!userId || !newPassword) return { error: "Dados inválidos." };

  const problem = passwordProblem(newPassword);
  if (problem) return { error: problem };

  const passwordHash = await hashPassword(newPassword);

  await withSystem(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, passwordChangedAt: sql`now()` })
      .where(eq(users.id, userId));
  });

  return { success: true };
}
