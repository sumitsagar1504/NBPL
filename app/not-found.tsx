import Link from "next/link";
export default function NotFound() {
  return (
    <main className="login-page" id="main">
      <div className="login-panel">
        <h1>Page unavailable</h1>
        <p>This address has no tournament page.</p>
        <div className="toolbar">
          <Link className="button primary" href="/">
            Return to NBPL
          </Link>
        </div>
      </div>
    </main>
  );
}
