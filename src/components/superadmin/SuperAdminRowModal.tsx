import React from 'react';
import { Edit2, Plus, X } from 'lucide-react';
import { ColumnDef, TableName } from './tableConfigs';

interface SuperAdminRowModalProps {
  mode: 'add' | 'edit' | null;
  activeTable: TableName;
  editingRowId: string;
  columns: ColumnDef[];
  formState: Record<string, unknown>;
  onChangeField: (key: string, value: unknown) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  isSubmitting: boolean;
}

export const SuperAdminRowModal: React.FC<SuperAdminRowModalProps> = ({
  mode,
  activeTable,
  editingRowId,
  columns,
  formState,
  onChangeField,
  onSubmit,
  onClose,
  isSubmitting,
}) => {
  if (!mode) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl bg-[#0c121e] border border-white/10 rounded-3xl shadow-[0_25px_60px_rgba(0,0,0,0.9)] overflow-hidden sleeve-frame flex flex-col max-h-[90vh]">
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'add' ? (
              <>
                <Plus className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">
                  เพิ่มข้อมูลใหม่ลงในตาราง:{' '}
                  <span className="text-amber-400">{activeTable}</span>
                </h3>
              </>
            ) : (
              <>
                <Edit2 className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-bold text-white">
                  แก้ไขข้อมูล:{' '}
                  <span className="text-amber-400 font-mono">
                    {editingRowId}
                  </span>
                </h3>
              </>
            )}
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {columns.map((col) => {
              const isPrimaryKey = mode === 'edit' && col.key === 'id';
              const rawVal = formState[col.key];
              return (
                <div
                  key={col.key}
                  className={col.type === 'textarea' ? 'sm:col-span-2' : ''}
                >
                  <label className="block text-xs font-bold text-gray-300 mb-1">
                    {col.label}{' '}
                    <span className="text-gray-500 font-mono text-[10px]">
                      ({col.key})
                    </span>
                  </label>

                  {isPrimaryKey ? (
                    <input
                      type="text"
                      readOnly
                      value={String(rawVal ?? '')}
                      className="w-full px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10 text-gray-400 text-xs font-mono cursor-not-allowed select-all"
                    />
                  ) : col.type === 'boolean' ? (
                    <select
                      value={String(rawVal ?? false)}
                      onChange={(e) =>
                        onChangeField(col.key, e.target.value === 'true')
                      }
                      className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs outline-none focus:border-amber-400"
                    >
                      <option value="false">FALSE (ปิด)</option>
                      <option value="true">TRUE (เปิด)</option>
                    </select>
                  ) : col.type === 'select' && col.options ? (
                    <select
                      value={String(rawVal ?? col.options[0])}
                      onChange={(e) => onChangeField(col.key, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs outline-none focus:border-amber-400"
                    >
                      {col.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : col.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={String(rawVal ?? '')}
                      onChange={(e) => onChangeField(col.key, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs outline-none focus:border-amber-400 font-mono"
                    />
                  ) : (
                    <input
                      type={col.type === 'number' ? 'number' : 'text'}
                      value={
                        rawVal === null || rawVal === undefined
                          ? ''
                          : String(rawVal)
                      }
                      onChange={(e) => onChangeField(col.key, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-white text-xs outline-none focus:border-amber-400 font-mono"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/10 text-gray-300 disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={
                mode === 'add'
                  ? 'px-5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-lg disabled:opacity-50'
                  : 'px-5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-gray-950 shadow-lg disabled:opacity-50'
              }
            >
              {isSubmitting
                ? 'กำลังบันทึก...'
                : mode === 'add'
                  ? 'บันทึกข้อมูล'
                  : 'อัปเดตข้อมูล'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
