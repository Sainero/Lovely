import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createCipheriv, randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { parseEnv } from 'node:util';
import { instrument } from './instrument.js';

const source = process.argv[2] || '50-prichin-KROLL-Finale (5).html';
const html = instrument(readFileSync(source, 'utf8'));
const payload = gzipSync(html, {level:9});
if (payload.length > 4_400_000) throw Error('Размер сжатой страницы превышает лимит проекта');
const env = process.env.LOVELY_ENV_FILE || '.env.local';
if (!existsSync(env)) {
  if (existsSync('private/gift.bin')) throw Error('Сначала восстанови .env.local с исходным ключом');
  const secret = n => randomBytes(n).toString('base64url');
  writeFileSync(env, [
    'GIFT_KEY='+secret(32), 'GIFT_PASSWORD='+secret(12), 'ADMIN_PASSWORD='+secret(24),
    'SUPABASE_URL=', 'SUPABASE_SECRET_KEY=', ''
  ].join('\n'), {flag:'wx',mode:0o600});
}
const key = Buffer.from(parseEnv(readFileSync(env,'utf8')).GIFT_KEY,'base64url');
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const bytes = Buffer.concat([iv, cipher.update(payload), cipher.final(), cipher.getAuthTag()]);
writeFileSync('private/gift.bin', bytes);
console.log('Готово. Размер закрытого архива',bytes.length,'байт. Сохрани .env.local отдельно от Git.');
