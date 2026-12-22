"use server";

import { revalidatePath } from "next/cache";
import type { ImportKind } from "@/lib/import";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type ImportResult = {
  imported: number;
  /** clients already here (same phone) whose date, birthday or past deal the table filled in */
  updated?: number;
  skipped: { line: number; name?: string; phone?: string }[];
  errors: { line: number; reason: string }[];
};

const RPC: Record<ImportKind, string> = { clients: "import_clients", properties: "import_properties", contacts: "import_contacts" };
const LIST: Record<ImportKind, string> = { clients: "/clients", properties: "/properties", contacts: "/phonebook" };

/** One batch of rows (up to 300) into the agency; the database decides each row. */
export async function runImport(kind: ImportKind, rows: Record<string, unknown>[]): Promise<ImportResult | null> {
  const session = await getSession();
  if (!session || !Object.hasOwn(RPC, kind) || !Array.isArray(rows) || rows.length === 0 || rows.length > 300) {
    return null;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(RPC[kind], {
    target_org: session.organizationId,
    rows,
  });
  if (error || !data) {
    console.error("Import failed:", error?.message);
    return null;
  }
  revalidatePath(LIST[kind]);
  return data as ImportResult;
}
