'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { useConfirm } from '@/components/admin/ConfirmDialog';

type GuardFn = () => string | null;

interface WorkspaceNavigationGuardContextValue {
  registerGuard: (id: string, guard: GuardFn) => () => void;
  confirmLeave: () => Promise<boolean>;
}

const WorkspaceNavigationGuardContext =
  createContext<WorkspaceNavigationGuardContextValue | null>(null);

export function WorkspaceNavigationGuardProvider({ children }: { children: React.ReactNode }) {
  const { confirm } = useConfirm();
  const guardsRef = useRef<Map<string, GuardFn>>(new Map());

  const registerGuard = useCallback((id: string, guard: GuardFn) => {
    guardsRef.current.set(id, guard);
    return () => {
      guardsRef.current.delete(id);
    };
  }, []);

  const confirmLeave = useCallback(async (): Promise<boolean> => {
    const warnings: string[] = [];
    for (const guard of guardsRef.current.values()) {
      const warning = guard();
      if (warning) warnings.push(warning);
    }
    if (warnings.length === 0) return true;
    return confirm({
      title: 'Tinggalkan halaman ini?',
      message: warnings.join('\n'),
      confirmText: 'Tinggalkan',
      cancelText: 'Tetap di sini',
      tone: 'warning',
    });
  }, [confirm]);

  const value = useMemo(
    () => ({ registerGuard, confirmLeave }),
    [registerGuard, confirmLeave]
  );

  return (
    <WorkspaceNavigationGuardContext.Provider value={value}>
      {children}
    </WorkspaceNavigationGuardContext.Provider>
  );
}

export function useOptionalWorkspaceNavigationGuard() {
  return useContext(WorkspaceNavigationGuardContext);
}

export function useWorkspaceNavigationGuard(id: string, guard: GuardFn | null) {
  const ctx = useContext(WorkspaceNavigationGuardContext);
  const guardRef = useRef(guard);
  const hasGuard = guard !== null;

  useEffect(() => {
    guardRef.current = guard;
  }, [guard]);

  useEffect(() => {
    if (!ctx || !hasGuard) return;
    return ctx.registerGuard(id, () => guardRef.current?.() ?? null);
  }, [ctx, id, hasGuard]);
}
