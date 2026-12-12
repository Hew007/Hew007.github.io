import { useState } from 'react';

type TabKey = 'all' | 'google-play' | 'apple-giftcard' | 'appstore-direct' | 'web-direct';

interface FlowStep {
  title: string;
  sub: string;
}

interface PaymentRoute {
  key: Exclude<TabKey, 'all'>;
  tabLabel: string;
  badge: string;
  status: 'pass' | 'fail';
  title: string;
  summary: string;
  steps: FlowStep[];
  mor: string;
  visibility: string;
  reason: string;
}

const ROUTES: PaymentRoute[] = [
  {
    key: 'google-play',
    tabLabel: '安卓 Google Play',
    badge: '安卓可行',
    status: 'pass',
    title: '路径 1 · 安卓 Google Play 内购',
    summary: 'Google Play 作为应用商店完成扣款，不把银行卡信息透传给 AI 厂商，且允许海外付款资料绑定国内国际卡。',
    steps: [
      { title: '国内 Visa / 万事达卡', sub: '开通境外线上消费' },
      { title: 'Google Play 付款资料', sub: '美区免税州或日区均可绑定' },
      { title: 'Google (MoR) 结算', sub: '应用内购账单代收' },
      { title: 'AI 厂商收到订阅回执', sub: '看不到国内卡 BIN，订阅生效' },
    ],
    mor: 'Google（Google Play 应用商店）充当记录商家（MoR），由 Google 向用户收款后再向 AI 厂商结算。',
    visibility: 'Google 可以看到国内 Visa/万事达卡的信息；OpenAI、Anthropic 等厂商只收到订单号和商店地区，看不到卡号和发卡国。',
    reason: 'Google Play 允许海外付款资料绑定中国大陆发行的国际信用卡；同时因为由 Google 统一结算，AI 厂商自身的地区风控不会直接介入。',
  },
  {
    key: 'apple-giftcard',
    tabLabel: '苹果官网礼品卡',
    badge: '苹果可行',
    status: 'pass',
    title: '路径 2 · 美区苹果官网买礼品卡充值',
    summary: '先在苹果美国官网网页端买成电子礼品卡，兑换为美区账户余额，再在 App Store 里用余额订阅。',
    steps: [
      { title: '国内 Visa / 万事达卡', sub: '网页 Apple Pay 或游客模式付款' },
      { title: 'apple.com 美区网页', sub: '在线零售收银台（非 App 内）' },
      { title: '兑换美区 Apple ID 余额', sub: '转为美区账户余额' },
      { title: 'Apple (MoR) 扣余额', sub: 'App 内购续费，不再校验银行卡' },
    ],
    mor: '第一步买卡走 Apple 在线零售收银台；第二步 App 内订阅由 Apple（App Store）充当记录商家（MoR），扣除账户余额后与厂商结算。',
    visibility: '买卡阶段由官网零售网关核验卡片；兑换进账户余额后，订阅阶段只花美区余额，后续扣费不会再校验发卡国。',
    reason: '用两步购买把跨区银行卡变成了美区账户余额：网页端支持国际卡结账，App Store 只面对合规的美区余额。',
  },
  {
    key: 'appstore-direct',
    tabLabel: 'App Store 直刷 Apple Pay',
    badge: '常见被拒',
    status: 'fail',
    title: '路径 3 · 美区 App Store 直接用 Apple Pay 扣国内卡',
    summary: '卡片可以放进 Apple Wallet，但美区 App Store 结算时会核对发卡国家，跨区卡片容易被拦截。',
    steps: [
      { title: '国内 Visa / 万事达卡', sub: '发卡国标识为 CN' },
      { title: 'Apple Wallet 钱包', sub: '发卡行支持，可顺利绑卡' },
      { title: '美区 App Store 计费校验', sub: '要求付款方式与商店地区一致' },
      { title: '扣款被拒绝', sub: '能绑进钱包，但商店结算未通过' },
    ],
    mor: 'Apple Media Services（App Store 美区结算系统）直接作为扣款方审核底层付款方式。',
    visibility: '虽然 Apple Pay 使用设备虚拟卡号（DPAN），但苹果的计费系统依然能读出底层卡片的发卡国为 CN。',
    reason: 'Apple Wallet 只决定发卡行是否支持把卡加入手机钱包；美区 App Store 对数字订阅要求发卡国与商店地区一致，跨区卡片经常在扣款时被拒。',
  },
  {
    key: 'web-direct',
    tabLabel: '官网 / 网页钱包透传',
    badge: '常见被拒',
    status: 'fail',
    title: '路径 4 · AI 官网直填卡 / 网页调起 Apple Pay 或 Google Pay',
    summary: '在网页端点击 Apple Pay 或 Google Pay 只是调用钱包提交付款，网关仍能识别底层卡的发卡国。',
    steps: [
      { title: '国内 Visa / 万事达卡', sub: '直填卡号或调起网页钱包' },
      { title: 'DPAN 令牌传递', sub: '仅替换明文卡号，仍带 CN 元数据' },
      { title: 'Stripe 风控与 AVS 校验', sub: '比对发卡国、IP 与账单地址' },
      { title: 'AI 厂商 (MoR) 拒付', sub: '触发地区或风控拦截' },
    ],
    mor: 'OpenAI、Anthropic 等 AI 公司自己（经由 Stripe 等支付服务商）充当记录商家（MoR）。',
    visibility: '直填卡号会暴露完整 BIN；即使用网页版 Apple Pay 或 Google Pay，Stripe 依然能从令牌目录查到真实发卡国（CN）。',
    reason: '这些服务本身没有面向中国大陆开放销售，加上 Stripe 对 AI 订阅的 BIN、美国地址核对（AVS）和 3DS 验证要求较严，国内卡实测大多会被拒绝。',
  },
];

const TABS: { key: TabKey; label: string }[] = [
  { key: 'all', label: '全路径总览' },
  { key: 'google-play', label: '安卓 Google Play' },
  { key: 'apple-giftcard', label: '苹果官网礼品卡' },
  { key: 'appstore-direct', label: 'App Store 直刷' },
  { key: 'web-direct', label: '官网 / 网页钱包' },
];

function StatusIcon({ status }: { status: 'pass' | 'fail' }) {
  if (status === 'pass') {
    return (
      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5 8.2L7 10.2L11.2 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 5.5L10.5 10.5M10.5 5.5L5.5 10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function StepArrow() {
  return (
    <svg
      className="w-4 h-4 shrink-0 text-[var(--muted)] rotate-90 sm:rotate-0 mx-auto sm:mx-0"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path d="M3 8H13M13 8L9.5 4.5M13 8L9.5 11.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AiPaymentFlowDiagram() {
  const [activeTab, setActiveTab] = useState<TabKey>('all');

  const visibleRoutes = activeTab === 'all' ? ROUTES : ROUTES.filter((r) => r.key === activeTab);

  return (
    <div
      role="region"
      aria-label="海外 AI 订阅支付链路与风控原理图解"
      className="my-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4 not-prose"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
          <span className="text-xs sm:text-sm font-medium text-[var(--fg)]">
            4 条常见支付链路对比
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="支付路径切换">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-pressed={isActive}
                onClick={() => setActiveTab(tab.key)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition border ${
                  isActive
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3.5">
        {visibleRoutes.map((route) => {
          const isPass = route.status === 'pass';
          const badgeClass = isPass
            ? 'border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'border-rose-600/25 bg-rose-500/10 text-rose-700 dark:text-rose-300';
          const lastStepBorder = isPass
            ? 'border-emerald-600/35 bg-emerald-500/5'
            : 'border-rose-600/35 bg-rose-500/5';

          return (
            <div
              key={route.key}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[var(--fg)]">{route.title}</h4>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${badgeClass}`}
                >
                  <StatusIcon status={route.status} />
                  {route.badge}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[var(--muted)]">{route.summary}</p>

              <div className="flex flex-col sm:flex-row sm:items-stretch gap-2 pt-1">
                {route.steps.map((step, idx) => {
                  const isLast = idx === route.steps.length - 1;
                  return (
                    <div key={step.title} className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
                      <div
                        className={`flex-1 rounded-md border px-2.5 py-2 space-y-0.5 ${
                          isLast ? lastStepBorder : 'border-[var(--border)] bg-[var(--surface)]'
                        }`}
                      >
                        <div className="text-xs font-medium text-[var(--fg)] leading-snug">
                          {step.title}
                        </div>
                        <div className="text-[11px] text-[var(--muted)] leading-snug">
                          {step.sub}
                        </div>
                      </div>
                      {!isLast && <StepArrow />}
                    </div>
                  );
                })}
              </div>

              {activeTab !== 'all' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--border)] text-xs">
                  <div className="rounded-md bg-[var(--surface)] p-2.5 space-y-1">
                    <div className="font-medium text-[var(--fg)]">1. 谁是记录商家 (MoR)</div>
                    <p className="text-[var(--muted)] leading-relaxed">{route.mor}</p>
                  </div>
                  <div className="rounded-md bg-[var(--surface)] p-2.5 space-y-1">
                    <div className="font-medium text-[var(--fg)]">2. 下游看到什么卡信息</div>
                    <p className="text-[var(--muted)] leading-relaxed">{route.visibility}</p>
                  </div>
                  <div className="rounded-md bg-[var(--surface)] p-2.5 space-y-1">
                    <div className="font-medium text-[var(--fg)]">3. 放行或拦截的原因</div>
                    <p className="text-[var(--muted)] leading-relaxed">{route.reason}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-2 border-t border-[var(--border)] text-[11px] text-[var(--muted)]">
        点击上方标签，可以分别查看每条链路的收款主体和校验环节。
      </div>
    </div>
  );
}
