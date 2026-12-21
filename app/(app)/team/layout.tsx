import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

/** Working alone there is no team. */
export default async function TeamLayout({ children }: { children: React.ReactNode }) {
  if ((await getSession())?.solo) redirect("/profile");
  return children;
}
