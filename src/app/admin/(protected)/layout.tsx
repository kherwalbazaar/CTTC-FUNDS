import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminWorkspaceProvider } from "@/components/admin/AdminWorkspaceProvider";
import { getServerAdminSession } from "@/lib/server-admin";

async function AdminProtectedGate({ children }: { children: ReactNode }) {
  await io();
  const session = await getServerAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  return (
    <AdminWorkspaceProvider
      adminLoginId={session.loginId}
      adminRole={session.role}
    >
      <AdminShell>{children}</AdminShell>
    </AdminWorkspaceProvider>
  );
}

export default function AdminProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm font-semibold text-slate-600">
          Verifying administrator session...
        </div>
      }
    >
      <AdminProtectedGate>{children}</AdminProtectedGate>
    </Suspense>
  );
}
