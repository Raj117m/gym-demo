"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Old door-code address. Sends the scan to the member login page.
export default function ScanPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/member?scan=1");
  }, [router]);
  return null;
}
