#!/bin/bash
# Марта: ревью пачки примеров к пуллреквесту.
# Профили Chromium: marta-auto и marta-auto-*. Вся логика вызова — в dev/lib/ask_to_review.sh.
exec bash "$(dirname "$0")/lib/ask_to_review.sh" Marta marta-auto "$1"
