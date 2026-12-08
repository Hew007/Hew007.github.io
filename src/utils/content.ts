import { getCollection, type CollectionEntry } from 'astro:content';

export type NoteStage = 'seed' | 'growing' | 'evergreen';

export const stageMeta: Record<NoteStage, { emoji: string; label: string; full: string }> = {
  seed: { emoji: '🌱', label: '刚记下', full: '🌱 刚记下' },
  growing: { emoji: '🌿', label: '完善中', full: '🌿 完善中' },
  evergreen: { emoji: '🌳', label: '已沉淀', full: '🌳 已沉淀' },
};

export function getSlug(id: string): string {
  return id.replace(/\/index\.(md|mdx)$/i, '').replace(/\.(md|mdx)$/i, '').replace(/\/index$/i, '');
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${m}-${d}`;
}

export function getWordCount(rawBody: string = ''): number {
  const cleaned = rawBody
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  const cjkChars = (cleaned.match(/[\u4e00-\u9fa5]/g) || []).length;
  const latinWords = (cleaned.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[a-zA-Z0-9_]+/g) || []).length;
  return cjkChars + latinWords;
}

export function getReadingTime(rawBody: string = ''): number {
  const cleaned = rawBody
    .replace(/^---[\s\S]*?---/, '')
    .replace(/```[\s\S]*?```/g, ' code ')
    .replace(/<[^>]+>/g, ' ');
  const cjkChars = (cleaned.match(/[\u4e00-\u9fa5]/g) || []).length;
  const latinWords = (cleaned.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[a-zA-Z0-9_]+/g) || []).length;
  const minutes = Math.ceil(cjkChars / 300 + latinWords / 200);
  return Math.max(1, minutes);
}

export async function getPublishedPosts(): Promise<CollectionEntry<'posts'>[]> {
  const items = await getCollection('posts', ({ data }) => (import.meta.env.PROD ? !data.draft : true));
  return items.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export async function getPublishedNotes(): Promise<CollectionEntry<'notes'>[]> {
  const items = await getCollection('notes', ({ data }) => (import.meta.env.PROD ? !data.draft : true));
  return items.sort((a, b) => {
    const aDate = (a.data.updatedDate ?? a.data.pubDate).valueOf();
    const bDate = (b.data.updatedDate ?? b.data.pubDate).valueOf();
    return bDate - aDate;
  });
}

export async function getPublishedEssays(): Promise<CollectionEntry<'essays'>[]> {
  const items = await getCollection('essays', ({ data }) => (import.meta.env.PROD ? !data.draft : true));
  return items.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}
