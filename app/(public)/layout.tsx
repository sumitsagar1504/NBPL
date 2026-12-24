import Link from "next/link";
import { MapPin } from "lucide-react";
import { demo, readPublic } from "@/lib/store";
import { Brand } from "@/components/ui";
import Navigation from "@/components/navigation";
import Realtime from "@/components/realtime";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const data = await readPublic();
  return (
    <>
      <div className="topline">
        <div className="container">
          <span>
            <MapPin size={13} /> {data.settings.location}
          </span>
          <span>{demo ? "Demonstration mode" : data.settings.season}</span>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Brand data={data} />
          <Navigation />
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <Brand data={data} />
          <span>{data.settings.location}</span>
          {data.settings.contact && <span>{data.settings.contact}</span>}
          <Link href="/admin/login">Administrator</Link>
        </div>
      </footer>
      <Realtime demo={demo} />
    </>
  );
}
