import AdminAuth from "@/components/admin-auth";
import { configured } from "@/lib/store";
export const metadata = {
  title: "Password recovery",
  robots: { index: false, follow: false },
};
export default function Recovery() {
  return (
    <main id="main" className="login-page">
      <AdminAuth recovery demo={false} configured={configured} />
    </main>
  );
}
