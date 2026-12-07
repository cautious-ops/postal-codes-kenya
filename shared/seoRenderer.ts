import {
  KENYA_COUNTIES,
  POSTAL_ENTRIES,
  findEntryBySlugOrCode,
  getCountiesSummary,
  getRelatedEntries,
  resolveCountyFilter,
  type PostalEntry,
} from './postalService.ts';

function firstHeaderValue(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;
  return raw.split(',')[0]?.trim() || undefined;
}

export function resolveRequestBaseUrl(
  headers: Record<string, string | string[] | undefined>,
  fallbackProtocol = 'https'
): string {
  const host = firstHeaderValue(headers['x-forwarded-host']) ?? firstHeaderValue(headers.host);
  if (host) {
    const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(host);
    const proto =
      firstHeaderValue(headers['x-forwarded-proto']) ?? (isLocal ? 'http' : fallbackProtocol);
    return `${proto}://${host}`.replace(/\/+$/, '');
  }

  const envUrl =
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined) ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);

  return (envUrl ?? 'http://localhost:3000').replace(/\/+$/, '');
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `User-agent: *\nAllow: /\n\nSitemap: ${cleanBase}/sitemap.xml\n`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildSitemapXml(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const urls: string[] = [
    `  <url>\n    <loc>${escapeXml(cleanBase)}/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    `  <url>\n    <loc>${escapeXml(cleanBase)}/privacy</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.4</priority>\n  </url>`,
    `  <url>\n    <loc>${escapeXml(cleanBase)}/terms</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.4</priority>\n  </url>`,
  ];

  for (const county of KENYA_COUNTIES) {
    urls.push(
      `  <url>\n    <loc>${escapeXml(`${cleanBase}/county/${county.slug}`)}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`
    );
  }

  for (const entry of POSTAL_ENTRIES) {
    urls.push(
      `  <url>\n    <loc>${escapeXml(`${cleanBase}/postal-code/${entry.slug}`)}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
}

export function buildHomeSeoHtmlPage(baseUrl: string): { status: number; html: string } {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const title = 'Kenya Postal Codes – Quick Checkup Tool (All 647 Codes)';
  const description =
    'Instant Kenya postal code checkup tool for all 647 post offices across 47 counties (1 Mombasa to 47 Nairobi). Look up any code, town, or address fast.';
  const canonicalUrl = `${cleanBase}/`;
  const logoUrl = `${cleanBase}/assets/aistudio/be00bca6-2afe-493f-8f84-c956f0d49533_16fefaa7.png`;

  const counties = getCountiesSummary();
  const topOffices = [
    '00100-nairobi-gpo',
    '00200-city-square',
    '00800-westlands',
    '00502-karen',
    '80118-nyali',
    '80101-bamburi',
    '20100-nakuru',
    '30100-eldoret-gpo',
    '40101-ahero',
    '10100-nyeri',
    '50100-kakamega',
    '90100-machakos',
  ]
    .map((slug) => findEntryBySlugOrCode(slug))
    .filter((item): item is PostalEntry => Boolean(item));

  const jsonLd = JSON.stringify([
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Kenya Postal Directory',
      url: canonicalUrl,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${cleanBase}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Kenya Postal Codes Checkup Tool',
      url: canonicalUrl,
      description,
      applicationCategory: 'UtilityApplication',
      operatingSystem: 'All',
      featureList: [
        'Instant 5-digit Kenya postal code checkup tool (00100–90408)',
        'Search by town, post office, postal code, or Kenya county number (1 Mombasa to 47 Nairobi)',
        'Preformatted Kenya P.O. Box mailing & letter address generator',
        'Free public REST API & embeddable website widgets',
      ],
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'KES',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'Kenya Official 647 Postal Codes & 47 Counties Dataset',
      description:
        'Complete directory of all 647 Kenyan postal offices (00100–90408) mapped to all 47 Counties of Kenya (1 Mombasa to 47 Nairobi).',
      license: 'https://creativecommons.org/publicdomain/zero/1.0/',
      spatialCoverage: { '@type': 'Place', name: 'Kenya' },
      distribution: [
        {
          '@type': 'DataDownload',
          encodingFormat: 'application/json',
          contentUrl: `${cleanBase}/api/lookup?limit=all`,
        },
        {
          '@type': 'DataDownload',
          encodingFormat: 'text/csv',
          contentUrl: `${cleanBase}/api/postal-codes?limit=all&format=csv`,
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'What is the postal code for Nairobi, Kenya (County 47)?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Nairobi GPO is 00100 in Nairobi County (County 47, also written 047). Nearby Nairobi offices include City Square (00200), Westlands (00800), Karen (00502), and Eastleigh (00610).',
          },
        },
        {
          '@type': 'Question',
          name: 'What is Kenya’s ZIP code for online forms?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Kenya uses 5-digit postal codes (00100–90408) instead of ZIP codes. Use your nearest post office code like 00100 (Nairobi GPO, County 47), 80118 (Nyali, Mombasa County 1), or 20100 (Nakuru County 32)—never +254.',
          },
        },
        {
          '@type': 'Question',
          name: 'What are Kenya’s county numbers from 1 to 47?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Kenya has 47 counties numbered 1 Mombasa through 47 Nairobi (also written 001 to 047, including 1 Mombasa, 22 Kiambu, 32 Nakuru, 34 Kajiado, 42 Kisumu, and 47 Nairobi). Searching any county number such as 1, 22, 32, or 47 on this tool lists all post offices and postal codes in that county.',
          },
        },
      ],
    },
  ]);

  const countyRows = counties
    .map(
      (c) =>
        `<tr>
          <td><strong>${c.number}</strong></td>
          <td><a href="${escapeHtml(`${cleanBase}/county/${c.slug}`)}">${escapeHtml(c.name)} County</a></td>
          <td>${escapeHtml(c.sampleOffices || c.aliases)}</td>
          <td>${escapeHtml(c.minCode && c.maxCode ? (c.minCode === c.maxCode ? c.minCode : `${c.minCode}–${c.maxCode}`) : '—')}</td>
          <td>${c.count}</td>
        </tr>`
    )
    .join('\n');

  const topLinks = topOffices
    .map(
      (o) =>
        `<li><a href="${escapeHtml(`${cleanBase}/postal-code/${o.slug}`)}">${escapeHtml(o.location)} Postal Code (${escapeHtml(o.code)})</a> — County ${o.countyNumber} · ${escapeHtml(o.countyName)} County</li>`
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
  <link rel="icon" type="image/png" href="${escapeHtml(logoUrl)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Kenya Postal Directory" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(logoUrl)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(logoUrl)}" />
  <script type="application/ld+json">${jsonLd}</script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4696915371021515" crossorigin="anonymous"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 960px; margin: 32px auto; padding: 0 20px; color: #0f172a; background: #f8fafc; line-height: 1.6; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px; margin-bottom: 24px; }
    a { color: #ea580c; text-decoration: none; }
    a:hover { text-decoration: underline; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th { background: #f8fafc; }
    form { display: flex; gap: 8px; margin: 16px 0; }
    input { flex: 1; padding: 10px 12px; font-size: 16px; border: 1px solid #cbd5e1; border-radius: 8px; }
    button { padding: 10px 16px; font-size: 14px; font-weight: 700; background: #f38020; color: #fff; border: 0; border-radius: 8px; }
  </style>
</head>
<body>
  <main class="card">
    <h1>Kenya Postal Codes — Quick Checkup Tool</h1>
    <p>Look up any of Kenya’s <strong>647 official postal codes (00100–90408)</strong> by town, post office, 5-digit code, or county number (<strong>1 Mombasa to 47 Nairobi</strong>). Format P.O. Box letters instantly or query the free REST API.</p>
    <form action="${escapeHtml(cleanBase)}/" method="get">
      <input type="text" name="q" placeholder="Search town, postal code (00100), or county # (1–47)" />
      <button type="submit">Check Postal Code</button>
    </form>
    <h2>Popular Postal Codes in Kenya</h2>
    <ul>
      ${topLinks}
    </ul>
  </main>

  <section class="card">
    <h2>All 47 Kenyan Counties (1 Mombasa to 47 Nairobi)</h2>
    <table>
      <thead>
        <tr>
          <th>County No.</th>
          <th>County</th>
          <th>Sample Post Offices</th>
          <th>Postal Range</th>
          <th>Offices</th>
        </tr>
      </thead>
      <tbody>
        ${countyRows}
      </tbody>
    </table>
  </section>

  <footer class="card">
    <p><a href="${escapeHtml(cleanBase)}/">Quick Checkup Tool</a> · <a href="${escapeHtml(`${cleanBase}/api/lookup?limit=all`)}">Free Public API</a> · <a href="${escapeHtml(`${cleanBase}/postal-codes.csv`)}">Download Directory</a> · <a href="${escapeHtml(`${cleanBase}/privacy`)}">Privacy Policy</a> · <a href="${escapeHtml(`${cleanBase}/terms`)}">Terms of Use</a></p>
  </footer>
</body>
</html>`;

  return { status: 200, html };
}

export function buildCountySeoHtmlPage(
  slugOrCode: string,
  baseUrl: string
): { status: number; html: string } {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const countyMeta = resolveCountyFilter(slugOrCode);
  const logoUrl = `${cleanBase}/assets/aistudio/be00bca6-2afe-493f-8f84-c956f0d49533_16fefaa7.png`;

  if (!countyMeta) {
    return buildHomeSeoHtmlPage(baseUrl);
  }

  const summary = getCountiesSummary().find((c) => c.slug === countyMeta.slug);
  const offices = POSTAL_ENTRIES.filter((entry) => entry.countySlug === countyMeta.slug);
  const rangeStr =
    summary?.minCode && summary?.maxCode
      ? summary.minCode === summary.maxCode
        ? summary.minCode
        : `${summary.minCode}–${summary.maxCode}`
      : '00100–90408';

  const canonicalUrl = `${cleanBase}/county/${countyMeta.slug}`;
  const title = `County ${countyMeta.number}: ${countyMeta.name} County Postal Codes (${rangeStr})`;
  const description = `Find all ${offices.length} official postal codes in ${countyMeta.name} County (County Number ${countyMeta.number}), Kenya. Headquarters: ${countyMeta.headquarters}. Instant checkup tool & public API.`;

  const jsonLd = JSON.stringify([
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Kenya Postal Codes', item: `${cleanBase}/` },
        {
          '@type': 'ListItem',
          position: 2,
          name: `County ${countyMeta.number} · ${countyMeta.name} County`,
          item: canonicalUrl,
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${countyMeta.name} County Postal Codes (County ${countyMeta.number})`,
      numberOfItems: offices.length,
      itemListElement: offices.map((office, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: `${office.location} (${office.code})`,
        url: `${cleanBase}/postal-code/${office.slug}`,
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: `What is the county number for ${countyMeta.name} County, Kenya?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `${countyMeta.name} County is Kenyan County ${countyMeta.number} (also written ${countyMeta.code}), with headquarters at ${countyMeta.headquarters}.`,
          },
        },
        {
          '@type': 'Question',
          name: `What are the postal codes for ${countyMeta.name} County?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `${countyMeta.name} County (County ${countyMeta.number}) covers ${offices.length} post offices spanning postal codes ${rangeStr}, including ${summary?.sampleOffices || countyMeta.aliases}.`,
          },
        },
      ],
    },
  ]);

  const officeRows = offices
    .map(
      (entry) =>
        `<tr>
          <td><a href="${escapeHtml(`${cleanBase}/postal-code/${entry.slug}`)}">${escapeHtml(entry.location)}</a></td>
          <td><strong>${escapeHtml(entry.code)}</strong></td>
          <td>County ${countyMeta.number} · ${escapeHtml(countyMeta.name)} County</td>
        </tr>`
    )
    .join('\n');

  const otherCounties = KENYA_COUNTIES.filter((c) => c.slug !== countyMeta.slug)
    .slice(0, 12)
    .map(
      (c) =>
        `<a href="${escapeHtml(`${cleanBase}/county/${c.slug}`)}">${c.number}. ${escapeHtml(c.name)}</a>`
    )
    .join(' · ');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
  <link rel="icon" type="image/png" href="${escapeHtml(logoUrl)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(logoUrl)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <script type="application/ld+json">${jsonLd}</script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4696915371021515" crossorigin="anonymous"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 36px auto; padding: 0 20px; color: #0f172a; background: #f8fafc; line-height: 1.6; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px; }
    a { color: #ea580c; text-decoration: none; }
    a:hover { text-decoration: underline; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; }
  </style>
</head>
<body>
  <main class="card">
    <p><a href="${escapeHtml(`${cleanBase}/`)}">Kenya Postal Code Checkup Tool</a> / County ${countyMeta.number}</p>
    <h1>County ${countyMeta.number}: ${escapeHtml(countyMeta.name)} County Postal Codes</h1>
    <p><strong>${escapeHtml(countyMeta.name)} County</strong> (Kenya County Number <strong>${countyMeta.number}</strong>, headquarters ${escapeHtml(countyMeta.headquarters)}) has <strong>${offices.length}</strong> official postal offices with postal codes ranging from <strong>${escapeHtml(rangeStr)}</strong>.</p>
    <p>API endpoint: <code>${escapeHtml(`${cleanBase}/api/lookup?county=${countyMeta.slug}`)}</code></p>
    <table>
      <thead>
        <tr>
          <th>Post Office / Town</th>
          <th>Postal Code</th>
          <th>County</th>
        </tr>
      </thead>
      <tbody>
        ${officeRows}
      </tbody>
    </table>
    <hr />
    <p>Browse other Kenyan counties: ${otherCounties}</p>
    <p><a href="${escapeHtml(`${cleanBase}/`)}">Back to Quick Checkup Tool</a> · <a href="${escapeHtml(`${cleanBase}/privacy`)}">Privacy Policy</a> · <a href="${escapeHtml(`${cleanBase}/terms`)}">Terms of Use</a></p>
  </main>
</body>
</html>`;

  return { status: 200, html };
}

export function buildSeoHtmlPage(slug: string, baseUrl: string): { status: number; html: string } {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const entry = findEntryBySlugOrCode(slug);

  if (!entry) {
    const fallbackTitle = 'Kenya Postal Codes – Quick Checkup Tool (All 647 Codes)';
    const fallbackDesc =
      'Search any Kenyan postal code by town, post office, county number (1–47), or 5-digit code from 00100 to 90408.';
    return {
      status: 404,
      html: renderHtmlShell({
        title: fallbackTitle,
        description: fallbackDesc,
        canonicalUrl: `${cleanBase}/`,
        baseUrl: cleanBase,
        entry: null,
        related: [],
      }),
    };
  }

  const title = `${entry.location} Postal Code (${entry.code}) – County ${entry.countyNumber} ${entry.countyName}`;
  const description = `The official Kenya postal code for ${entry.location} (County ${entry.countyNumber} · ${entry.countyName} County) is ${entry.code}. Instant lookup, nearby post offices, and free public API.`;

  return {
    status: 200,
    html: renderHtmlShell({
      title,
      description,
      canonicalUrl: `${cleanBase}/postal-code/${entry.slug}`,
      baseUrl: cleanBase,
      entry,
      related: getRelatedEntries(entry, 10),
    }),
  };
}

function renderHtmlShell(params: {
  title: string;
  description: string;
  canonicalUrl: string;
  baseUrl: string;
  entry: PostalEntry | null;
  related: PostalEntry[];
}): string {
  const { title, description, canonicalUrl, baseUrl, entry, related } = params;

  const jsonLd = entry
    ? JSON.stringify([
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Kenya Postal Codes', item: `${baseUrl}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: `County ${entry.countyNumber} · ${entry.countyName} County`,
              item: `${baseUrl}/county/${entry.countySlug}`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: `${entry.location} (${entry.code})`,
              item: canonicalUrl,
            },
          ],
        },
        {
          '@context': 'https://schema.org',
          '@type': 'PostalAddress',
          addressLocality: entry.location,
          addressRegion: `${entry.countyName} County`,
          postalCode: entry.code,
          addressCountry: 'KE',
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `What is the postal code for ${entry.location}, Kenya?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: `The postal code for ${entry.location} in ${entry.countyName} County (County ${entry.countyNumber}, code ${entry.countyCode}), Kenya is ${entry.code}.`,
              },
            },
            {
              '@type': 'Question',
              name: `Which county is postal code ${entry.code} in?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text: `Postal code ${entry.code} (${entry.location}) serves ${entry.countyName} County (County Number ${entry.countyNumber}).`,
              },
            },
          ],
        },
      ])
    : '{}';

  const relatedLinks = related
    .map(
      (item) =>
        `<li><a href="${escapeHtml(`${baseUrl}/postal-code/${item.slug}`)}">${escapeHtml(item.location)} – ${escapeHtml(item.code)}</a></li>`
    )
    .join('\n          ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
  <link rel="icon" type="image/png" href="/assets/aistudio/be00bca6-2afe-493f-8f84-c956f0d49533_16fefaa7.png" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(baseUrl)}/assets/aistudio/be00bca6-2afe-493f-8f84-c956f0d49533_16fefaa7.png" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <script type="application/ld+json">${jsonLd}</script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4696915371021515" crossorigin="anonymous"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 20px; color: #0f172a; background: #f8fafc; line-height: 1.6; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px; }
    .code { font-family: ui-monospace, monospace; font-size: 2.5rem; font-weight: 800; color: #ea580c; margin: 12px 0; }
    a { color: #ea580c; text-decoration: none; }
    a:hover { text-decoration: underline; }
    ul { padding-left: 20px; }
  </style>
</head>
<body>
  <main class="card">
    <p><a href="${escapeHtml(`${baseUrl}/`)}">Kenya Postal Code Directory</a> / ${entry ? `<a href="${escapeHtml(`${baseUrl}/county/${entry.countySlug}`)}">County ${entry.countyNumber} · ${escapeHtml(entry.countyName)} County</a>` : 'Lookup'}</p>
    ${
      entry
        ? `<h1>${escapeHtml(entry.location)} Postal Code</h1>
    <div class="code">${escapeHtml(entry.code)}</div>
    <p><strong>${escapeHtml(entry.location)}</strong> is a Kenyan post office in <strong>${escapeHtml(entry.countyName)} County (County ${entry.countyNumber})</strong>. Use postal code <strong>${escapeHtml(entry.code)}</strong> for mail, shipping, courier deliveries, and address forms in ${escapeHtml(entry.location)}, Kenya.</p>
    <p><strong>Address format:</strong> P.O. Box [Number] – ${escapeHtml(entry.code)}, ${escapeHtml(entry.location)}, Kenya</p>
    <p>API lookup: <code>${escapeHtml(`${baseUrl}/api/postal-codes/${entry.code}`)}</code></p>
    <h2>Other Post Offices in ${escapeHtml(entry.countyName)} County (County ${entry.countyNumber})</h2>
    <ul>
      ${relatedLinks}
    </ul>`
        : `<h1>Postal Code Not Found</h1><p>Search all 647 Kenyan postal codes on the <a href="${escapeHtml(`${baseUrl}/`)}">homepage</a>.</p>`
    }
    <hr />
    <p><a href="${escapeHtml(`${baseUrl}/`)}">Quick Checkup Tool</a> · <a href="${escapeHtml(`${baseUrl}/privacy`)}">Privacy Policy</a> · <a href="${escapeHtml(`${baseUrl}/terms`)}">Terms of Use</a></p>
  </main>
</body>
</html>`;
}

export function buildLegalHtmlPage(
  page: 'privacy' | 'terms',
  baseUrl: string
): { status: number; html: string } {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const isPrivacy = page === 'privacy';
  const title = isPrivacy
    ? 'Privacy Policy – Kenya Postal Directory'
    : 'Terms of Use – Kenya Postal Directory';
  const description = isPrivacy
    ? 'Privacy Policy explaining how Kenya Postal Directory handles lookup queries, API access, local preferences, and Google AdSense cookies.'
    : 'Terms of Use governing access to the Kenya Postal Directory lookup tool, free public REST API, and embeddable WordPress widget.';
  const canonicalUrl = `${cleanBase}/${page}`;

  const bodyHtml = isPrivacy
    ? `<h1>Privacy Policy</h1>
    <p>Kenya Postal Directory (${escapeHtml(cleanBase)}) provides instant lookup for Kenya's 647 official postal codes without requiring user accounts or sign-in.</p>
    <h2>Information &amp; Lookup Queries</h2>
    <p>Searches entered into the lookup bar execute directly in your browser. Optional theme preferences (light or dark mode) are stored locally in your browser via localStorage. Public REST API requests are processed ephemerally without user profiling.</p>
    <h2>Google AdSense &amp; Advertising Cookies</h2>
    <p>Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites. Google's use of advertising cookies enables it and its partners to serve ads to users based on their visit to this site and/or other sites on the Internet. Users may opt out of personalized advertising by visiting <a href="https://adssettings.google.com" rel="noreferrer">Google Ads Settings</a> or <a href="https://www.aboutads.info" rel="noreferrer">aboutads.info</a>.</p>
    <h2>Policy Updates</h2>
    <p>We may update this Privacy Policy periodically as the directory or applicable laws evolve.</p>`
    : `<h1>Terms of Use</h1>
    <p>By using Kenya Postal Directory (${escapeHtml(cleanBase)}), including the web lookup tool, public REST API, and WordPress/HTML embed widget, you agree to these Terms of Use.</p>
    <h2>Informational Accuracy &amp; Non-Affiliation</h2>
    <p>Postal codes and office names (00100–90408) are provided on an "as-is" basis for addressing, shipping, and software integration convenience. This is an independent public directory and is not officially affiliated with the Postal Corporation of Kenya (Posta Kenya).</p>
    <h2>Free API &amp; Embed Acceptable Use</h2>
    <p>You may freely use the lookup tool, REST API endpoints, and generated HTML/WordPress snippets on personal, educational, and commercial websites provided you do not attempt denial-of-service attacks or abusive automated scraping.</p>
    <h2>Limitation of Liability</h2>
    <p>We are not liable for mail delays, misrouted deliveries, or service interruptions resulting from reliance on directory entries.</p>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="index, follow" />
  <link rel="icon" type="image/png" href="/assets/aistudio/be00bca6-2afe-493f-8f84-c956f0d49533_16fefaa7.png" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4696915371021515" crossorigin="anonymous"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 20px; color: #0f172a; background: #f8fafc; line-height: 1.65; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px; }
    a { color: #ea580c; text-decoration: none; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <main class="card">
    <p><a href="${escapeHtml(`${cleanBase}/`)}">Kenya Postal Directory</a> / ${isPrivacy ? 'Privacy Policy' : 'Terms of Use'}</p>
    ${bodyHtml}
    <hr />
    <p><a href="${escapeHtml(`${cleanBase}/`)}">Back to Lookup Tool</a> · <a href="${escapeHtml(`${cleanBase}/privacy`)}">Privacy Policy</a> · <a href="${escapeHtml(`${cleanBase}/terms`)}">Terms of Use</a></p>
  </main>
</body>
</html>`;

  return { status: 200, html };
}
