'use client';

import { Loader2, CheckCircle2 } from 'lucide-react';

interface UploadProgressProps {
  status: string;
  progress: number;
}

export function UploadProgress({ status, progress }: UploadProgressProps) {
  const isComplete = status === 'Upload Complete!';
  const clampedProgress = Math.min(100, Math.max(0, Math.round(progress)));

  return (
    <div
      className="mx-auto w-full max-w-md rounded-xl border-[1.5px] border-[#0D0D10] bg-white p-5"
      aria-live="polite"
    >
      <div className="flex flex-col items-center justify-center space-y-3">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] ${
            isComplete ? 'bg-[#CDF22B] text-[#0D0D10]' : 'bg-[#F8F8F6] text-[#1E45FB]'
          }`}
        >
          {isComplete ? (
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Loader2
              className="h-5 w-5 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
        </div>

        <div className="space-y-0.5 text-center">
          <p className="text-sm font-bold text-[#0D0D10]">{status}</p>
          <p className="font-mono text-xs text-[#64646E]">{clampedProgress}% selesai</p>
        </div>

        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedProgress}
          className="h-2 w-full overflow-hidden rounded-full border border-[#0D0D10] bg-[#F8F8F6]"
        >
          <div
            className={`h-full w-full origin-left transition-transform duration-200 ease-out motion-reduce:transition-none ${
              isComplete ? 'bg-[#CDF22B]' : 'bg-[#1E45FB]'
            }`}
            style={{ transform: `scaleX(${clampedProgress / 100})` }}
          />
        </div>
      </div>
    </div>
  );
}
