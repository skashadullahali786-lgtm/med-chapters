"use client";

import { useEffect, useState } from "react";
import { siteUrl } from "@/lib/brand";

/**
 * Only appears on paper or in a saved PDF: a site watermark across every page and a footer
 * naming the signed-in reader, so shared copies point back to the site and the account.
 */
export default function PrintStamp({ name, email }: { name?: string; email?: string }) {
  const [date, setDate] = useState("");
  useEffect(() => {
    const stamp = () =>
      setDate(
        new Date().toLocaleDateString("en-IN", {
          timeZone: "Asia/Kolkata",
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
      );
    window.addEventListener("beforeprint", stamp);
    return () => window.removeEventListener("beforeprint", stamp);
  }, []);
  const site = siteUrl.replace("https://", "");
  const who = [name, email && email !== name ? email : ""].filter(Boolean).join(" · ");
  return (
    <div className="print-stamp" aria-hidden="true">
      <div className="print-watermark">
        <span>{site}</span>
      </div>
      <p className="print-footer">
        {who ? `Printed by ${who}` : "Printed"}
        {date ? ` on ${date}` : ""} · {site} · For personal study only; do not share or resell.
      </p>
    </div>
  );
}
