import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
globalThis.sessionStorage = globalThis.localStorage;

const catalog = JSON.parse(readFileSync(new URL('../data/plugins.json', import.meta.url), 'utf8'));
const { setCatalog } = await import('../js/plugin-catalog.js');
setCatalog(catalog);
const local = await import('../js/plugin-local.js');
const http = await import('../js/plugin-http.js');
const mcp = await import('../js/mcp-client.js');
const allow = await import('../workers/agora-connectors/src/allow.js');
await import('../js/plugin-ui.js');

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    async text() { return JSON.stringify(data); },
    async json() { return data; },
  };
}

test('the catalog only offers connectors that need a credential', () => {
  assert.ok(catalog.length >= 80 && catalog.length <= 120, `expected 80-120 plugins, got ${catalog.length}`);
  assert.equal(catalog.some((plugin) => plugin.needs === 'none' || plugin.auth === 'none'), false);
  assert.equal(catalog.some((plugin) => /wikipedia|wikidata|weather|deepwiki|dictionary/i.test(`${plugin.id} ${plugin.name}`)), false);
  const ids = new Set();
  const tools = new Set();
  const categories = new Set();
  for (const plugin of catalog) {
    assert.equal(ids.has(plugin.id), false, plugin.id);
    ids.add(plugin.id);
    categories.add(plugin.category);
    assert.ok(plugin.name && plugin.summary && plugin.category && plugin.icon && plugin.credential, plugin.id);
    assert.ok(plugin.homepage.startsWith('https://'), plugin.id);
    assert.ok(plugin.setupUrl.startsWith('https://'), plugin.id);
    assert.ok(['key', 'signin'].includes(plugin.needs), plugin.id);
    assert.match(plugin.summary, /key|sign-in|token/i, plugin.id);
    for (const tool of plugin.tools || []) {
      assert.equal(tools.has(tool.name), false, tool.name);
      tools.add(tool.name);
    }
    if (plugin.transport === 'mcp') {
      assert.ok(plugin.mcp.startsWith('https://'), plugin.id);
      if (plugin.cors === false) assert.equal(allow.MCP_HOSTS.has(new URL(plugin.mcp).host), true, plugin.mcp);
      else assert.equal(allow.MCP_HOSTS.has(new URL(plugin.mcp).host), false, plugin.mcp);
    }
  }
  assert.equal(allow.FETCH_HOSTS.size, 0);
  for (const host of allow.MCP_HOSTS) {
    assert.ok(catalog.some((plugin) => plugin.cors === false && new URL(plugin.mcp).host === host), host);
  }
  assert.equal(JSON.stringify(catalog).includes('github_pat_'), false);
  assert.ok(catalog.some((plugin) => plugin.id === 'mcp-github' && plugin.needs === 'signin'));
  assert.ok(catalog.some((plugin) => plugin.id === 'mcp-slack' && plugin.cors === false));
  assert.ok(catalog.some((plugin) => plugin.id === 'finnhub' && plugin.needs === 'key'));
  assert.ok(categories.size > 1);
});

test('local calculator, units, and clock do not use the network', async () => {
  assert.equal(await local.LOCAL_TOOLS.calculate({ expression: '(2+3)*4' }), '20');
  assert.equal(await local.LOCAL_TOOLS.calculate({ expression: '2^3' }), '8');
  assert.match(await local.LOCAL_TOOLS.convert_units({ amount: 2, from: 'km', to: 'm' }), /2000/);
  assert.match(await local.LOCAL_TOOLS.time_now(), /\d/);
  await assert.rejects(() => local.LOCAL_TOOLS.calculate({ expression: 'alert(1)' }), /numbers/);
});

test('a keyed quote refuses to run until a key is pasted, then sends it only to that host', async () => {
  const plugin = catalog.find((item) => item.id === 'finnhub');
  await assert.rejects(
    () => http.runHttpTool(plugin, plugin.tools[0], { symbol: 'AAPL' }, { key: '' }),
    /key/,
  );
  const seen = [];
  const text = await http.runHttpTool(plugin, plugin.tools[0], { symbol: 'AAPL' }, {
    key: 'test-finnhub-key',
    fetchImpl: async (url) => {
      seen.push(String(url));
      return jsonResponse({ c: 190.5 });
    },
  });
  assert.equal(seen.length, 1);
  assert.match(seen[0], /^https:\/\/finnhub\.io\//);
  assert.match(seen[0], /token=test-finnhub-key/);
  assert.match(text, /190\.5/);
  assert.doesNotMatch(text, /test-finnhub-key/);
});

test('search and category filters stay on credentialed connectors', async () => {
  const { filterCatalog, categoriesOf } = await import('../js/plugin-catalog.js');
  assert.equal(filterCatalog(catalog, { query: 'wikipedia' }).length, 0);
  assert.equal(filterCatalog(catalog, { query: 'weather' }).length, 0);
  assert.ok(filterCatalog(catalog, { query: 'github' }).some((plugin) => plugin.id === 'mcp-github'));
  assert.ok(filterCatalog(catalog, { category: 'Google' }).every((plugin) => plugin.category === 'Google'));
  assert.ok(filterCatalog(catalog, { needs: 'signin' }).every((plugin) => plugin.needs === 'signin'));
  assert.ok(filterCatalog(catalog, { needs: 'key' }).every((plugin) => plugin.needs === 'key'));
  const proxied = filterCatalog(catalog, { needs: 'proxy' });
  assert.ok(proxied.length > 0);
  assert.ok(proxied.every((plugin) => plugin.cors === false));
  const cats = categoriesOf(catalog);
  assert.ok(cats.every(([, count]) => count > 0));
  assert.equal(cats.some(([name]) => name === 'Weather' || name === 'Reference' || name === 'News'), false);
});

test('a connector card asks for the credential and links to where to get it', async () => {
  const { pluginResultsHTML, setPluginQuery, resetPluginView } = await import('../js/plugin-ui.js');
  resetPluginView();
  setPluginQuery('github');
  const github = await pluginResultsHTML();
  assert.match(github, /data-plugin-card="mcp-github"/);
  assert.match(github, /type="password"/);
  assert.match(github, /https:\/\/github.com\/settings\/tokens/);
  assert.match(github, /Sign in/);
  assert.match(github, /Saved on this computer/);
  assert.doesNotMatch(github, /wikipedia/i);
  setPluginQuery('youtube');
  const youtube = await pluginResultsHTML();
  assert.match(youtube, /Save key/);
  assert.match(youtube, /type="password"/);
  assert.match(youtube, /console\.cloud\.google\.com/);
  resetPluginView();
});

test('MCP responses can be JSON or an event stream', () => {
  const sse = mcp.parseMcpPayload('event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"ask_question"}]}}\n\n', 'text/event-stream');
  assert.equal(sse.result.tools[0].name, 'ask_question');
  const plain = mcp.parseMcpPayload('{"jsonrpc":"2.0","id":1,"result":{"protocolVersion":"2025-06-18"}}', 'application/json');
  assert.equal(plain.result.protocolVersion, '2025-06-18');
});

test('OAuth sign-in uses PKCE and does not put the verifier in the URL', async () => {
  const storage = new Map();
  const bag = {
    getItem: (k) => storage.get(k) || null,
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  };
  let opened = '';
  await mcp.beginMcpOauth({ id: 'mcp-linear', mcp: 'https://mcp.linear.app/mcp' }, {
    storage: bag,
    assign: (url) => { opened = url; },
    fetchImpl: async (url) => {
      const href = String(url);
      if (href.includes('oauth-protected-resource')) {
        return jsonResponse({ authorization_servers: ['https://linear.app'] });
      }
      if (href.includes('oauth-authorization-server')) {
        return jsonResponse({
          authorization_endpoint: 'https://linear.app/oauth/authorize',
          token_endpoint: 'https://linear.app/oauth/token',
          registration_endpoint: 'https://linear.app/oauth/register',
        });
      }
      return jsonResponse({ client_id: 'agora-public' });
    },
  });
  assert.match(opened, /code_challenge=/);
  assert.match(opened, /code_challenge_method=S256/);
  assert.equal(opened.includes('code_verifier'), false);
  assert.match(JSON.parse(bag.getItem('agora:mcp-oauth')).verifier, /./);
});

test('the worker refuses hosts that are not on the list and answers MCP initialize', async () => {
  const worker = await import('../workers/agora-connectors/src/index.js');
  const health = await worker.default.fetch(new Request('https://agora.example/health'));
  assert.equal((await health.json()).ok, true);
  const blocked = await worker.default.fetch(new Request('https://agora.example/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: 'http://127.0.0.1/secret' }),
  }));
  assert.equal(blocked.status, 403);
  const init = await worker.default.fetch(new Request('https://agora.example/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  }));
  const body = await init.json();
  assert.equal(body.result.serverInfo.name, 'agora-connectors');
  assert.equal(body.result.protocolVersion, '2025-06-18');
});

