"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { checkIn } from "@/lib/store";
import { Modal, toast } from "./ui";

export default function QRSheet({ memberId, onClose }: { memberId?: string; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const link = `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/member?scan=1`;
    setUrl(link);
    let alive = true;
    QRCode.toDataURL(link, { margin: 2, width: 280 })
      .then((data) => alive && setSrc(data))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  function simulate() {
    if (memberId) checkIn(memberId);
    onClose();
    toast("Scanned at the door. You are checked in.");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied.");
    } catch {
      toast(`Copy was blocked. Select the link shown under the code: ${url}`);
    }
  }

  return (
    <Modal title="Door QR code" kicker="Members scan to sign in" onClose={onClose} maxWidth={440}>
      <div className="mx-auto grid h-[280px] w-[280px] max-w-full place-items-center border-2 border-ink bg-white">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} width={280} height={280} alt="QR code that opens the member login" />
        ) : failed ? (
          <span className="muted px-4 text-center text-[14px]">The code could not be drawn. Use the link below.</span>
        ) : (
          <span className="kicker">Drawing code</span>
        )}
      </div>
      <p className="muted mt-4 text-center text-[14px]">
        Scanning opens the member login on the phone that scanned it. The member enters their mobile number once, it is saved on that phone, and they are checked in. Data lives on each device in this demo; a shared database is needed before the owner screens see other phones.
      </p>
      <p className="mono mt-2 select-all break-all text-center text-[12px] text-ink-3">{url}</p>
      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <button className="btn btn-primary" onClick={memberId ? simulate : () => { window.location.href = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/member?scan=1`; }}>
          {memberId ? "Simulate door scan" : "Open member login"}
        </button>
        <button className="btn" onClick={copy}>
          Copy link
        </button>
      </div>
    </Modal>
  );
}
