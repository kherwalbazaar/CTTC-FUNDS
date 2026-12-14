"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { NewPaymentPasswordModal } from "@/components/NewPaymentPasswordModal";
import {
  authorizeAdminSession,
  revokeAdminSession,
  type AdminSessionGrant,
} from "@/lib/firebase";

export type AccessRole = "PUBLIC" | "ADMIN";

interface PermissionContextValue {
  role: AccessRole;
  isAdmin: boolean;
  sessionToken: string | null;
  requireAdmin: (action: (sessionToken: string) => void) => void;
  openAdminAuthorization: () => void;
  closeAdminAuthorization: () => void;
  lockAdminMode: () => void;
  invalidateAdminSession: () => void;
}

const PermissionContext = createContext<PermissionContextValue | null>(null);

function isSessionValid(session: AdminSessionGrant | null): session is AdminSessionGrant {
  return session !== null && session.expiresAt > Date.now();
}

export function PermissionProvider({ children }: { children: ReactNode }) {
  // Stored in memory only so reloads and new browser sessions default to PUBLIC read-only.
  const [adminSession, setAdminSession] = useState<AdminSessionGrant | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);
  const pendingActionRef = useRef<((sessionToken: string) => void) | null>(null);

  const isAdmin = adminSession !== null;
  const role: AccessRole = isAdmin ? "ADMIN" : "PUBLIC";

  const lockAdminMode = useCallback(() => {
    pendingActionRef.current = null;
    setModalOpen(false);
    setAdminSession((current) => {
      if (current?.token && typeof navigator !== "undefined" && navigator.onLine) {
        void revokeAdminSession(current.token);
      }
      return null;
    });
  }, []);

  const invalidateAdminSession = useCallback(() => {
    setAdminSession(null);
  }, []);

  const openAdminAuthorization = useCallback(() => {
    pendingActionRef.current = null;
    setModalOpen(true);
  }, []);

  const requireAdmin = useCallback(
    (action: (sessionToken: string) => void) => {
      if (isSessionValid(adminSession)) {
        action(adminSession.token);
        return;
      }
      if (adminSession) {
        setAdminSession(null);
      }
      pendingActionRef.current = action;
      setModalOpen(true);
    },
    [adminSession]
  );

  const handleClose = useCallback(() => {
    pendingActionRef.current = null;
    setModalOpen(false);
  }, []);

  const handleAuthorizeSuccess = useCallback(async (pin: string) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      throw new Error("Unable to verify PIN. Please try again.");
    }
    const grant = await authorizeAdminSession(pin);
    setAdminSession(grant);
    setModalOpen(false);
    const pendingAction = pendingActionRef.current;
    pendingActionRef.current = null;
    pendingAction?.(grant.token);
  }, []);

  return (
    <PermissionContext.Provider
      value={{
        role,
        isAdmin,
        sessionToken: adminSession?.token ?? null,
        requireAdmin,
        openAdminAuthorization,
        closeAdminAuthorization: handleClose,
        lockAdminMode,
        invalidateAdminSession,
      }}
    >
      {children}
      {modalOpen && (
        <NewPaymentPasswordModal
          title="Admin Authorization Required"
          description="This action requires administrator permission. Enter the security PIN to continue."
          submitLabel="Unlock Admin Access"
          submittingLabel="Verifying…"
          onSuccess={handleAuthorizeSuccess}
          onClose={handleClose}
        />
      )}
    </PermissionContext.Provider>
  );
}

export function usePermissions(): PermissionContextValue {
  const ctx = useContext(PermissionContext);
  if (!ctx) {
    throw new Error("usePermissions must be used within PermissionProvider");
  }
  return ctx;
}
