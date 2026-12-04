import assert from 'node:assert/strict';
import test from 'node:test';
import {settle, page, card, click} from './website-fixture.mjs';
test('checkout POST carries the remembered campaign tags',async()=>{
 const ctx=await page('index.html',{});try{
  const tags={utm_source:'finantres',utm_medium:'paid-review',utm_campaign:'finantres-review'};
  ctx.dom.window.whAttribution=tags;
  click(ctx,card(ctx,'yearly').querySelector('[data-crypto-buy]'));await settle();
  const call=ctx.calls.filter(x=>x.url.endsWith('/api/billing/checkout')).at(-1);
  assert.deepEqual(JSON.parse(call.init.body).attribution,tags);
 }finally{ctx.dom.window.close();}
});
test('checkout POST omits attribution when none is remembered',async()=>{
 const ctx=await page('index.html',{});try{
  delete ctx.dom.window.whAttribution;
  click(ctx,card(ctx,'yearly').querySelector('[data-crypto-buy]'));await settle();
  const call=ctx.calls.filter(x=>x.url.endsWith('/api/billing/checkout')).at(-1);
  assert.equal('attribution' in JSON.parse(call.init.body),false);
 }finally{ctx.dom.window.close();}
});
