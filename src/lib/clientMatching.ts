import { prisma } from "./prisma";
import { writeAuditLog } from "./auditLog";

/**
 * Normalises a phone number for reliable duplicate/customer matching.
 * Strips spaces, dashes, parentheses, dots, a leading +91 / 91 country code
 * (when longer than 10 digits), and leading zeros (when longer than 10 digits).
 */
export function normalizePhone(raw: string | null | undefined): string {
  if (!raw) return "";
  let cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return "";

  const hasPlus91 = cleaned.startsWith("+91");
  cleaned = cleaned.replace(/\D/g, "");
  if (!cleaned) return "";

  if (hasPlus91 && cleaned.startsWith("91") && cleaned.length > 10) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.startsWith("91") && cleaned.length === 12) {
    cleaned = cleaned.slice(2);
  }

  while (cleaned.startsWith("0") && cleaned.length > 10) {
    cleaned = cleaned.slice(1);
  }

  return cleaned;
}

export function namesMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  return (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();
}

export type ClientResolutionAction =
  | "use_existing"
  | "update_name"
  | "create_new"
  | "keep_current";

export interface ResolveClientInput {
  clientId?: number | null;
  name: string;
  contact?: string | null;
  address?: string | null;
  resolution?: ClientResolutionAction | null;
  contextLabel?: string;
}

export interface ClientSummary {
  id: number;
  name: string;
  contact: string;
  altContact: string | null;
  address: string;
}

export type ResolveClientResult =
  | {
      ok: true;
      clientId: number;
      client: ClientSummary;
      created: boolean;
    }
  | {
      ok: false;
      status: number;
      code?: "PHONE_NAME_CONFLICT";
      error: string;
      existingClient?: ClientSummary;
      incoming?: { name: string; contact: string; address: string };
    };

async function findClientsByPhone(normPhone: string): Promise<ClientSummary[]> {
  if (!normPhone) return [];
  const all = await prisma.client.findMany({
    select: { id: true, name: true, contact: true, altContact: true, address: true },
    orderBy: { id: "asc" },
  });
  return all.filter((c) => normalizePhone(c.contact) === normPhone);
}

/**
 * Resolves a customer record using strict phone-based rules:
 * - Normalises phone (ignores spaces, dashes, +91, leading 0).
 * - Same name + different non-empty phone => creates a new customer.
 * - Empty phone without explicit clientId => NEVER auto-matches by name; creates new.
 * - Matching phone + different name => returns 409 PHONE_NAME_CONFLICT so user decides.
 * - Never silently overwrites an existing customer's name, phone, or address.
 */
export async function resolveClient(input: ResolveClientInput): Promise<ResolveClientResult> {
  const trimmedName = (input.name || "").trim();
  const trimmedContact = (input.contact || "").trim();
  const trimmedAddress = (input.address || "").trim();
  const normPhone = normalizePhone(trimmedContact);
  const resolution = input.resolution || null;

  if (!trimmedName) {
    return { ok: false, status: 400, error: "Customer name is required." };
  }

  // Case 1: Explicit clientId selected (or editing a document that already links a client)
  if (input.clientId && Number.isInteger(input.clientId) && input.clientId > 0) {
    const existing = await prisma.client.findUnique({
      where: { id: input.clientId },
      select: { id: true, name: true, contact: true, altContact: true, address: true },
    });

    if (!existing) {
      return { ok: false, status: 400, error: "Selected customer not found." };
    }

    const existingNormPhone = normalizePhone(existing.contact);
    const phoneChanged = Boolean(normPhone && existingNormPhone && normPhone !== existingNormPhone);

    // If user explicitly chose to keep existing client as-is
    if (resolution === "use_existing" || resolution === "keep_current") {
      return { ok: true, clientId: existing.id, client: existing, created: false };
    }

    // If user explicitly chose to create a brand-new customer
    if (resolution === "create_new") {
      const created = await prisma.client.create({
        data: {
          name: trimmedName,
          contact: trimmedContact,
          address: trimmedAddress,
        },
        select: { id: true, name: true, contact: true, altContact: true, address: true },
      });
      await writeAuditLog({
        entityType: "Client",
        entityId: created.id,
        action: "CREATE",
        description: `Created customer "${created.name}"${created.contact ? ` (${created.contact})` : ""}${input.contextLabel ? ` via ${input.contextLabel}` : ""}`,
      });
      return { ok: true, clientId: created.id, client: created, created: true };
    }

    // If phone changed to a different non-empty number, treat as a different customer (do NOT overwrite existing customer's phone!)
    if (phoneChanged) {
      const phoneMatches = await findClientsByPhone(normPhone);
      const exactMatch = phoneMatches.find((c) => namesMatch(c.name, trimmedName));
      if (exactMatch) {
        return { ok: true, clientId: exactMatch.id, client: exactMatch, created: false };
      }
      if (phoneMatches.length > 0) {
        return {
          ok: false,
          status: 409,
          code: "PHONE_NAME_CONFLICT",
          error: `A customer named "${phoneMatches[0].name}" already uses phone ${phoneMatches[0].contact}.`,
          existingClient: phoneMatches[0],
          incoming: { name: trimmedName, contact: trimmedContact, address: trimmedAddress },
        };
      }
      // Same name (or new name) with a different phone => new customer
      const created = await prisma.client.create({
        data: {
          name: trimmedName,
          contact: trimmedContact,
          address: trimmedAddress,
        },
        select: { id: true, name: true, contact: true, altContact: true, address: true },
      });
      await writeAuditLog({
        entityType: "Client",
        entityId: created.id,
        action: "CREATE",
        description: `Created separate customer "${created.name}" (${created.contact}) — different phone from "${existing.name}"`,
      });
      return { ok: true, clientId: created.id, client: created, created: true };
    }

    // If name changed on the same client/phone, ask user unless explicitly confirmed
    if (!namesMatch(existing.name, trimmedName)) {
      if (resolution === "update_name") {
        const updated = await prisma.client.update({
          where: { id: existing.id },
          data: {
            name: trimmedName,
            ...(existingNormPhone === "" && normPhone ? { contact: trimmedContact } : {}),
            ...(existing.address.trim() === "" && trimmedAddress ? { address: trimmedAddress } : {}),
          },
          select: { id: true, name: true, contact: true, altContact: true, address: true },
        });
        await writeAuditLog({
          entityType: "Client",
          entityId: updated.id,
          action: "UPDATE",
          description: `Updated customer name from "${existing.name}" to "${updated.name}"`,
          changes: { name: { old: existing.name, new: updated.name } },
        });
        return { ok: true, clientId: updated.id, client: updated, created: false };
      }

      // If existing had no phone and user typed a phone that matches another client, check that first
      if (!existingNormPhone && normPhone) {
        const phoneMatches = await findClientsByPhone(normPhone);
        const exactMatch = phoneMatches.find((c) => namesMatch(c.name, trimmedName));
        if (exactMatch) {
          return { ok: true, clientId: exactMatch.id, client: exactMatch, created: false };
        }
        if (phoneMatches.length > 0) {
          return {
            ok: false,
            status: 409,
            code: "PHONE_NAME_CONFLICT",
            error: `A customer named "${phoneMatches[0].name}" already uses phone ${phoneMatches[0].contact}.`,
            existingClient: phoneMatches[0],
            incoming: { name: trimmedName, contact: trimmedContact, address: trimmedAddress },
          };
        }
      }

      return {
        ok: false,
        status: 409,
        code: "PHONE_NAME_CONFLICT",
        error: `Selected customer is named "${existing.name}", but "${trimmedName}" was entered.`,
        existingClient: existing,
        incoming: { name: trimmedName, contact: trimmedContact, address: trimmedAddress },
      };
    }

    // Same client, same name: if existing had blank phone and user entered one, check for conflict before filling
    const patch: { contact?: string; address?: string } = {};
    if (!existingNormPhone && normPhone) {
      const phoneMatches = await findClientsByPhone(normPhone);
      const exactOther = phoneMatches.find((c) => c.id !== existing.id && namesMatch(c.name, trimmedName));
      if (exactOther) {
        return { ok: true, clientId: exactOther.id, client: exactOther, created: false };
      }
      const conflictOther = phoneMatches.find((c) => c.id !== existing.id);
      if (conflictOther) {
        return {
          ok: false,
          status: 409,
          code: "PHONE_NAME_CONFLICT",
          error: `A customer named "${conflictOther.name}" already uses phone ${conflictOther.contact}.`,
          existingClient: conflictOther,
          incoming: { name: trimmedName, contact: trimmedContact, address: trimmedAddress },
        };
      }
      patch.contact = trimmedContact;
    }
    if (!existing.address.trim() && trimmedAddress) {
      patch.address = trimmedAddress;
    }

    if (Object.keys(patch).length > 0) {
      const updated = await prisma.client.update({
        where: { id: existing.id },
        data: patch,
        select: { id: true, name: true, contact: true, altContact: true, address: true },
      });
      return { ok: true, clientId: updated.id, client: updated, created: false };
    }

    return { ok: true, clientId: existing.id, client: existing, created: false };
  }

  // Case 2: No clientId supplied
  // Empty phone => NEVER auto-match by name! Always create a new customer.
  if (!normPhone || resolution === "create_new") {
    const created = await prisma.client.create({
      data: {
        name: trimmedName,
        contact: trimmedContact,
        address: trimmedAddress,
      },
      select: { id: true, name: true, contact: true, altContact: true, address: true },
    });
    await writeAuditLog({
      entityType: "Client",
      entityId: created.id,
      action: "CREATE",
      description: `Created customer "${created.name}"${created.contact ? ` (${created.contact})` : " (no phone)"}${input.contextLabel ? ` via ${input.contextLabel}` : ""}`,
    });
    return { ok: true, clientId: created.id, client: created, created: true };
  }

  // Non-empty phone => match strictly by normalised phone
  const matches = await findClientsByPhone(normPhone);
  if (matches.length === 0) {
    // New phone (even if same name exists under another phone) => new customer
    const created = await prisma.client.create({
      data: {
        name: trimmedName,
        contact: trimmedContact,
        address: trimmedAddress,
      },
      select: { id: true, name: true, contact: true, altContact: true, address: true },
    });
    await writeAuditLog({
      entityType: "Client",
      entityId: created.id,
      action: "CREATE",
      description: `Created customer "${created.name}" (${created.contact})${input.contextLabel ? ` via ${input.contextLabel}` : ""}`,
    });
    return { ok: true, clientId: created.id, client: created, created: true };
  }

  // Check if any matched phone row also matches the name
  const sameNameMatch = matches.find((c) => namesMatch(c.name, trimmedName));
  if (sameNameMatch) {
    // Fill blank address only; never overwrite existing values silently
    if (!sameNameMatch.address.trim() && trimmedAddress) {
      const updated = await prisma.client.update({
        where: { id: sameNameMatch.id },
        data: { address: trimmedAddress },
        select: { id: true, name: true, contact: true, altContact: true, address: true },
      });
      return { ok: true, clientId: updated.id, client: updated, created: false };
    }
    return { ok: true, clientId: sameNameMatch.id, client: sameNameMatch, created: false };
  }

  // Phone matches, but name is DIFFERENT
  const existing = matches[0];
  if (resolution === "use_existing" || resolution === "keep_current") {
    return { ok: true, clientId: existing.id, client: existing, created: false };
  }

  if (resolution === "update_name") {
    const updated = await prisma.client.update({
      where: { id: existing.id },
      data: {
        name: trimmedName,
        ...(!existing.address.trim() && trimmedAddress ? { address: trimmedAddress } : {}),
      },
      select: { id: true, name: true, contact: true, altContact: true, address: true },
    });
    await writeAuditLog({
      entityType: "Client",
      entityId: updated.id,
      action: "UPDATE",
      description: `Updated customer name from "${existing.name}" to "${updated.name}" (matched phone ${existing.contact})`,
      changes: { name: { old: existing.name, new: updated.name } },
    });
    return { ok: true, clientId: updated.id, client: updated, created: false };
  }

  return {
    ok: false,
    status: 409,
    code: "PHONE_NAME_CONFLICT",
    error: `Phone ${existing.contact} already belongs to "${existing.name}", but "${trimmedName}" was entered.`,
    existingClient: existing,
    incoming: { name: trimmedName, contact: trimmedContact, address: trimmedAddress },
  };
}
