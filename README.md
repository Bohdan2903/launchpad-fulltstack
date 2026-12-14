# Launchpad

Доска релизов: Next.js App Router и React в браузере, отдельный Node.js API и SQLite.

## Запуск

- `npm install` — установить зависимости.
- Скопируй `.env.example` в `.env` для локальных настроек. Файл `.env` игнорируется Git.
- `npm run dev` — собрать CSS и запустить обе части. Открой http://127.0.0.1:3000.
- `npm run build`, затем `npm start` — проверить production-сборку локально.
- `npm run watch:css` — отдельно следить за Tailwind-классами при правках интерфейса.

## Код

- `app/page.jsx`, `app/board.jsx` — страница и React-компоненты доски.
- `app/api-client.js` — запросы из браузера на тот же адрес, с которого открыта страница.
- `next.config.mjs` — Next.js направляет `/api/*` на Node.js за кадром, включая cookies.
- `backend/server.js` — HTTP и маршрутизация.
- `backend/auth.js`, `projects.js`, `reports.js` — сессии, проекты и отчёты.
- `backend/database.js` и `backend/migrations.js` — SQLite и миграции. При обычном запуске используется `data/launch.db`. Схема обновляется при запуске без переноса файла.
- В production cookie автоматически получает флаг `Secure`; для локального HTTPS можно задать `LAUNCHPAD_SECURE_COOKIE=1`. Не отключай защиту cookie на публичном HTTPS-сайте.
- Публичный запуск требует постоянного хранилища для SQLite: укажи `DB_PATH` на файл в persistent volume либо замени SQLite на управляемую БД. Временная файловая система хостинга может потерять данные после перезапуска.
- Перед публичным запуском настрой ограничения частоты входа и создания демо.
- `scripts/run-next.js` — запускает API на loopback (3142) и Next.js (3000).
- `npm run demo:mongo` — отдельный пример; доска на MongoDB не переключается.

Порты можно задать через `LAUNCHPAD_WEB_PORT` и `LAUNCHPAD_API_PORT`; внешний порт платформы (`PORT`) имеет приоритет для веб-сервера. Если меняешь порт API для production, укажи то же значение при сборке и запуске. Для разработки достаточно перезапуска.

## Проверки

`npm run format:check`, `npm run lint`, `npm test`.
