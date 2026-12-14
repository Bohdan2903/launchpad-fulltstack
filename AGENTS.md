# Launchpad: стиль кода

Эти правила действуют во всём проекте: в серверном и клиентском коде, тестах, HTML и исходных стилях.

## Форматирование

- Источник правил форматирования — `.prettierrc.json`: 2 пробела, без табов, ширина строки с ориентиром на 120 символов, одинарные кавычки в JavaScript, без точек с запятой в конце выражений, висячие запятые в режиме `es5`.
- `.editorconfig` задаёт UTF-8, окончания строк LF и финальный перевод строки. Не переопределяйте эти настройки для отдельных файлов.
- Форматируйте исходники, а не базу, зависимости, lock-файл или сгенерированный `public/style.css`. Список исключений находится в `.prettierignore`.

## Пустые строки и смысловые блоки

- Оставляйте **одну пустую строку** между импортами и кодом, между функциями и между блоками с разной ответственностью. Не вставляйте её между каждой строкой и не оставляйте несколько подряд.
- Держите связанные объявления рядом. Отделяйте подготовку данных от выполнения, если они образуют разные шаги: например, подготовка параметров, затем запись в базу, затем ответ.
- В серверном коде отделяйте инициализацию, вспомогательные функции, группы обработчиков и запуск сервера. Пример: `const files`, пустая строка, `const stages`, пустая строка, `export const server`.
- В тестах визуально разделяйте подготовку, действие и проверки. Связанные утверждения оставляйте вместе; новый сценарий начинайте после пустой строки.
- Если внутри функции несколько самостоятельных задач и пустых строк уже недостаточно, вынесите самостоятельный блок в небольшую функцию с понятным именем. Не смешивайте такой рефакторинг с правками, которые должны менять только форматирование.

## Типы

- Весь код на TypeScript. Бэкенд выполняется напрямую: Node.js 24 снимает типы на лету, поэтому в `backend/`, `shared/`, `scripts/`, `tests/` и в `test.ts` относительные импорты пишутся **с расширением `.ts`**, а синтаксис должен быть стираемым (`erasableSyntaxOnly`): без `enum`, без `namespace`, без параметров-свойств в конструкторе.
- В `app/` модули собирает Next.js, там импорты без расширения.
- Общий контракт между сервером и браузером живёт в `shared/`. Новое поле ответа добавляется там, а не дублируется в двух местах.
- Строки из базы читаются через `one<T>()` и `all<T>()` с явным типом строки. Тело запроса приходит как `Record<string, unknown>`: сузь значение проверкой, прежде чем использовать.
- Для типов — `import type`, включён `verbatimModuleSyntax`.

## Проверки

- `npm run format` — применить Prettier. Он сохраняет одиночные пустые строки, но не определяет смысловые границы сам.
- `npm run format:check` — проверить форматирование без записи.
- `npm run lint`, `npm run typecheck` и `npm test` — проверить код, типы и поведение после изменений.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
