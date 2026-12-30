import { readFileSync } from 'node:fs';
import { createDecipheriv } from 'node:crypto';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

export function unpack() {
  const blob = readFileSync(join(process.cwd(),'private','gift.bin'));
  const key = Buffer.from(process.env.GIFT_KEY,'base64url');
  const cipher = createDecipheriv('aes-256-gcm', key, blob.subarray(0,12));
  cipher.setAuthTag(blob.subarray(-16));
  return Buffer.concat([cipher.update(blob.subarray(12,-16)),cipher.final()]);
}

// Only an authenticated author gets the question and option labels.
let catalog;
export function labels(){
  if(catalog)return catalog;
  const html=gunzipSync(unpack()).toString();
  const questions=html.split('const koQ=[')[1].split('const koGift=')[0]
    .split("{q:'").slice(1).map(block=>({
      prompt:block.split("'")[0],
      options:[...block.matchAll(/\['([^']+)'\s*,/g)].map(m=>m[1])
    }));
  const list=name=>html.split('const '+name+'=[')[1].split(']')[0].split(',').map(s=>s.trim().slice(1,-1));
  if(questions.length!==5 || questions.some(q=>q.options.length!==3))throw Error('Question labels changed');
  return catalog={questions,choices:list('koChoice'),tickets:list('koGift')};
}
