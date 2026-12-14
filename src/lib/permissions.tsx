"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { AdminLoginModal } from "@/components/admin/AdminLoginModal";
import { logoutAdminSession } from "@/lib/firebase";

export type AccessRole = "PUBLIC" | "ADMIN";

interface PermissionContextValue {
  role: AccessRole;
  isAdmin: boolean;
  adminLoginId: string | null;
  sessionToken: string | null;
  requireAdmin: (action: (sessionToken: string) => void) => void;
  openAdminAuthorization: () => void;
  closeAdminAuthorization: () => void;
  lockAdminMode: () => void;
  invalidateAdminSession: () => void;
}

const PermissionContext = createContext<PermissionContextValue | null>(null);

interface PermissionProviderProps {
  children: ReactNode;
  mode?: "public" | "admin";
  adminLoginId?: string | null;
}

export function PermissionProvider({
  children,
  mode = "public",
  adminLoginId = null,
}: PermissionProviderProps) {
  const router = useRouter();
  const [adminActive, setAdminActive] = useState(mode === "admin");
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const isAdmin = mode === "admin" && adminActive;
  const role: AccessRole = isAdmin ? "ADMIN" : "PUBLIC";

  const lockAdminMode = useCallback(() => {
    setAdminActive(false);
    void (async () => {
      if (typeof navigator === "undefined" || navigator.onLine) {
        await logoutAdminSession();
      }
      if (mode === "admin") {
        router.replace("/admin/login");
        router.refresh();
      }
    })();
  }, [mode, router]);

  const invalidateAdminSession = useCallback(() => {
    setAdminActive(false);
    if (mode === "admin") {
      router.replace("/admin/login");
      router.refresh();
    }
  }, [mode, router]);

  const openAdminAuthorization = useCallback(() => {
    if (isAdmin) {
      router.push("/admin/dashboard");
      return;
    }
    if (mode === "public") {
      setLoginModalOpen(true);
      return;
    }
    router.push("/admin/login");
  }, [isAdmin, mode, router]);

  const closeAdminAuthorization = useCallback(() => {
    setLoginModalOpen(false);
  }, []);

  const requireAdmin = useCallback(
    (action: (sessionToken: string) => void) => {
      if (isAdmin) {
        action("cookie-session");
        return;
      }
      if (mode === "public") {
        setLoginModalOpen(true);
        return;
      }
      router.push("/admin/login");
    },
    [isAdmin, mode, router]
  );

  return (
    <PermissionContext.Provider
      value={{
        role,
        isAdmin,
        adminLoginId: isAdmin ? adminLoginId : null,
        sessionToken: isAdmin ? "cookie-session" : null,
        requireAdmin,
        openAdminAuthorization,
        closeAdminAuthorization,
        lockAdminMode,
        invalidateAdminSession,
      }}
    >
      {children}
      {mode === "public" && (
        <AdminLoginModal
          isOpen={loginModalOpen}
          onClose={closeAdminAuthorization}
        />
      )}
    </PermissionContext.Provider>
  );
}

export function usePermissions(): PermissionContextValue {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error("usePermissions must be used within PermissionProvider");
  }
  return context;
}
