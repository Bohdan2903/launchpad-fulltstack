# Launchpad

Доска релизов: Next.js App Router и React в браузере, отдельный Node.js API и SQLite. Весь код на TypeScript; бэкенд выполняется без сборки — Node.js 24 снимает типы на лету.

## Запуск

- `npm install` — установить зависимости.
- Скопируй `.env.example` в `.env` для локальных настроек. Файл `.env` игнорируется Git.
- `npm run dev` — собрать CSS и запустить обе части. Открой http://127.0.0.1:3000.
- `npm run build`, затем `npm start` — проверить production-сборку локально.
- `npm run watch:css` — отдельно следить за Tailwind-классами при правках интерфейса.

## Код

- `shared/board.ts`, `shared/api.ts` — общий контракт: стадии доски и типы ответов API. Один источник правды для сервера и браузера, поэтому расхождение между ними ловится при проверке типов.
- `app/page.tsx`, `app/board.tsx` — страница и React-компоненты доски.
- `app/api-client.ts` — запросы из браузера на тот же адрес, с которого открыта страница. `request<T>()` возвращает типы из `shared/api.ts`.
- `next.config.ts` — Next.js направляет `/api/*` на Node.js за кадром, включая cookies.
- `backend/server.ts` — HTTP и маршрутизация, `backend/context.ts` — форма контекста запроса.
- `backend/auth.ts`, `projects.ts`, `reports.ts` — сессии, проекты и отчёты.
- `backend/database.ts` и `backend/migrations.ts` — SQLite и миграции. При обычном запуске используется `data/launch.db`. Схема обновляется при запуске без переноса файла. `transaction()` вкладывается через `SAVEPOINT`, поэтому вспомогательную операцию можно вызвать и отдельно, и внутри большей.
- `backend/rate-limit.ts` — ограничение частоты для `/api/login`, `/api/register` и `/api/demo`: 20 попыток за 5 минут на клиента (`LAUNCHPAD_AUTH_LIMIT`). Счётчик живёт в памяти процесса, поэтому при нескольких экземплярах нужен общий счётчик.
- В production cookie автоматически получает флаг `Secure`; для локального HTTPS можно задать `LAUNCHPAD_SECURE_COOKIE=1`. Не отключай защиту cookie на публичном HTTPS-сайте.
- Публичный запуск требует постоянного хранилища для SQLite: укажи `DB_PATH` на файл в persistent volume либо замени SQLite на управляемую БД. Временная файловая система хостинга может потерять данные после перезапуска.
- `scripts/run-next.ts` — запускает API на loopback (3142) и Next.js (3000).
- `npm run demo:mongo` — отдельный пример; доска на MongoDB не переключается.

Порты можно задать через `LAUNCHPAD_WEB_PORT` и `LAUNCHPAD_API_PORT`; внешний порт платформы (`PORT`) имеет приоритет для веб-сервера. Если меняешь порт API для production, укажи то же значение при сборке и запуске. Для разработки достаточно перезапуска.

## Проверки

`npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`. Те же шаги плюс `npm run build` выполняет GitHub Actions — `.github/workflows/ci.yml`.
