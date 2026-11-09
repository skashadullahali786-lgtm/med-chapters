"use client";

import { Printer } from "lucide-react";

export default function PrintButton() {
  return (
    <button className="secondary print-button" onClick={() => window.print()}>
      <Printer size={15} aria-hidden="true" /> Print or save PDF
    </button>
  );
}
