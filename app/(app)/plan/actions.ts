"use server";

import { revalidatePath } from "next/cache";
import { sofiaDayStart, sofiaToday } from "@/lib/dates";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

/** "+1 call": calls with someone who isn't a client yet, only counted — they bring no points. */
export async function addQuickCalls(count: number): Promise<{ ok: boolean }> {
  if (!Number.isInteger(count) || count < 1 || count > 50) return { ok: false };
  const session = await getSession();
  if (!session) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase
    .from("activities")
    .insert(Array.from({ length: count }, () => ({ organization_id: session.organizationId, profile_id: session.userId, type: "call", quick: true })));
  if (error) {
    console.error("Counting a call failed:", error.message);
    return { ok: false };
  }
  revalidatePath("/plan");
  revalidatePath("/");
  return { ok: true };
}

/** Takes back my last "+1 call" of today. */
export async function undoQuickCall(): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session) return { ok: false };
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("activities")
    .select("id")
    .eq("profile_id", session.userId)
    .eq("quick", true)
    .gte("occurred_at", sofiaDayStart(sofiaToday()))
    .order("occurred_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last) {
    const { data, error } = await supabase.from("activities").delete().eq("id", last.id).select("id");
    if (error || !data?.length) {
      console.error("Taking back a call failed:", error?.message ?? "no row");
      return { ok: false };
    }
  }
  revalidatePath("/plan");
  revalidatePath("/");
  return { ok: true };
}

/** Save my own goal for the year (null = follow the manager's target), why it matters, and my part of the commission (kept in My business). */
export async function savePlan(goal: number | null, why: string, share: number): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session) return { ok: false };
  if (goal !== null && (!Number.isFinite(goal) || goal < 0 || goal > 100_000_000)) return { ok: false };
  if (!Number.isFinite(share) || share <= 0 || share > 100) return { ok: false };
  const bigWhy = String(why ?? "").trim();
  if (bigWhy.length > 500) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.from("broker_plans").upsert(
    {
      profile_id: session.userId,
      organization_id: session.organizationId,
      yearly_goal: goal === null ? null : Math.round(goal),
      big_why: bigWhy || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "profile_id" }
  );
  if (error) {
    console.error("Saving the plan failed:", error.message);
    return { ok: false };
  }
  // only the share: the rest of My business' settings stay as they are
  const { error: shareError } = await supabase.from("broker_finance").upsert(
    {
      profile_id: session.userId,
      organization_id: session.organizationId,
      commission_share: Math.round(share * 100) / 100,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "profile_id" }
  );
  if (shareError) {
    console.error("Saving my share of the commission failed:", shareError.message);
    return { ok: false };
  }
  revalidatePath("/plan");
  revalidatePath("/business");
  revalidatePath("/");
  return { ok: true };
}
