'use client';

import { Upload } from 'lucide-react';

interface UploadDropzoneProps {
  isDragOver: boolean;
  disabled: boolean;
  accept: string;
  multiple: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onClick: () => void;
  onFileInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

export function UploadDropzone({
  isDragOver,
  disabled,
  accept,
  multiple,
  onDragOver,
  onDragLeave,
  onDrop,
  onClick,
  onFileInput,
  fileInputRef,
}: UploadDropzoneProps) {
  return (
    <div className="w-full">
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={onFileInput}
        className="hidden"
        disabled={disabled}
      />

      <button
        type="button"
        disabled={disabled}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={onClick}
        aria-label="Area unggah berkas"
        className={`group relative flex w-full flex-col items-center justify-center gap-3 rounded-xl border-[1.5px] border-dashed p-6 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E45FB] ${
          isDragOver
            ? 'border-[#1E45FB] bg-[#1E45FB]/[0.06]'
            : 'border-[#0D0D10] bg-[#F8F8F6] hover:bg-white'
        } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
      >
        <span
          aria-hidden="true"
          className={`flex h-10 w-10 items-center justify-center rounded-lg border-[1.5px] border-[#0D0D10] transition-colors ${
            isDragOver
              ? 'bg-[#1E45FB] text-white'
              : 'bg-white text-[#0D0D10] group-hover:bg-[#1E45FB] group-hover:text-white'
          }`}
        >
          <Upload className="h-5 w-5" />
        </span>

        <span className="block space-y-1">
          <span className="block text-sm font-bold text-[#0D0D10]">
            {isDragOver ? 'Lepas berkas di sini' : 'Klik untuk unggah atau seret berkas'}
          </span>
          <span className="block text-xs text-[#64646E]">
            {accept.includes('image') || accept.includes('video')
              ? 'Popup kualitas kompresi muncul otomatis sebelum unggah dimulai'
              : 'Pilih berkas untuk diunggah ke penyimpanan'}
          </span>
        </span>
      </button>
    </div>
  );
}
