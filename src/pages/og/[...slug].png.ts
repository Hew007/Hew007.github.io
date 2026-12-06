import type { APIRoute } from 'astro';
import { Resvg } from '@resvg/resvg-js';
import { SITE } from '@/config/site';
import {
  formatDate,
  getPublishedEssays,
  getPublishedNotes,
  getPublishedPosts,
  getSlug,
} from '@/utils/content';

interface OgPayload {
  slug: string;
  category: string;
  title: string;
  description: string;
  date: string;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxUnitsPerLine: number, maxLines: number): string[] {
  const lines: string[] = [];
  let current = '';
  let units = 0;
  const chars = Array.from(text.trim());

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const chUnits = /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(ch) ? 2 : 1.05;
    if (units + chUnits > maxUnitsPerLine && current.length > 0) {
      // Avoid breaking inside an ASCII word when a space exists nearby
      const isAsciiChar = /[a-zA-Z0-9.]/.test(ch);
      const lastSpace = current.lastIndexOf(' ');
      if (isAsciiChar && lastSpace > current.length * 0.5) {
        const linePart = current.slice(0, lastSpace);
        const carry = current.slice(lastSpace + 1);
        lines.push(linePart);
        current = carry + ch;
        units = Array.from(current).reduce(
          (sum, c) => sum + (/[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(c) ? 2 : 1.05),
          0
        );
      } else {
        lines.push(current);
        current = ch === ' ' ? '' : ch;
        units = ch === ' ' ? 0 : chUnits;
      }
      if (lines.length >= maxLines) break;
    } else {
      current += ch;
      units += chUnits;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (lines.length === maxLines && current) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
  }

  return lines;
}

function renderOgSvg(data: OgPayload): string {
  const titleLines = wrapLines(data.title, 34, 2);
  const descLines = wrapLines(data.description, 60, 2);

  const titleStartY = titleLines.length === 1 ? 295 : 262;
  const descStartY = titleStartY + titleLines.length * 64 + 18;

  const dotCircles: string[] = [];
  for (let x = 860; x <= 1140; x += 32) {
    for (let y = 56; y <= 280; y += 32) {
      const dist = Math.hypot(x - 1020, y - 140);
      const opacity = Math.max(0.04, 0.16 - dist / 1400).toFixed(2);
      dotCircles.push(`<circle cx="${x}" cy="${y}" r="1.6" fill="#B8503A" fill-opacity="${opacity}" />`);
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#FAF9F6" />
  <rect x="28" y="28" width="1144" height="574" rx="16" fill="none" stroke="#E8E5DE" stroke-width="1.5" />
  ${dotCircles.join('\n  ')}
  <circle cx="1050" cy="120" r="145" fill="none" stroke="#B8503A" stroke-opacity="0.16" stroke-width="1.2" />
  <circle cx="1050" cy="120" r="95" fill="none" stroke="#1C1B18" stroke-opacity="0.08" stroke-dasharray="4 6" stroke-width="1" />

  <!-- Top Metadata -->
  <circle cx="92" cy="96" r="5" fill="#B8503A" />
  <text x="110" y="102" font-family="Noto Sans CJK SC, Microsoft YaHei, Segoe UI, sans-serif" font-size="20" fill="#6F6C65" letter-spacing="1.5">
    ${escapeXml(data.category.toUpperCase())}
  </text>
  <text x="1108" y="102" text-anchor="end" font-family="Consolas, Microsoft YaHei, monospace" font-size="20" fill="#6F6C65">
    ${escapeXml(data.date)}
  </text>

  <!-- Title -->
  ${titleLines
    .map(
      (line, idx) =>
        `<text x="86" y="${titleStartY + idx * 66}" font-family="Noto Serif CJK SC, Songti SC, Microsoft YaHei, Georgia, serif" font-size="50" font-weight="700" fill="#1C1B18">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Description -->
  ${descLines
    .map(
      (line, idx) =>
        `<text x="86" y="${descStartY + idx * 36}" font-family="Noto Sans CJK SC, Microsoft YaHei, Segoe UI, sans-serif" font-size="24" fill="#6F6C65">${escapeXml(line)}</text>`
    )
    .join('\n  ')}

  <!-- Footer -->
  <line x1="86" y1="504" x2="1114" y2="504" stroke="#E8E5DE" stroke-width="1.5" />
  <rect x="86" y="503" width="52" height="3" fill="#B8503A" />

  <text x="86" y="554" font-family="Noto Serif CJK SC, Songti SC, Microsoft YaHei, Georgia, serif" font-size="26" font-weight="700" fill="#1C1B18">
    ${escapeXml(SITE.brand)}
  </text>
  <text x="176" y="554" font-family="Georgia, serif" font-style="italic" font-size="24" fill="#6F6C65">
    ${escapeXml(SITE.brandEn)}
  </text>
  <text x="1114" y="554" text-anchor="end" font-family="Consolas, Microsoft YaHei, monospace" font-size="20" fill="#6F6C65">
    hew007.github.io
  </text>
</svg>`;
}

export async function getStaticPaths() {
  const [posts, notes, essays] = await Promise.all([
    getPublishedPosts(),
    getPublishedNotes(),
    getPublishedEssays(),
  ]);

  const entries: OgPayload[] = [
    {
      slug: 'default',
      category: 'Personal Blog · Digital Garden',
      title: `${SITE.title} · ${SITE.brandEn}`,
      description: SITE.description,
      date: SITE.motto,
    },
    ...posts.map((post) => ({
      slug: `posts/${getSlug(post.id)}`,
      category: `Post · ${post.data.category}`,
      title: post.data.title,
      description: post.data.description,
      date: formatDate(post.data.pubDate),
    })),
    ...notes.map((note) => ({
      slug: `notes/${getSlug(note.id)}`,
      category: 'Digital Garden · Note',
      title: note.data.title,
      description: note.data.description ?? '学习笔记与碎片知识整理。',
      date: formatDate(note.data.updatedDate ?? note.data.pubDate),
    })),
    ...essays.map((essay) => ({
      slug: `essays/${getSlug(essay.id)}`,
      category: 'Essay · 随笔',
      title: essay.data.title,
      description: essay.data.description ?? '生活观察与读书随笔。',
      date: formatDate(essay.data.pubDate),
    })),
  ];

  return entries.map((item) => ({
    params: { slug: item.slug },
    props: item,
  }));
}

export const GET: APIRoute = async ({ props }) => {
  const data = props as OgPayload;
  const svg = renderOgSvg(data);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: {
      loadSystemFonts: true,
      defaultFontFamily: 'Microsoft YaHei',
    },
  });
  const pngBuffer = resvg.render().asPng();

  return new Response(new Uint8Array(pngBuffer), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
