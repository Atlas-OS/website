import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';
import { defineConfig, fontProviders, svgoOptimizer } from 'astro/config';
import cloudflareRedirects from './src/integrations/cloudflare-redirects';
import inlineHomeStyles from './src/integrations/inline-home-styles';
import pagefind from './src/integrations/pagefind';
import rehypeExternalLinks from './src/utils/rehype-external-links';

// Keep older Atlas playbooks, desktop shortcuts, and search results working after the docs restructure.
const legacyDocsRedirects = {
  '/getting-started/': '/docs/install/',
  '/getting-started/installation/': '/docs/install/manager/',
  '/docs/install/playbook/': '/docs/install/manager/',
  '/docs/install/ame-wizard/': '/docs/install/manager/',
  '/getting-started/post-installation/': '/docs/install/setup/',
  '/getting-started/post-installation/atlas-folder/': '/docs/atlas-configuration/atlas-folder/',
  '/getting-started/post-installation/atlas-folder/configuration/':
    '/docs/atlas-configuration/settings/',
  '/getting-started/post-installation/atlas-folder/general-configuration/':
    '/docs/atlas-configuration/settings/',
  '/getting-started/post-installation/atlas-folder/interface-tweaks/':
    '/docs/atlas-configuration/tweaks/',
  '/getting-started/post-installation/atlas-folder/windows-settings/':
    '/docs/atlas-configuration/windows/',
  '/getting-started/post-installation/atlas-folder/advanced-configuration/':
    '/docs/atlas-configuration/advanced/',
  '/getting-started/post-installation/atlas-folder/security/':
    '/docs/atlas-configuration/security/',
  '/getting-started/post-installation/drivers/getting-started/': '/docs/essential-setup/drivers/',
  '/getting-started/post-installation/software/getting-started/': '/docs/essential-setup/software/',
  '/getting-started/post-installation/software/web-browsers/':
    '/docs/essential-setup/software/browsers/',
  '/getting-started/post-installation/atlas-folder/troubleshooting/':
    '/docs/atlas-configuration/troubleshooting/',
  '/contributions/': '/docs/contributing/',
  '/getting-started/reverting-atlas/': '/docs/faq/reverting/',
  '/general-faq/': '/docs/faq/general/',
  '/general-faq/atlas-and-security/': '/docs/faq/general/#security-and-atlasos',
  '/general-faq/itunes-compatibility/': '/docs/faq/itunes-compatibility/',
  '/general-faq/bluetooth-compatibility/': '/docs/atlas-configuration/settings/#bluetooth',
  '/install-faq/': '/docs/faq/installation/',
  '/install-faq/removed-features/': '/docs/faq/installation/#what-was-removed-from-windows',
  '/docs/faq/ame/': '/docs/faq/installation/',
  '/docs/faq/atlas-iso-files/': '/docs/install/iso/',
  '/docs/essential-setup/software/image-viewer/': '/docs/essential-setup/software/#image-viewers',
  '/docs/essential-setup/software/media-playback/':
    '/docs/essential-setup/software/#video-and-music-players',
  '/docs/essential-setup/software/screenshotting/':
    '/docs/essential-setup/software/#screenshots-and-screen-recording',
  '/docs/essential-setup/software/system-info/':
    '/docs/essential-setup/software/#system-information',
  '/docs/essential-setup/software/text-editors/': '/docs/essential-setup/software/#text-editors',
  '/contributing/': '/docs/contributing/',
  '/contributing/contribution-guidelines/': '/docs/contributing/',
  '/contributing/playbook/': '/docs/contributing/atlas-package/',
  '/docs/contributing/playbook/': '/docs/contributing/atlas-package/',
  '/contributing/docs/': '/docs/contributing/docs/',
  '/contributing/testing/': '/docs/contributing/testing/',
  '/contributing/testing/what-to-test/': '/docs/contributing/testing/',
  '/contributing/reporting/': '/docs/contributing/reporting/',
  '/contributing/toolbox/': '/docs/contributing/toolbox/',
  '/branding/': '/docs/branding/',
};

// Retired files that old social shares and other sites may still link to.
const brandPreview = (path: string): [string, string] => [
  `/assets/images/brand/${path}.png`,
  `/assets/images/brand/${path}.avif`,
];
const legacyAssetRedirects = Object.fromEntries<string>([
  ['/defaultimg.png', '/og-image.png'],
  ...['avatars/preview-avatar-v1', 'avatars/preview-avatar-v2'].map(brandPreview),
  ...['banners/preview-banner-v1', 'banners/preview-banner-v2', 'banners/preview-banner-v3'].map(
    brandPreview,
  ),
]);

export default defineConfig({
  site: 'https://atlasos.net',
  trailingSlash: 'always',
  redirects: {
    ...legacyDocsRedirects,
    ...legacyAssetRedirects,
    '/openapi.json': 'https://api.atlasos.net/openapi.json',
    // The one Discord link Atlas publishes; a temporary redirect, so the invite it leads to can change.
    '/discord/': { status: 302, destination: 'https://discord.gg/atlasos' },
  },

  fonts: [
    {
      name: 'Inter',
      cssVariable: '--font-sans-source',
      // Keep optical sizing, but ship only the weights we use (see src/assets/fonts).
      provider: fontProviders.local(),
      options: {
        variants: [
          { src: ['./src/assets/fonts/inter-latin.woff2'], weight: '400 700', style: 'normal' },
        ],
      },
      display: 'swap',
    },
    {
      name: 'Archivo',
      cssVariable: '--font-display-source',
      provider: fontProviders.fontsource(),
      weights: [600, 700],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      display: 'swap',
    },
    {
      name: 'Fira Code',
      cssVariable: '--font-mono-source',
      provider: fontProviders.fontsource(),
      weights: [400, 600],
      styles: ['normal'],
      subsets: ['latin'],
      display: 'swap',
      // Keep inline code at a fixed character width while Fira Code loads.
      fallbacks: ['Courier New', 'monospace'],
      optimizedFallbacks: false,
    },
  ],

  build: {
    inlineStylesheets: 'auto',
    // Redirects ship as real 301s in _redirects (see the cloudflare-redirects integration), not HTML pages.
    redirects: false,
  },

  markdown: {
    processor: unified({
      rehypePlugins: [rehypeExternalLinks],
    }),
  },

  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
      config: { limitInputPixels: false },
    },
    responsiveStyles: true,
  },

  prefetch: {
    defaultStrategy: 'hover',
  },

  experimental: {
    // JSON schemas for docs frontmatter so editors can validate and autocomplete MDX files.
    contentIntellisense: true,
    svgOptimizer: svgoOptimizer(),
  },

  integrations: [
    icon(),
    mdx({ optimize: true }),
    inlineHomeStyles(),
    sitemap({ changefreq: 'weekly', priority: 0.8 }),
    // Search covers the documentation only; the homepage and legal pages are never indexed.
    pagefind({ includeGlob: 'docs/**/*.html' }),
    cloudflareRedirects(),
  ],

  // Vite 8 already minifies CSS with Lightning CSS and strips legal comments from minified output.
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Inline home-only CSS here. inlineHomeStyles handles the shared sheet on / alone.
      assetsInlineLimit(file, content) {
        if (file.endsWith('.css') && content.includes('.homepage-motion')) return true;
        return undefined;
      },
      chunkSizeWarningLimit: 1000,
    },
  },
});
