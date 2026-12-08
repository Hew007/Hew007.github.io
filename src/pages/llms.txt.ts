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

export const GET: APIRoute = async () => {
  const [posts, notes, essays] = await Promise.all([
    getPublishedPosts(),
    getPublishedNotes(),
    getPublishedEssays(),
  ]);

  const lines: string[] = [
    `# ${SITE.title} · ${SITE.brandEn}`,
    '',
    `> ${SITE.description} 作者：${SITE.author}（知乎「${SITE.zhihuName}」 / 微信公众号「${SITE.wechatName}」 / X ${SITE.xHandle} / GitHub @hew007），规范域名：${SITE.url}/ 。`,
    '',
    '## 站点导航',
    '',
    `- [首页](${SITE.url}/): 个人简介与近期更新汇总`,
    `- [关于作者](${SITE.url}/about/): 个人背景、开源项目及各平台账号（知乎「${SITE.zhihuName}」、X ${SITE.xHandle}、公众号「${SITE.wechatName}」）`,
    `- [全部文章 · Posts](${SITE.url}/posts/): 共 ${posts.length} 篇技术原理、AI 实践与工程复盘`,
    `- [数字花园 · Notes](${SITE.url}/notes/): 共 ${notes.length} 篇踩坑备忘、工具笔记与配置实操`,
    `- [生活随笔 · Essays](${SITE.url}/essays/): 共 ${essays.length} 篇工具观察与日常记录`,
    `- [RSS 订阅](${SITE.url}/rss.xml): 全站更新订阅源`,
    `- [Sitemap](${SITE.url}/sitemap-index.xml): 站点地图`,
    `- [全站 Markdown 语料 (llms-full.txt)](${SITE.url}/llms-full.txt): 供 AI 检索直接读取的完整文章正文汇总`,
    '',
    '## 文章 · Posts',
    '',
    ...posts.map((post) => {
      const slug = getSlug(post.id);
      const date = formatDate(post.data.pubDate);
      return `- [${post.data.title}](${SITE.url}/posts/${slug}/) (${date}, ${post.data.category}): ${post.data.description}`;
    }),
    '',
    '## 数字花园 · Notes',
    '',
    ...notes.map((note) => {
      const slug = getSlug(note.id);
      const date = formatDate(note.data.updatedDate ?? note.data.pubDate);
      const stage = stageMeta[note.data.stage].label;
      const desc = note.data.description || `${note.data.title}（${stage}）`;
      return `- [${note.data.title}](${SITE.url}/notes/${slug}/) (${date}, ${stage}): ${desc}`;
    }),
    '',
    '## 生活随笔 · Essays',
    '',
    ...essays.map((essay) => {
      const slug = getSlug(essay.id);
      const date = formatDate(essay.data.pubDate);
      const desc = essay.data.description || essay.data.title;
      return `- [${essay.data.title}](${SITE.url}/essays/${slug}/) (${date}): ${desc}`;
    }),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
