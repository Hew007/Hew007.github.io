import { useState } from 'react';

export default function ContextPropagationDemo() {
  const [version, setVersion] = useState(1);
  const [useMemoMiddle, setUseMemoMiddle] = useState(true);
  const [counts, setCounts] = useState({ provider: 1, middle: 1, consumer: 1 });
  const [pulse, setPulse] = useState({ provider: false, middle: false, consumer: false });

  const handleUpdate = () => {
    const nextMiddle = !useMemoMiddle;
    setVersion((v) => v + 1);
    setCounts((c) => ({
      provider: c.provider + 1,
      middle: nextMiddle ? c.middle + 1 : c.middle,
      consumer: c.consumer + 1,
    }));
    setPulse({ provider: true, middle: nextMiddle, consumer: true });
    setTimeout(() => {
      setPulse({ provider: false, middle: false, consumer: false });
    }, 550);
  };

  return (
    <div className="my-7 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4 not-prose">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
          <span className="text-xs font-medium text-[var(--fg)]">
            Context 穿透渲染演示
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[var(--muted)]">
            <input
              type="checkbox"
              checked={useMemoMiddle}
              onChange={(e) => setUseMemoMiddle(e.target.checked)}
              className="cursor-pointer accent-[var(--accent)]"
            />
            <span>Middle 使用 React.memo</span>
          </label>

          <button
            type="button"
            onClick={handleUpdate}
            className="px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90"
          >
            更新 Context 值 (v{version})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div
          className={`rounded-lg border p-3 space-y-1 bg-[var(--bg)] transition-all duration-300 ${
            pulse.provider
              ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]'
              : 'border-[var(--border)]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-code font-semibold text-[var(--fg)]">Provider</span>
            <span className="font-mono-code tabular-nums text-[var(--muted)]">
              渲染 <strong className="text-[var(--fg)]">{counts.provider}</strong> 次
            </span>
          </div>
          <div className="text-[var(--muted)]">提供新 value = v{version}</div>
        </div>

        <div
          className={`rounded-lg border p-3 space-y-1 bg-[var(--bg)] transition-all duration-300 ${
            pulse.middle
              ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]'
              : 'border-[var(--border)]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-code font-semibold text-[var(--fg)]">Middle</span>
            <span className="font-mono-code tabular-nums text-[var(--muted)]">
              渲染 <strong className="text-[var(--fg)]">{counts.middle}</strong> 次
            </span>
          </div>
          <div className="text-[var(--muted)]">
            {useMemoMiddle ? 'memo 保护中 · 跳过渲染' : '未保护 · 随父级重绘'}
          </div>
        </div>

        <div
          className={`rounded-lg border p-3 space-y-1 bg-[var(--bg)] transition-all duration-300 ${
            pulse.consumer
              ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]'
              : 'border-[var(--border)]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-code font-semibold text-[var(--fg)]">Consumer</span>
            <span className="font-mono-code tabular-nums text-[var(--muted)]">
              渲染 <strong className="text-[var(--fg)]">{counts.consumer}</strong> 次
            </span>
          </div>
          <div className="text-[var(--accent)]">useContext() 直接唤醒</div>
        </div>
      </div>
    </div>
  );
}
