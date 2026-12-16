'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, List, Clock, Activity, ChevronDown } from 'lucide-react';

interface AuditLog {
  id: string;
  action: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

interface ActivityLogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ActivityLogModal({ isOpen, onClose }: ActivityLogModalProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});

  const toggleLog = (id: string) => {
    setExpandedLogs((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const fetchLogs = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/audit-logs');
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } catch (error) {
      console.error('Failed to fetch audit logs:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const timeout = window.setTimeout(() => {
      void fetchLogs();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [fetchLogs, isOpen]);

  if (!isOpen) return null;

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatMetadata = (metadata?: Record<string, unknown>) => {
    if (!metadata) return [];
    return Object.entries(metadata)
      .filter(([key]) => !['userAgent'].includes(key))
      .slice(0, 6)
      .map(([key, value]) => {
        const displayValue =
          typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
            ? String(value)
            : JSON.stringify(value);
        return `${key}: ${displayValue}`;
      });
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Log Aktivitas"
    >
      <button
        type="button"
        aria-label="Tutup log aktivitas"
        onClick={onClose}
        className="fixed inset-0 cursor-default border-0 bg-zinc-950/35 p-0"
      />
      <div className="animate-in fade-in zoom-in-95 relative z-10 flex max-h-[min(76dvh,680px)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl duration-200 motion-reduce:animate-none">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <List className="h-4 w-4 text-zinc-500" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-tight text-zinc-900">Log Aktivitas</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 min-h-0 min-w-0 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="min-h-0 overflow-y-auto bg-zinc-50/50 p-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-10">
              <Activity className="mb-3 h-6 w-6 text-zinc-400" aria-hidden="true" />
              <p className="text-sm text-zinc-500">Memuat log aktivitas…</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Clock className="mb-3 h-8 w-8 text-zinc-300" aria-hidden="true" />
              <p className="text-sm text-zinc-500">Belum ada aktivitas yang dicatat.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {logs.map((log, index) => (
                <div key={log.id} className="relative flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200">
                      <div className="h-2 w-2 rounded-full bg-indigo-500" />
                    </div>
                    {/* Hide line for the last item */}
                    {index !== logs.length - 1 && <div className="mt-2 h-full w-px bg-gray-200" />}
                  </div>
                  <div
                    role="button"
                    tabIndex={formatMetadata(log.metadata).length > 0 ? 0 : -1}
                    aria-disabled={formatMetadata(log.metadata).length === 0}
                    aria-expanded={
                      formatMetadata(log.metadata).length > 0 ? Boolean(expandedLogs[log.id]) : undefined
                    }
                    className={`mb-2 flex-1 rounded-xl border bg-white p-4 shadow-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                      formatMetadata(log.metadata).length > 0
                        ? 'cursor-pointer hover:border-indigo-100 hover:bg-indigo-50/5'
                        : ''
                    } ${expandedLogs[log.id] ? 'border-indigo-100 bg-indigo-50/5 ring-1 ring-indigo-500/5' : 'border-gray-100'}`}
                    onClick={() => {
                      if (formatMetadata(log.metadata).length > 0) {
                        toggleLog(log.id);
                      }
                    }}
                    onKeyDown={(event) => {
                      if (
                        (event.key === 'Enter' || event.key === ' ') &&
                        formatMetadata(log.metadata).length > 0
                      ) {
                        event.preventDefault();
                        toggleLog(log.id);
                      }
                    }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800">{log.action}</p>
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-gray-400">
                          <Clock size={12} />
                          <span>{formatDate(log.timestamp)}</span>
                        </div>
                      </div>
                      {formatMetadata(log.metadata).length > 0 && (
                        <ChevronDown
                          size={16}
                          className={`shrink-0 text-gray-400 transition-transform duration-200 ${
                            expandedLogs[log.id] ? 'rotate-180 text-indigo-500' : ''
                          }`}
                        />
                      )}
                    </div>
                    {formatMetadata(log.metadata).length > 0 && (
                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                          expandedLogs[log.id]
                            ? 'grid-rows-[1fr] opacity-100 mt-3'
                            : 'grid-rows-[0fr] opacity-0 mt-0'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="space-y-1 rounded-lg bg-gray-50 px-3 py-2">
                            {formatMetadata(log.metadata).map((item) => (
                              <div key={item} className="truncate text-[11px] text-gray-500">
                                {item}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
