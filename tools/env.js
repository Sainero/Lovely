import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';

const file = process.env.LOVELY_ENV_FILE || '.env.local';
if (existsSync(file)) loadEnvFile(file);
if (!process.env.GIFT_KEY) throw Error('Укажи путь к файлу с ключами в LOVELY_ENV_FILE. См. README.md.');
