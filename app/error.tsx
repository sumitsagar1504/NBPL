"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="login-page" id="main">
      <div className="login-panel">
        <h1>Unable to load</h1>
        <p>The tournament service is temporarily unavailable.</p>
        <div className="toolbar">
          <button className="button primary" onClick={reset}>
            Try again
          </button>
        </div>
      </div>
    </main>
  );
}
