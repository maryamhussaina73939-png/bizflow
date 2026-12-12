#!/bin/sh
set -e
# Use committed migrations when present, otherwise sync the schema directly.
if [ -d prisma/migrations ] && [ -n "$(ls -A prisma/migrations 2>/dev/null)" ]; then npx prisma migrate deploy; else npx prisma db push --skip-generate; fi
exec node dist/index.js
