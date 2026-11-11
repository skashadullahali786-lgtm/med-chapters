"use client";

import { useEffect, useState } from "react";
import { TicketPercent } from "lucide-react";
import { message, post, request } from "@/lib/client";

type Coupon = {
  code: string;
  percent: number;
  maxUses: number | null;
  uses: number;
  expiresAt: string | null;
  active: number;
  note: string;
};
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** Members page: make and switch off discount codes. */
export default function Coupons({ notify }: { notify: (text: string) => void }) {
  const [list, setList] = useState<Coupon[] | null>(null);
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState("20");
  const [maxUses, setMaxUses] = useState("");
  const [expires, setExpires] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    request<Coupon[]>("/api/coupons").then(setList, (error) => notify(message(error)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void load(), []);

  async function create() {
    setBusy(true);
    try {
      await post("/api/coupons", {
        code,
        percent: Number(percent),
        maxUses: maxUses ? Number(maxUses) : null,
        expires: expires || null,
      });
      notify("Coupon " + code.toUpperCase() + " created.");
      setCode("");
      setMaxUses("");
      setExpires("");
      await load();
    } catch (error) {
      notify(message(error));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(coupon: Coupon) {
    try {
      await request("/api/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: coupon.code, active: !coupon.active }),
      });
      await load();
    } catch (error) {
      notify(message(error));
    }
  }

  return (
    <details className="coupons">
      <summary>
        <TicketPercent size={16} aria-hidden="true" /> Coupons{list ? ` (${list.length})` : ""}
      </summary>
      <form
        className="coupon-form"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <label>
          Code
          <input
            value={code}
            maxLength={24}
            placeholder="JR2026"
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </label>
        <label>
          % off
          <input
            type="number"
            min={1}
            max={90}
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            required
          />
        </label>
        <label>
          Max uses
          <input
            type="number"
            min={1}
            value={maxUses}
            placeholder="No limit"
            onChange={(e) => setMaxUses(e.target.value)}
          />
        </label>
        <label>
          Ends on
          <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
        </label>
        <button className="primary" disabled={busy || code.trim().length < 3}>
          Create
        </button>
      </form>
      <p className="muted">
        Readers type the code on the Premium page. Codes starting with MC are readers’ referral
        codes (10% off for the friend, 1 free month for the reader).
      </p>
      {list && list.length > 0 && (
        <ul className="coupon-list">
          {list.map((coupon) => (
            <li key={coupon.code} className={coupon.active ? "" : "off"}>
              <strong>{coupon.code}</strong>
              <span>{coupon.percent}% off</span>
              <span className="muted">
                used {coupon.uses}
                {coupon.maxUses !== null ? ` of ${coupon.maxUses}` : ""}
                {coupon.expiresAt ? ` · ends ${day(coupon.expiresAt)}` : ""}
              </span>
              <button type="button" className="secondary" onClick={() => void toggle(coupon)}>
                {coupon.active ? "Turn off" : "Turn on"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
