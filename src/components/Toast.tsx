import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types/store';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 z-[100] flex flex-col items-center gap-2 pointer-events-none sm:left-6 sm:right-auto sm:max-w-sm sm:items-start"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg transition-all duration-200 ${
              isSuccess
                ? 'bg-[#123D2B] text-white'
                : isError
                  ? 'bg-[#8F1D2C] text-white'
                  : 'bg-[#14162B] text-white'
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4ADE80]" />
            ) : isError ? (
              <AlertCircle className="h-5 w-5 shrink-0 text-[#FCA5A5]" />
            ) : (
              <Info className="h-5 w-5 shrink-0 text-[#FFC83D]" />
            )}
            <span className="flex-1 leading-snug">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="إغلاق التنبيه"
              className="shrink-0 rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
