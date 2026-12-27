#!/bin/sh
set -eu

# Prisma's seed command spawns `tsx` from PATH.
export PATH="/app/apps/api/node_modules/.bin:/app/node_modules/.bin:${PATH}"

cd /app/apps/api

echo "Applying Prisma migrations..."
./node_modules/.bin/prisma migrate deploy

echo "Seeding database..."
./node_modules/.bin/prisma db seed

cd /app
exec node apps/api/dist/main.js
