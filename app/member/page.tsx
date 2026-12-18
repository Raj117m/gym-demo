"use client";
import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import MemberHome from "@/components/MemberHome";
import MemberLogin from "@/components/MemberLogin";
import { PageSkeleton, toast } from "@/components/ui";
import { memberByPhone, useSessionPhone } from "@/lib/auth";
import { checkIn } from "@/lib/store";
import { useCtx } from "@/lib/useCtx";

function MemberEntry() {
  const ctx = useCtx();
  const phone = useSessionPhone();
  const router = useRouter();
  const scanned = useSearchParams().get("scan") === "1";
  const done = useRef(false);
  const member = ctx && phone ? memberByPhone(ctx, phone) : undefined;

  // A door scan checks the signed-in member in once, then drops the flag from the address.
  useEffect(() => {
    if (!scanned || !member || done.current) return;
    done.current = true;
    checkIn(member.id);
    toast(`Scanned at the door. ${member.name.split(" ")[0]}, you are checked in.`);
    router.replace("/member");
  }, [scanned, member, router]);

  if (!ctx || phone === undefined) return <PageSkeleton />;
  if (!phone || !member) return <MemberLogin ctx={ctx} scanned={scanned} />;
  return <MemberHome memberId={member.id} />;
}

export default function MemberPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MemberEntry />
    </Suspense>
  );
}
