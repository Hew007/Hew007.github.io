import { useEffect, useRef } from 'react';
import { SITE } from '@/config/site';

export default function Giscus() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { repo, repoId, category, categoryId, mapping, lang } = SITE.giscus;
  const isConfigured = Boolean(repoId && categoryId);

  useEffect(() => {
    if (!isConfigured) return;
    const container = containerRef.current;
    if (!container) return;

    const getTheme = () =>
      document.documentElement.classList.contains('dark') ? 'dark_dimmed' : 'light';

    container.innerHTML = '';
    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.setAttribute('data-repo', repo);
    script.setAttribute('data-repo-id', repoId);
    script.setAttribute('data-category', category);
    script.setAttribute('data-category-id', categoryId);
    script.setAttribute('data-mapping', mapping);
    script.setAttribute('data-strict', '0');
    script.setAttribute('data-reactions-enabled', '1');
    script.setAttribute('data-emit-metadata', '0');
    script.setAttribute('data-input-position', 'top');
    script.setAttribute('data-theme', getTheme());
    script.setAttribute('data-lang', lang);
    script.setAttribute('crossorigin', 'anonymous');
    script.async = true;
    container.appendChild(script);

    const observer = new MutationObserver(() => {
      const iframe = container.querySelector<HTMLIFrameElement>('iframe.giscus-frame');
      iframe?.contentWindow?.postMessage(
        { giscus: { setConfig: { theme: getTheme() } } },
        'https://giscus.app'
      );
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => observer.disconnect();
  }, [isConfigured, repo, repoId, category, categoryId, mapping, lang]);

  return (
    <section
      className="mt-14 pt-8 border-t border-[var(--border)] space-y-4"
      aria-label="评论区"
      data-pagefind-ignore
    >
      <div className="flex items-center justify-between text-xs text-[var(--muted)]">
        <span className="font-medium">评论 · Giscus</span>
        <span>基于 GitHub Discussions，自动适配明暗主题</span>
      </div>

      {isConfigured ? (
        <div ref={containerRef} className="giscus" />
      ) : (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--muted)] space-y-2 leading-relaxed">
          <p className="text-[var(--fg)] font-medium">Giscus 评论已预留就绪</p>
          <p>
            在 GitHub 仓库开启 Discussions 后，前往{' '}
            <a
              href="https://giscus.app/zh-CN"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[var(--border)] hover:text-[var(--accent)]"
            >
              giscus.app
            </a>{' '}
            获取 <code className="font-mono-code">repoId</code> 和{' '}
            <code className="font-mono-code">categoryId</code>，填入{' '}
            <code className="font-mono-code">src/config/site.ts</code> 即可自动激活评论区。
          </p>
        </div>
      )}
    </section>
  );
}
