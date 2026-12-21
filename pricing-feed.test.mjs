import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lookup,readCatalog} from './docs/pricing-feed/feed.mjs';

test('the selected ID reaches both the jq argument and the public model link', () => {
  const id = 'claude-sonnet-4-6';
  const view = lookup(id);
  const url = new URL(view.href);
  assert.equal(url.origin, 'https://kunavo.com');
  assert.equal(url.pathname, '/models/'+id);
  assert.equal(url.searchParams.get('utm_content'), id);
  assert.equal(url.searchParams.get('utm_campaign'), 'feed_lookup_2310');
  assert.equal(view.command, "curl -fsS https://kunavo.com/pricing.json | jq -e --arg id 'claude-sonnet-4-6' '.models[] | select(.id == $id)'");
});

test('unrecognized ID formats stay inspectable without generating commands', () => {
  for (const id of ['model id', "item'", 'name/path', 'a\nb', '.', '..', '-o', 'a'.repeat(129)]) {
    const row = {id,pricing:{unit:'per_call',per_unit:1}};
    assert.deepEqual(readCatalog({currency:'USD',object:'pricing',models:[row]}), [row]);
    assert.equal(lookup(id), null);
  }
  for (const id of [undefined, 5, null, '']) assert.equal(lookup(id), null);
});
