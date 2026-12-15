# Пчёлка 3D — PWA-версия для PWABuilder (Android APK) 🐝📱

Полностью готовая PWA-сборка игры для загрузки на `isp-24.ru` и генерации Android `.apk` через [PWABuilder](https://www.pwabuilder.com/).

## Что добавлено для PWA

- `manifest.json` — манифест приложения (имя, тема, `standalone`-режим, иконки `any` и `maskable`).
- `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-maskable-512.png` — готовые PNG-иконки пчёлки.
- `sw.js` — Service Worker с кэшированием файлов игры для быстрого запуска и офлайн-поддержки (трафик Firebase не кэшируется, сетевая игра работает в реальном времени).
- В `index.html` подключены мета-теги, манифест, иконки и авто-регистрация `sw.js`.

## Как собрать APK через PWABuilder

1. Распакуйте архив и загрузите содержимое папки `bee-3d-pwa/` на ваш сайт (`https://isp-24.ru/` или в подпапку).
2. Откройте [pwabuilder.com](https://www.pwabuilder.com/), введите адрес вашей игры по **HTTPS** и нажмите **Start**.
3. Дождитесь проверки (Manifest и Service Worker будут зелёными) и нажмите **Package for Stores** → **Android** → **Generate Package**.
4. Скачайте архив от PWABuilder — внутри будет готовый `.apk` файл для установки на телефон.
