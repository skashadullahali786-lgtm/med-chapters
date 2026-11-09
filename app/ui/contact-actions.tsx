"use client";

import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { contactEmail } from "@/lib/legal";

/** Gmail in the browser works everywhere; the mail-app link needs a default mail app. */
export default function ContactActions() {
  const [copied, setCopied] = useState(false);
  const subject = encodeURIComponent("Med Chapters");
  return (
    <div className="contact-actions">
      <a
        className="primary"
        href={`https://mail.google.com/mail/?view=cm&fs=1&to=${contactEmail}&su=${subject}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Mail size={17} aria-hidden="true" /> Open in Gmail
      </a>
      <a className="secondary" href={`mailto:${contactEmail}?subject=${subject}`}>
        Email app
      </a>
      <button
        className="secondary"
        type="button"
        onClick={async () => {
          let done = false;
          try {
            await navigator.clipboard.writeText(contactEmail);
            done = true;
          } catch {
            // Older or restricted browsers: copy through a temporary text field.
            const field = document.createElement("textarea");
            field.value = contactEmail;
            field.setAttribute("readonly", "");
            field.style.position = "fixed";
            field.style.opacity = "0";
            document.body.appendChild(field);
            field.select();
            done = document.execCommand("copy");
            field.remove();
          }
          setCopied(done);
          if (done) setTimeout(() => setCopied(false), 2500);
        }}
      >
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        {copied ? "Copied" : "Copy address"}
      </button>
      <p className="contact-address">{contactEmail}</p>
    </div>
  );
}
