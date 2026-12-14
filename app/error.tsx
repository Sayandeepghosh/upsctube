"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="empty">
      <h2>Couldn’t load the catalogue</h2>
      <p>
        Check your connection and make sure the local database is initialized.
      </p>
      <button className="btn" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
