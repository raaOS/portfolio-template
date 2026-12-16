'use client';

import React, { ReactNode } from 'react';

interface AdminHeaderProps {
  title: string;
  titleIcon?: ReactNode;
  titleAccent?: string;
  actions?: ReactNode;
}

export const AdminHeader = ({ title, titleIcon, actions }: AdminHeaderProps) => {
  return (
    <div className="border-b border-zinc-200 bg-white px-6 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          {titleIcon && (
            <span className="text-zinc-500" aria-hidden="true">
              {titleIcon}
            </span>
          )}
          <h2 className="text-base font-semibold tracking-tight text-zinc-900">{title}</h2>
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
};
