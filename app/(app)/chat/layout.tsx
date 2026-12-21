import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

/** Working alone there is nobody to chat with. */
export default async function ChatLayout({ children }: { children: React.ReactNode }) {
  if ((await getSession())?.solo) redirect("/");
  return children;
}
