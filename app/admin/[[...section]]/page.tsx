import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { logout } from "@/app/actions";
import { adminId, readAdmin, localAdmin } from "@/lib/store";
import { Brand } from "@/components/ui";
import AdminTools from "@/components/admin-tools";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Tournament administration",
  robots: { index: false, follow: false },
};
const pages: Record<string, string> = {
  dashboard: "Overview",
  teams: "Teams",
  players: "Players",
  fixtures: "Fixtures",
  matches: "Matches",
  "live-scoring": "Live Scoring",
  standings: "Standings",
  knockouts: "Knockouts",
  announcements: "Announcements",
  settings: "Settings",
  activity: "Activity",
  exports: "Exports",
};
export default async function Admin({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ encounter?: string }>;
}) {
  if (!(await adminId())) redirect("/admin/login");
  const [section = "dashboard", ...rest] = (await params).section || [];
  if (!Object.hasOwn(pages, section) || rest.length) notFound();
  const { data, audit } = await readAdmin(),
    encounter = (await searchParams).encounter;
  return (
    <div className="admin-layout">
      <aside className="admin-side">
        <Brand data={data} />
        <details open>
          <summary>Tournament admin</summary>
          <nav aria-label="Administrator navigation">
            {Object.entries(pages).map(([key, label]) => (
              <Link
                key={key}
                href={key === "dashboard" ? "/admin" : "/admin/" + key}
                aria-current={section === key ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        </details>
        {localAdmin ? (
          <Link className="button outline" href="/">
            Public website
          </Link>
        ) : (
          <form action={logout}>
            <button className="button outline">Sign out</button>
          </form>
        )}
      </aside>
      <main id="main" className="admin-main">
        <h1>{pages[section]}</h1>
        {localAdmin && (
          <div className="notice">
            Local demonstration mode · changes are saved on this machine.
          </div>
        )}
        <AdminTools
          data={data}
          audit={audit}
          page={section}
          chosen={encounter}
        />
      </main>
    </div>
  );
}
