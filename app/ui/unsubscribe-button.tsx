"use client";

import { useState } from "react";

export default function UnsubscribeButton({ query }: { query: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  if (state === "done")
    return (
      <p className="auth-note" role="status">
        Done. You will not get these emails any more.
      </p>
    );
  return (
    <>
      <button
        className="auth-submit"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          const response = await fetch("/api/unsubscribe?" + query, { method: "POST" }).catch(
            () => null,
          );
          setState(response?.ok ? "done" : "error");
        }}
      >
        {state === "busy" ? "Please wait…" : "Yes, stop these emails"}
      </button>
      {state === "error" && (
        <p className="auth-error" role="alert">
          Something went wrong. Please change it on your Progress page instead.
        </p>
      )}
    </>
  );
}
