import { ImageResponse } from "next/og";
import { readPublic } from "@/lib/store";
import { summary } from "@/lib/tournament";
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("match");
  const data = id ? await readPublic() : null;
  const match = data?.encounters.find((e) => e.id === id);
  const names = match
    ? [match.a, match.b].map((id) => data?.teams.find((t) => t.id === id)?.name)
    : [];
  const score =
    match && (match.status === "complete" || match.status === "live")
      ? summary(match.rubbers).wins.join(" – ")
      : "";
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 22,
        width: "100%",
        height: "100%",
        padding: 70,
        background: "#071426",
        color: "#fff",
        borderBottom: "18px solid #c5f82a",
      }}
    >
      <div style={{ color: "#c5f82a", fontSize: 45, fontWeight: 800 }}>
        NBPL · BIHAR SHARIF
      </div>
      <div
        style={{
          fontSize: 70,
          fontWeight: 800,
          maxWidth: 1020,
          lineHeight: 1.05,
        }}
      >
        {match ? names.join(" vs ") : "Nalanda Badminton Premier League"}
      </div>
      <div style={{ fontSize: 35, color: "#bbcced" }}>
        {score ||
          (match
            ? "Encounter scorecard"
            : "Live scores, fixtures and standings")}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
