#!/usr/bin/env node
/**
 * set-qwen-prompt-batch.mjs — установить промпт и модель сразу нескольким аккаунтам
 * через API (headless, без браузера и Chromium).
 *
 * Использование:
 *   node dev/set-qwen-prompt-batch.mjs Vega_the_grammarkeeper
 *
 * Скрипт ищет файлы в ~/git/chas-ege-suppl/ai/:
 *   - <имя>.prompt.txt      — мастер-промпт (один на всех аккаунтов)
 *   - <имя>.credentials.txt — список аккаунтов, по одному на строку
 *
 * Формат credentials.txt (одна строка = один аккаунт):
 *   - пробелов нет:           логин = пароль (одно слово)
 *   - ровно один пробел:      <логин> <пароль>
 *   - несколько пробелов подряд (один блок-разделитель): <логин> <пароль>
 *   - два и больше пробелов не подряд: ошибка парсинга
 *
 * Пустые строки и строки, начинающиеся с #, игнорируются.
 *
 * По умолчанию всем аккаунтам ставится модель qwen4-max (можно переопределить
 * флагом --default-model ID; ID сверяется с каталогом /api/v2/models/).
 *
 * Коды возврата:
 *   0 — все аккаунты обработаны успешно
 *   1 — хотя бы один аккаунт провалился (частичный успех)
 *   2 — неверные аргументы / неизвестная модель
 *   3 — плохой файл промпта
 *   4 — не удалось прочитать credentials
 *
 * Используется общий кэш токенов dev/.qwen-tokens.cache, так что повторные
 * запуски обходятся без логинов.
 *
 * Требуется Node.js 18.3+ (глобальный fetch и util.parseArgs).
 */

import { parseArgs } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
    QwenApiError, readPromptFile, openSession, applyAccountConfig,
    checkAccountConfig, listModels, fingerprint, INSTRUCTION_MAX_CHARS,
} from './lib/qwen-api.mjs';

const EXIT = { OK: 0, PARTIAL: 1, BAD_ARGS: 2, BAD_PROMPT: 3, BAD_CREDENTIALS: 4 };

const SUPPL_DIR = path.join(os.homedir(), 'git', 'chas-ege-suppl', 'ai');
const DEFAULT_MODEL = 'qwen4-max';

const OPTIONS_SPEC = {
    name: { type: 'string' },
    'suppl-dir': { type: 'string', default: SUPPL_DIR },
    'default-model': { type: 'string', default: DEFAULT_MODEL },
    check: { type: 'boolean', default: false },
    'no-token-cache': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
};

function usage(stream = process.stdout) {
    stream.write([
        'Использование:',
        '  node dev/set-qwen-prompt-batch.mjs <имя> [--default-model ID]',
        '',
        'Пример:',
        '  node dev/set-qwen-prompt-batch.mjs Vega_the_grammarkeeper',
        '  node dev/set-qwen-prompt-batch.mjs Vega_the_grammarkeeper --default-model qwen4-max',
        '',
        'Скрипт ищет в <suppl-dir> (по умолчанию ~/git/chas-ege-suppl/ai/):',
        '  <имя>.prompt.txt      — мастер-промпт',
        '  <имя>.credentials.txt — список аккаунтов (login[ password])',
        '',
        'Что ставим:',
        '  --default-model ID     модель по умолчанию (по умолчанию qwen4-max).',
        '                         Сверяется с каталогом моделей Qwen.',
        '',
        'Флаги:',
        '  --check                только проверить, ничего не писать',
        '  --no-token-cache        не пользоваться кэшем токенов',
        '  --suppl-dir ПУТЬ       другая папка с файлами',
        '  --help',
        '',
    ].join('\n'));
}

function parseCredentialsFile(file) {
    let raw;
    try {
        raw = fs.readFileSync(file, 'utf8');
    } catch (e) {
        throw new Error(`не читается ${file}: ${e.code || e.name}`);
    }
    const accounts = [];
    const lines = raw.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const trimmed = lines[i].trim();
        if (!trimmed || trimmed.startsWith('#')) continue;

        const parts = trimmed.split(/\s+/);
        if (parts.length === 1) {
            accounts.push({ line: i + 1, login: parts[0], password: parts[0] });
        } else if (parts.length === 2) {
            accounts.push({ line: i + 1, login: parts[0], password: parts[1] });
        } else {
            throw new Error(`строка ${i + 1}: ${parts.length} слов (допустимы 1 или 2). Возможно, пробелы не подряд.`);
        }
    }
    return accounts;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function processAccount({ account, promptText, defaultModel, check, useCache, cacheFile, baseUrl, timeoutMs, availableModels }) {
    const tag = `${account.login} (строка ${account.line})`;
    try {
        const session = openSession({
            login: account.login,
            password: account.password,
            baseUrl,
            timeoutMs,
            useCache,
            cacheFile,
            onEvent: (m) => console.log(`  [${tag}] ${m}`),
        });

        const want = { instruction: promptText, model: defaultModel };
        const state = await checkAccountConfig(session, want);

        const needInstruction = state.instructionMatches === false;
        const needModel = state.modelMatches === false;

        if (!needInstruction && !needModel) {
            return { account, status: 'already-set', message: 'промпт и модель уже установлены' };
        }

        if (check) {
            const diffs = [];
            if (needInstruction) diffs.push('промпт');
            if (needModel) diffs.push('модель');
            return { account, status: 'differs', message: `отличается: ${diffs.join(', ')}` };
        }

        const res = await applyAccountConfig(session, want);
        const changed = [];
        if (res.instructionChanged) changed.push('промпт');
        if (res.modelChanged) changed.push('модель');

        if (changed.length > 0) {
            return { account, status: 'set', message: `установлено: ${changed.join(', ')}` };
        } else {
            return { account, status: 'already-set', message: 'уже было то же самое' };
        }
    } catch (e) {
        const errInfo = e instanceof QwenApiError ? `${e.code}: ${e.message}` : `${e.name}: ${e.message}`;
        return { account, status: 'error', message: errInfo, error: e };
    }
}

async function main() {
    if (typeof fetch !== 'function') {
        console.error('Нужен Node.js 18.3+ (нет глобального fetch).');
        process.exit(EXIT.BAD_ARGS);
    }

    let values, positionals;
    try {
        ({ values, positionals } = parseArgs({
            args: process.argv.slice(2),
            options: OPTIONS_SPEC,
            allowPositionals: true,
            strict: true,
        }));
    } catch (e) {
        console.error(`Аргументы: ${e.message}`);
        usage(process.stderr);
        process.exit(EXIT.BAD_ARGS);
    }
    if (values.help) { usage(); process.exit(EXIT.OK); }

    const name = values.name || positionals[0];
    if (!name) {
        console.error('Не задано имя (например, Vega_the_grammarkeeper).');
        usage(process.stderr);
        process.exit(EXIT.BAD_ARGS);
    }

    if (name.includes('/') || name.includes('\\') || name.includes('..')) {
        console.error('Имя не должно содержать разделители путей или ..');
        process.exit(EXIT.BAD_ARGS);
    }

    const supplDir = values['suppl-dir'];
    const defaultModel = values['default-model'];
    const promptFile = path.join(supplDir, `${name}.prompt.txt`);
    const credsFile = path.join(supplDir, `${name}.credentials.txt`);

    console.log(`Имя: ${name}`);
    console.log(`Каталог с файлами: ${supplDir}`);
    console.log(`Модель по умолчанию: ${defaultModel}`);

    let prompt;
    try {
        prompt = readPromptFile(promptFile);
    } catch (e) {
        console.error(`Промпт: ${e.message}`);
        process.exit(EXIT.BAD_PROMPT);
    }
    console.log(`Файл промпта: ${prompt.file} (${prompt.size} байт)`);
    const fp = fingerprint(prompt.text);
    console.log(`Промпт: ${fp.chars} симв., sha256 ${fp.sha256}, ${prompt.text.split('\n').length} строк`);
    if (Array.from(prompt.text).length > INSTRUCTION_MAX_CHARS) {
        console.error(`Промпт длиннее лимита (${INSTRUCTION_MAX_CHARS} симв.).`);
        process.exit(EXIT.BAD_PROMPT);
    }

    let accounts;
    try {
        accounts = parseCredentialsFile(credsFile);
    } catch (e) {
        console.error(`Credentials: ${e.message}`);
        process.exit(EXIT.BAD_CREDENTIALS);
    }
    console.log(`Аккаунтов в файле: ${accounts.length}`);
    if (accounts.length === 0) {
        console.log('Нечего делать: файл credentials пуст.');
        process.exit(EXIT.OK);
    }

    const useCache = !values['no-token-cache'];
    const cacheFile = path.join(path.dirname(new URL(import.meta.url).pathname), '.qwen-tokens.cache');
    const baseUrl = 'https://chat.qwen.ai';
    const timeoutMs = 20000;

    if (values.check) console.log('Режим: --check (только проверка, без записи)');

    // Проверяем каталог моделей ОДИН РАЗ на первый же аккаунт (через его токен),
    // чтобы не молчать, если опечатка в --default-model.
    let availableModels = [];
    try {
        const probeSession = openSession({
            login: accounts[0].login,
            password: accounts[0].password,
            baseUrl, timeoutMs, useCache, cacheFile,
            onEvent: (m) => console.log(`  [каталог] ${m}`),
        });
        availableModels = await listModels(probeSession);
        if (availableModels.length > 0 && !availableModels.some(m => m.id === defaultModel)) {
            console.error(`Неизвестная модель: ${defaultModel}.`);
            console.error(`Доступны: ${availableModels.map(m => m.id).join(', ')}`);
            process.exit(EXIT.BAD_ARGS);
        }
        if (availableModels.length > 0) {
            console.log(`Каталог моделей получен (${availableModels.length} шт.), ${defaultModel} есть.`);
        } else {
            console.log('Каталог моделей пуст (недоступен) — проверку модели оставляем на сверку после записи.');
        }
    } catch (e) {
        console.log(`Не удалось проверить каталог моделей (${e.code || e.name}): ${e.message}`);
        console.log('  Проверю модель только сверкой после записи у каждого аккаунта.');
    }

    console.log('');

    const results = [];
    let succeeded = 0;
    let failed = 0;
    let alreadySet = 0;
    let differs = 0;

    for (let i = 0; i < accounts.length; i++) {
        const account = accounts[i];
        console.log(`[${i + 1}/${accounts.length}] ${account.login} (строка ${account.line})`);

        const result = await processAccount({
            account,
            promptText: prompt.text,
            defaultModel,
            check: values.check,
            useCache,
            cacheFile,
            baseUrl,
            timeoutMs,
            availableModels,
        });
        results.push(result);

        if (result.status === 'error') {
            failed++;
            console.log(`  ✗ ОШИБКА: ${result.message}`);
        } else if (result.status === 'set') {
            succeeded++;
            console.log(`  ✓ ${result.message}`);
        } else if (result.status === 'already-set') {
            alreadySet++;
            console.log(`  ✓ ${result.message}`);
        } else if (result.status === 'differs') {
            differs++;
            console.log(`  ⚠ ${result.message}`);
        }

        if (i < accounts.length - 1) await sleep(1000);
    }

    console.log('');
    console.log('═══════════════════════════════════════');
    console.log('Сводка:');
    console.log(`  Всего аккаунтов: ${accounts.length}`);
    console.log(`  Модель: ${defaultModel}`);
    if (values.check) {
        console.log(`  Совпадает полностью: ${alreadySet}`);
        console.log(`  Отличается: ${differs}`);
    } else {
        console.log(`  Установлено/обновлено: ${succeeded}`);
        console.log(`  Уже было так же: ${alreadySet}`);
    }
    console.log(`  Ошибок: ${failed}`);

    if (failed > 0) {
        console.log('');
        console.log('Провалившиеся аккаунты:');
        for (const r of results) {
            if (r.status === 'error') {
                console.log(`  - ${r.account.login} (строка ${r.account.line}): ${r.message}`);
            }
        }
    }
    console.log('═══════════════════════════════════════');

    if (failed > 0 && succeeded === 0 && alreadySet === 0) {
        process.exit(EXIT.BAD_CREDENTIALS);
    }
    if (failed > 0) {
        process.exit(EXIT.PARTIAL);
    }
    if (values.check && differs > 0) {
        process.exit(EXIT.PARTIAL);
    }
    process.exit(EXIT.OK);
}

main();
