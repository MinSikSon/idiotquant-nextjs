import assert from 'node:assert/strict';
// 프로덕션 빌드 후 실행: node scripts/check-seo.mjs http://127.0.0.1:3100
const base = process.argv[2] || 'http://127.0.0.1:3100';
const helpLinks = {
  '': '/help',
  '/quant': '/help#quant',
  '/screener': '/help#screener',
  '/analyze': '/help#analyze',
  '/calculator': '/help#calculator',
};
const paths = [...Object.keys(helpLinks), '/help'];
const decode = value => value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
for (const agent of ['Googlebot', 'OAI-SearchBot']) {
  for (const path of paths) {
    const response = await fetch(base + path, { headers: { 'User-Agent': agent }, redirect: 'manual' });
    assert.equal(response.status, 200, `${agent} ${path}: accessible`);
    const html = await response.text();
    assert.ok(html.includes(`rel="canonical" href="https://idiotquant.com${path}"`), `${path}: canonical`);
    assert.ok(!/name="robots" content="[^"]*noindex/.test(html), `${path}: indexable`);
    const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
    assert.ok(title?.includes('IdiotQuant'), `${path}: title`);
    assert.ok(html.includes('property="og:image"'), `${path}: share image`);
    const scripts = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(match => JSON.parse(match[1]));
    const faq = scripts.find(schema => schema['@type'] === 'FAQPage');
    if (path === '/help') {
      const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
      const questionCount = [...body.matchAll(/<summary\b/g)].length;
      const text = decode(body.replace(/<[^>]*>/g, ''));
      assert.equal(faq?.['@id'], 'https://idiotquant.com/help#faq', 'help: FAQ schema');
      assert.ok(faq.mainEntity.length >= 3 && faq.mainEntity.length <= questionCount, 'help: FAQ entries');
      for (const item of faq.mainEntity) {
        assert.ok(text.includes(item.name), `help: visible question ${item.name}`);
        assert.ok(text.includes(item.acceptedAnswer.text), `help: visible answer ${item.name}`);
      }
      for (const href of [...Object.values(helpLinks).slice(1), '/help#screener-legacy']) {
        assert.ok(body.includes(`id="${href.split('#')[1]}"`), `help: target for ${href}`);
      }
      assert.ok(!body.includes('id="compare"'), 'help: compare requires admin access');
    } else {
      assert.ok(!faq, `${path}: FAQ schema moved to help`);
      assert.ok(html.includes(`href="${helpLinks[path]}"`), `${path}: help link`);
    }
    console.log(`${agent} ${path || '/'}: 200, canonical, metadata, ${faq ? `${faq.mainEntity.length} visible FAQ answers` : 'help link'}`);
  }
}
const legacySearch = await fetch(base + '/search?ticker=AAPL', { redirect: 'manual' });
assert.equal(legacySearch.status, 200);
assert.ok(/name="robots" content="[^"]*noindex/.test(await legacySearch.text()));
const sitemap = await (await fetch(base + '/sitemap.xml')).text();
assert.ok(sitemap.includes('https://idiotquant.com/help'));
assert.ok(!sitemap.includes('https://idiotquant.com/compare'));
assert.ok(!sitemap.includes('/search'));
assert.ok(!sitemap.includes('<lastmod>'));
const robots = await (await fetch(base + '/robots.txt')).text();
assert.ok(robots.includes('User-agent: *\nAllow: /'));
const admin = await fetch(base + '/admin', { redirect: 'manual' });
assert.ok(admin.status >= 300 && admin.status < 400);
const compare = await fetch(base + '/compare', { redirect: 'manual' });
assert.ok(compare.status >= 300 && compare.status < 400);
const profile = await (await fetch(base + '/profile')).text();
assert.ok(/name="robots" content="[^"]*noindex/.test(profile));
console.log('PASS: sitemap/robots correct; legacy search and profile are excluded from indexing; admin routes redirect');
