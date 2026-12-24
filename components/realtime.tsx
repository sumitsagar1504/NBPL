"use client";
import { createBrowserClient } from "@supabase/ssr";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
export default function Realtime({ demo }: { demo: boolean }) {
  const router = useRouter(),
    route = usePathname();
  const [state, setState] = useState("Connecting"),
    [last, setLast] = useState("");
  useEffect(() => {
    const refresh = () => {
      router.refresh();
      setLast(
        new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" }),
      );
    };
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
      key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    let cleanup = () => {};
    if (!demo && url && key) {
      const client = createBrowserClient(url, key);
      const channel = client
        .channel("nbpl-updates")
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "nbpl_updates" },
          refresh,
        )
        .subscribe((status) => {
          setState(
            status === "SUBSCRIBED" ? "Connected" : "Reconnecting · polling",
          );
          if (status === "SUBSCRIBED") refresh();
        });
      cleanup = () => {
        void client.removeChannel(channel);
      };
    }
    const timer = setInterval(refresh, demo ? 8000 : 30000);
    return () => {
      clearInterval(timer);
      cleanup();
    };
  }, [router, demo]);
  return route === "/live" ? (
    <div className="connection" role="status">
      <Radio size={15} />
      {demo ? "Demo · polling" : state}
      {last && " · " + last + " IST"}
    </div>
  ) : null;
}
