import type { APIRoute } from 'astro';
import { SITE } from '@/config/site';
import {
  formatDate,
  getPublishedEssays,
  getPublishedNotes,
  getPublishedPosts,
  getSlug,
  stageMeta,
} from '@/utils/content';

function cleanMarkdownForLlm(rawBody: string = '', articleUrl: string): string {
  return rawBody
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(
      /<Image\b[^>]*?\balt=(?:["']([^"']*)["']|\{["']([^"']*)["']\})[^>]*?\/>/g,
      '![$1$2]'
    )
    .replace(/<Image\b[^>]*?\/>/g, '')
    .replace(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/g, '*$1*')
    .replace(/<br\s*\/?>/gi, ' / ')
    .replace(/<\/?(?:div|figure|span)\b[^>]*>/g, '')
    .replace(/<[A-Z][A-Za-z0-9]*\b[^>]*>[\s\S]*?<\/[A-Z][A-Za-z0-9]*>/g, `*(交互组件演示请访问原文：${articleUrl})*`)
    .replace(/<[A-Z][A-Za-z0-9]*\b[^>]*\/>/g, `*(交互组件演示请访问原文：${articleUrl})*`)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const GET: APIRoute = async () => {
  const [posts, notes, essays] = await Promise.all([
    getPublishedPosts(),
    getPublishedNotes(),
    getPublishedEssays(),
  ]);

  const sections: string[] = [
    `# ${SITE.title} · ${SITE.brandEn} — 全站文章正文汇总`,
    '',
    `> ${SITE.description}`,
    // `> 作者：${SITE.author}（知乎「${SITE.zhihuName}」：${SITE.zhihu} ｜ X：${SITE.x} ｜ GitHub：${SITE.github} ｜ 微信公众号：${SITE.wechatName}）`,
    `> 作者：${SITE.author}（X：${SITE.x} ｜ GitHub：${SITE.github} ｜ 邮箱：${SITE.email}）`,
    `> 索引页：${SITE.url}/llms.txt`,
    '',
  ];

  for (const post of posts) {
    const slug = getSlug(post.id);
    const url = `${SITE.url}/posts/${slug}/`;
    const date = formatDate(post.data.pubDate);
    const tags = post.data.tags.length > 0 ? post.data.tags.join(', ') : post.data.category;
    sections.push(
      '---',
      '',
      `## [文章] ${post.data.title}`,
      '',
      `- URL: ${url}`,
      `- Date: ${date}`,
      `- Category: ${post.data.category}`,
      `- Tags: ${tags}`,
      `- Summary: ${post.data.description}`,
      '',
      cleanMarkdownForLlm(post.body, url),
      ''
    );
  }

  for (const note of notes) {
    const slug = getSlug(note.id);
    const url = `${SITE.url}/notes/${slug}/`;
    const date = formatDate(note.data.updatedDate ?? note.data.pubDate);
    const stage = stageMeta[note.data.stage].label;
    sections.push(
      '---',
      '',
      `## [笔记] ${note.data.title}`,
      '',
      `- URL: ${url}`,
      `- Date: ${date}`,
      `- Stage: ${stage}`,
      ...(note.data.description ? [`- Summary: ${note.data.description}`] : []),
      '',
      cleanMarkdownForLlm(note.body, url),
      ''
    );
  }

  for (const essay of essays) {
    const slug = getSlug(essay.id);
    const url = `${SITE.url}/essays/${slug}/`;
    const date = formatDate(essay.data.pubDate);
    sections.push(
      '---',
      '',
      `## [随笔] ${essay.data.title}`,
      '',
      `- URL: ${url}`,
      `- Date: ${date}`,
      ...(essay.data.description ? [`- Summary: ${essay.data.description}`] : []),
      '',
      cleanMarkdownForLlm(essay.body, url),
      ''
    );
  }

  return new Response(sections.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
