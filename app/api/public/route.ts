import { readPublic } from "@/lib/store";
export async function GET() {
  return Response.json(await readPublic(), {
    headers: { "Cache-Control": "no-store" },
  });
}
