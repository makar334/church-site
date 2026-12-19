#!/usr/bin/env bash
# Публикация сайта на GitHub Pages.
# Запуск:  bash ~/church-site/publish.sh
#
# Потребуется токен GitHub (см. инструкцию в README).
# Вводится в терминале, в чат его передавать не нужно.

set -e
cd "$(dirname "$0")"

REPO="https://github.com/makar334/church-site.git"
USER="makar334"

echo "=== Публикация сайта храма ==="
echo

echo "1/3 Проверяю изменения…"
git add -A
if git diff --cached --quiet; then
  echo "   Изменений нет — публиковать нечего."
else
  git commit -m "Обновление сайта: $(date '+%Y-%m-%d %H:%M')"
  echo "   Изменения сохранены."
fi

echo
read -rsp "Вставьте токен GitHub (не виден на экране) и нажмите Enter: " TOKEN
echo

if [ -z "$TOKEN" ]; then
  echo "Токен не введён — отмена."
  exit 1
fi

echo
echo "2/3 Отправляю на GitHub…"
git push "https://${USER}:${TOKEN}@github.com/makar334/church-site.git" main
unset TOKEN

echo
echo "3/3 Готово! Через 1–2 минуты изменения появятся на https://makar334.github.io/church-site/"
