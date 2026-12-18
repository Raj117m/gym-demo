import OwnerNav from "@/components/admin/OwnerNav";

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <OwnerNav />
      {children}
    </>
  );
}
