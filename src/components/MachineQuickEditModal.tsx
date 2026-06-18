import { useState } from 'react';
import { Machine, MachineModel } from '../types';

interface Props {
  machine: Machine;
  models: MachineModel[];
  onSave: (patch: { number: string; machineModelId?: string; modelName: string }) => void;
  onDelete: () => void;
  onClose: () => void;
}

export default function MachineQuickEditModal({ machine, models, onSave, onDelete, onClose }: Props) {
  const [number, setNumber] = useState(machine.number);
  const [machineModelId, setMachineModelId] = useState(machine.machineModelId ?? '');

  const inputCls =
    'w-full border border-gray-300 rounded-lg px-3 py-2 text-base outline-none focus:border-blue-500';

  function handleSave() {
    if (!number.trim()) return;
    const selected = models.find(m => m.id === machineModelId);
    onSave({
      number: number.trim(),
      machineModelId: machineModelId || undefined,
      modelName: selected?.name ?? (machineModelId ? '' : machine.modelName),
    });
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end z-50" onClick={onClose}>
      <div
        className="bg-white w-full rounded-t-2xl flex flex-col max-h-[80vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-gray-100">
          <h2 className="text-base font-bold text-gray-800">
            台 {machine.number} を編集
          </h2>
          <button className="text-gray-400 active:text-gray-600 p-1 text-lg" onClick={onClose}>✕</button>
        </div>

        {/* フォーム */}
        <div className="overflow-y-auto flex-1 px-5 py-4 flex flex-col gap-4">
          <div>
            <label className="text-sm font-medium text-gray-600">
              台番号 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              className={`mt-1 ${inputCls}`}
              value={number}
              onChange={e => setNumber(e.target.value)}
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-600">機種名（機種DB参照）</label>
            <select
              className={`mt-1 ${inputCls} bg-white`}
              value={machineModelId}
              onChange={e => setMachineModelId(e.target.value)}
            >
              <option value="">未設定</option>
              {models.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            {models.length === 0 && (
              <p className="text-xs text-gray-400 mt-1">機種DBに機種を登録すると選択できます</p>
            )}
          </div>
        </div>

        {/* ボタン */}
        <div className="px-5 py-4 border-t border-gray-100 flex gap-2">
          <button
            className="px-4 py-3 rounded-xl border border-red-300 text-red-500 font-medium text-sm active:bg-red-50"
            onClick={onDelete}
          >
            削除
          </button>
          <button
            className="flex-1 py-3 rounded-xl border border-gray-300 text-gray-600 font-medium"
            onClick={onClose}
          >
            キャンセル
          </button>
          <button
            className="flex-1 py-3 rounded-xl bg-blue-700 text-white font-medium active:bg-blue-800 disabled:opacity-40"
            disabled={!number.trim()}
            onClick={handleSave}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
