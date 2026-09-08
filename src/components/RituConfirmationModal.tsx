import React from 'react';
import { AlertTriangle, ShieldCheck, X, Check } from 'lucide-react';
import { ToolCallAction } from '../types';

interface RituConfirmationModalProps {
  pendingAction: ToolCallAction | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const RituConfirmationModal: React.FC<RituConfirmationModalProps> = ({
  pendingAction,
  onConfirm,
  onCancel,
}) => {
  if (!pendingAction || !pendingAction.result?.requiresConfirmation) {
    return null;
  }

  const actionName = pendingAction.result.actionName || pendingAction.name;
  const message = pendingAction.result.message || 'Are you sure you want to perform this sensitive action?';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md p-6 rounded-3xl bg-[#0f0b18] border border-amber-500/40 shadow-2xl shadow-amber-500/10 flex flex-col gap-5 text-white">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">
                  Security Confirmation
                </span>
              </div>
              <h3 className="text-lg font-bold text-white/95 mt-0.5">{actionName}</h3>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-200/90 text-sm leading-relaxed">
          <p className="font-medium">{message}</p>
          <p className="text-xs text-amber-300/70 mt-2">
            Ritu requires your explicit authorization before executing destructive system operations.
          </p>
        </div>

        {/* Command Args Detail */}
        {pendingAction.args && Object.keys(pendingAction.args).length > 0 && (
          <div className="p-3 rounded-xl bg-white/5 border border-white/5 text-xs text-white/60 font-mono space-y-1">
            <div className="text-[10px] uppercase font-sans text-white/40 tracking-wider">Command Parameters:</div>
            {Object.entries(pendingAction.args).map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <span>{k}:</span>
                <span className="text-amber-300">{String(v)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-3 mt-1">
          <button
            onClick={onCancel}
            className="flex-1 py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-3 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-black text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/25"
          >
            <Check className="w-4 h-4" />
            <span>Confirm & Execute</span>
          </button>
        </div>
      </div>
    </div>
  );
};
