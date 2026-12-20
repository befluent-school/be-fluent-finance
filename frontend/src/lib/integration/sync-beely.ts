import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Tx } from "@/lib/db";
import { identityMappings, integrationSyncLog, students } from "@/lib/db/schema";
import { loadBeelyPipeline } from "@/lib/beely-source";

/**
 * Sincroniza contatos do Beely CRM → identity_mappings.
 * Usa email como chave canônica de deduplicação.
 * Detecta divergências (mesmo email com dados diferentes).
 */
export async function syncBeelyIdentities(tx: Tx): Promise<{
  created: number;
  updated: number;
  conflicts: number;
}> {
  const pipeline = await loadBeelyPipeline();
  if (!pipeline.ok) return { created: 0, updated: 0, conflicts: 0 };

  const { contacts, deals } = pipeline;

  const existingStudents = await tx
    .select({ id: students.id, email: students.email, fullName: students.fullName })
    .from(students);

  const studentByEmail = new Map<string, { id: string; fullName: string }>();
  for (const s of existingStudents) {
    if (s.email) studentByEmail.set(s.email.trim().toLowerCase(), { id: s.id, fullName: s.fullName });
  }

  const dealByContactId = new Map<string, string>();
  for (const d of deals) {
    if (d.contact_id && d.status === "won") dealByContactId.set(d.contact_id, d.id);
  }

  let created = 0;
  let updated = 0;
  let conflicts = 0;

  for (const contact of contacts) {
    if (!contact.email) continue;
    const email = contact.email.trim().toLowerCase();
    if (!email || !email.includes("@")) continue;

    const student = studentByEmail.get(email);
    const dealId = dealByContactId.get(contact.id) ?? null;

    const existing = await tx
      .select()
      .from(identityMappings)
      .where(eq(identityMappings.canonicalEmail, email))
      .limit(1);

    if (existing.length === 0) {
      let status: "active" | "conflict" = "active";
      let divergenceNotes: string | null = null;

      if (student && contact.name && student.fullName !== contact.name) {
        status = "conflict";
        divergenceNotes = `Nome diverge: Financeiro="${student.fullName}" vs Beely="${contact.name}"`;
        conflicts++;
      }

      await tx.insert(identityMappings).values({
        canonicalEmail: email,
        financeiroStudentId: student?.id ?? null,
        beelyContactId: contact.id,
        beelyDealId: dealId,
        status,
        divergenceNotes,
      });

      await tx.insert(integrationSyncLog).values({
        source: "beely",
        direction: "inbound",
        entityType: "contact",
        entityId: contact.id,
        action: "create",
        details: { email, name: contact.name, hasStudent: !!student },
      });
      created++;
    } else {
      const row = existing[0]!;
      const needsUpdate =
        row.beelyContactId !== contact.id ||
        row.beelyDealId !== dealId ||
        (student && row.financeiroStudentId !== student.id);

      if (needsUpdate) {
        let status = row.status as "active" | "conflict";
        let divergenceNotes = row.divergenceNotes;

        if (student && contact.name && student.fullName !== contact.name) {
          status = "conflict";
          divergenceNotes = `Nome diverge: Financeiro="${student.fullName}" vs Beely="${contact.name}"`;
          conflicts++;
        }

        await tx
          .update(identityMappings)
          .set({
            beelyContactId: contact.id,
            beelyDealId: dealId,
            financeiroStudentId: student?.id ?? row.financeiroStudentId,
            status,
            divergenceNotes,
            updatedAt: sql`now()`,
          })
          .where(eq(identityMappings.id, row.id));

        await tx.insert(integrationSyncLog).values({
          source: "beely",
          direction: "inbound",
          entityType: "contact",
          entityId: contact.id,
          action: "update",
          details: { email, changes: "identity mapping updated" },
        });
        updated++;
      }
    }
  }

  return { created, updated, conflicts };
}
