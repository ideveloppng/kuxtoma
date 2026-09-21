'use client';

import type { ModifierGroup, ModifierOption } from '../../lib/types';
import { newModifierGroup } from '../../lib/restaurant';

function mkId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

interface Props {
  value: ModifierGroup[];
  onChange: (next: ModifierGroup[]) => void;
}

const inputCls = 'border border-[#E5E5E5] px-3 py-2.5 text-sm bg-[#F5F5F5] focus:outline-none focus:border-black';

export default function ModifierGroupsEditor({ value, onChange }: Props) {
  function patchGroup(id: string, patch: Partial<ModifierGroup>) {
    onChange(value.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }
  function patchOption(gid: string, oid: string, patch: Partial<ModifierOption>) {
    onChange(value.map((g) => g.id !== gid ? g : { ...g, options: g.options.map((o) => (o.id === oid ? { ...o, ...patch } : o)) }));
  }

  return (
    <div className="space-y-4">
      {value.map((g) => {
        const multi = g.maxSelect > 1;
        return (
          <div key={g.id} className="border border-[#E5E5E5] bg-[#FAFAFA] p-4 space-y-3">
            <div className="flex items-start gap-2">
              <input
                type="text"
                placeholder='Group name, e.g. "Choose a protein" or "Extras"'
                value={g.name}
                onChange={(e) => patchGroup(g.id, { name: e.target.value })}
                className={`${inputCls} flex-1`}
              />
              <button
                type="button"
                onClick={() => onChange(value.filter((x) => x.id !== g.id))}
                aria-label="Remove group"
                className="w-10 h-10 flex items-center justify-center border border-red-200 text-red-400 hover:bg-red-50 flex-shrink-0"
              >
                ×
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <select
                value={multi ? 'multi' : 'single'}
                onChange={(e) => patchGroup(g.id, { maxSelect: e.target.value === 'multi' ? Math.max(2, g.options.length) : 1 })}
                className={`${inputCls} py-2`}
              >
                <option value="single">Pick one</option>
                <option value="multi">Pick several</option>
              </select>
              {multi && (
                <label className="flex items-center gap-2 text-[11px] text-[#737373]">
                  Up to
                  <input
                    type="number" min={2} value={g.maxSelect}
                    onChange={(e) => patchGroup(g.id, { maxSelect: parseInt(e.target.value, 10) || 2 })}
                    className={`${inputCls} py-1.5 w-16`}
                  />
                </label>
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox" checked={g.required}
                  onChange={(e) => patchGroup(g.id, { required: e.target.checked })}
                  className="w-4 h-4 accent-black"
                />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#0A0A0A]">Customer must choose</span>
              </label>
            </div>

            <div className="space-y-2">
              {g.options.map((o) => (
                <div key={o.id} className="flex items-center gap-2">
                  <input
                    type="text" placeholder="Option name"
                    value={o.name}
                    onChange={(e) => patchOption(g.id, o.id, { name: e.target.value })}
                    className={`${inputCls} flex-1 min-w-0`}
                  />
                  <div className="flex items-center border border-[#E5E5E5] bg-[#F5F5F5] focus-within:border-black">
                    <span className="pl-3 text-sm text-[#737373]">+₦</span>
                    <input
                      type="number" min={0} step="0.01" placeholder="0"
                      value={o.price || ''}
                      onChange={(e) => patchOption(g.id, o.id, { price: parseFloat(e.target.value) || 0 })}
                      className="w-24 px-2 py-2.5 text-sm bg-transparent focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={g.options.length <= 1}
                    onClick={() => patchGroup(g.id, { options: g.options.filter((x) => x.id !== o.id) })}
                    aria-label="Remove option"
                    className="w-9 h-9 flex items-center justify-center border border-[#E5E5E5] text-[#AAAAAA] hover:text-red-500 hover:border-red-200 disabled:opacity-30 flex-shrink-0"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => patchGroup(g.id, { options: [...g.options, { id: mkId(), name: '', price: 0 }] })}
                className="text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] flex items-center gap-1.5"
              >
                <span className="text-base leading-none">+</span> Add option
              </button>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => onChange([...value, newModifierGroup()])}
        className="flex items-center justify-center gap-2 w-full border border-dashed border-[#CCCCCC] hover:border-black bg-[#F9F9F9] hover:bg-white py-3 text-[10px] font-bold uppercase tracking-widest text-[#737373] hover:text-[#0A0A0A] transition-all"
      >
        <span className="text-base leading-none">+</span> Add option group
      </button>
    </div>
  );
}
