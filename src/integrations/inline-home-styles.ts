import type { AstroIntegration } from 'astro';
import { readFile, writeFile } from 'node:fs/promises';

/**
 * Astro's inlineStylesheets decision is shared by every page using a CSS chunk.
 * Inline the built base sheet only on the homepage. Docs and other pages reuse
 * the hashed file from cache. Keep the link's position in the cascade.
 */
export default function inlineHomeStyles(): AstroIntegration {
  return {
    name: 'inline-home-styles',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const home = new URL('index.html', dir);
        const html = await readFile(home, 'utf8');
        const link = html.match(
          /<link rel="stylesheet" href="\/(_astro\/BaseLayout\.[\w-]+\.css)">/,
        );
        if (!link?.[1]) return;

        const css = await readFile(new URL(link[1], dir), 'utf8');
        await writeFile(
          home,
          html.replace(link[0], () => `<style>${css}</style>`),
        );
      },
    },
  };
}
