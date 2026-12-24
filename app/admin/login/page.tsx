import AdminAuth from "@/components/admin-auth";
import { configured, localAdmin } from "@/lib/store";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Administrator sign-in",
  robots: { index: false, follow: false },
};
export default function Login() {
  return (
    <main id="main" className="login-page">
      <AdminAuth recovery={false} demo={localAdmin} configured={configured} />
    </main>
  );
}
