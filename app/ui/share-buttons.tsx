"use client";

import { useState } from "react";
import { Image as ImageIcon, Link2, Send } from "lucide-react";
import { brandName, siteUrl } from "@/lib/brand";

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (context.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A 1080×1350 "Can you answer this?" image for Instagram or WhatsApp Status. */
async function questionImage(question: string, options: string[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#f4f7f2";
  c.fillRect(0, 0, 1080, 1350);
  c.fillStyle = "#32634c";
  c.fillRect(0, 0, 1080, 150);
  c.fillStyle = "#fff";
  c.font = "700 52px system-ui, sans-serif";
  c.fillText(brandName, 70, 95);
  c.font = "600 30px system-ui, sans-serif";
  c.fillText("Can you answer this?", 650, 92);
  c.fillStyle = "#263c32";
  c.font = "650 46px system-ui, sans-serif";
  let y = 250;
  for (const line of wrap(c, question, 940).slice(0, 8)) {
    c.fillText(line, 70, y);
    y += 62;
  }
  y += 30;
  c.font = "500 38px system-ui, sans-serif";
  options.forEach((option, index) => {
    const lines = wrap(c, option, 820).slice(0, 2);
    const height = 50 + lines.length * 48;
    c.fillStyle = "#fff";
    c.strokeStyle = "#cfdacb";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(70, y, 940, height, 22);
    c.fill();
    c.stroke();
    c.fillStyle = "#32634c";
    c.font = "700 38px system-ui, sans-serif";
    c.fillText(String.fromCharCode(65 + index), 105, y + 62);
    c.fillStyle = "#263c32";
    c.font = "500 38px system-ui, sans-serif";
    lines.forEach((line, n) => c.fillText(line, 170, y + 62 + n * 48));
    y += height + 22;
  });
  c.fillStyle = "#657169";
  c.font = "500 32px system-ui, sans-serif";
  c.fillText("Answer + explanation: " + siteUrl.replace("https://", ""), 70, 1290);
  return new Promise<Blob>((resolve) => canvas.toBlob((blob) => resolve(blob!), "image/png"));
}

/** Share a question or result: WhatsApp, Telegram, copy link, and an image for Instagram. */
export default function ShareButtons({
  url,
  text,
  card,
}: {
  /** Path on this site, e.g. "/topic/neonatal-jaundice". */
  url: string;
  text: string;
  card?: { question: string; options: string[] };
}) {
  const [copied, setCopied] = useState(false);
  const link = siteUrl + url;
  const message = text + "\n" + link;

  async function shareImage() {
    if (!card) return;
    const blob = await questionImage(card.question, card.options);
    const file = new File([blob], "med-chapters-question.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: message }).catch(() => undefined);
      return;
    }
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = file.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }

  return (
    <div className="share-buttons" aria-label="Share">
      <a
        className="share-whatsapp"
        href={"https://wa.me/?text=" + encodeURIComponent(message)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3Z"
          />
        </svg>
        WhatsApp
      </a>
      <a
        href={
          "https://t.me/share/url?url=" +
          encodeURIComponent(link) +
          "&text=" +
          encodeURIComponent(text)
        }
        target="_blank"
        rel="noopener noreferrer"
      >
        <Send size={14} aria-hidden="true" /> Telegram
      </a>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(link).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          });
        }}
      >
        <Link2 size={14} aria-hidden="true" /> {copied ? "Copied" : "Copy link"}
      </button>
      {card && (
        <button type="button" onClick={() => void shareImage()}>
          <ImageIcon size={14} aria-hidden="true" /> Image
        </button>
      )}
    </div>
  );
}
