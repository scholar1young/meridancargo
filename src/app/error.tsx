"use client";

import { useEffect } from "react";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Next.js logs the underlying server error.
    // Do not display its message, SQL, or stack trace to visitors.
  }, []);

  return (
    <main className="container-x flex min-h-[60vh] items-center justify-center py-16">
      <div className="max-w-lg text-center">
        <h1 className="text-2xl font-bold text-navy-900">
          We’re having trouble loading this page
        </h1>
        <p className="mt-3 text-slate-600">
          Please try again in a moment. If the problem persists, contact our
          support team.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="btn-primary mt-6 px-6 py-3"
        >
          Try again
        </button>
      </div>
    </main>
  );
}