import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '@/config/site';
import {
  getPublishedEssays,
  getPublishedNotes,
  getPublishedPosts,
  getSlug,
} from '@/utils/content';

export async function GET(context: APIContext) {
  const [posts, notes, essays] = await Promise.all([
    getPublishedPosts(),
    getPublishedNotes(),
    getPublishedEssays(),
  ]);

  const items = [
    ...posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.pubDate,
      description: post.data.description,
      link: `/posts/${getSlug(post.id)}/`,
    })),
    ...notes.map((note) => ({
      title: `[笔记] ${note.data.title}`,
      pubDate: note.data.updatedDate ?? note.data.pubDate,
      description: note.data.description ?? `${note.data.title}（数字花园笔记）`,
      link: `/notes/${getSlug(note.id)}/`,
    })),
    ...essays.map((essay) => ({
      title: `[随笔] ${essay.data.title}`,
      pubDate: essay.data.pubDate,
      description: essay.data.description ?? `${essay.data.title}（生活随笔）`,
      link: `/essays/${getSlug(essay.id)}/`,
    })),
  ].sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());

  return rss({
    title: `${SITE.title} · ${SITE.brandEn}`,
    description: SITE.description,
    site: context.site ?? SITE.url,
    items,
    customData: '<language>zh-cn</language>',
  });
}
