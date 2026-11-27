"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ClientDetail from "@/components/ClientDetail";
import { PageSkeleton } from "@/components/ui";

function Client() {
  const params = useSearchParams();
  return <ClientDetail id={params.get("id") ?? ""} from={params.get("from") === "owner" ? "owner" : "trainer"} />;
}

export default function ClientPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Client />
    </Suspense>
  );
}
