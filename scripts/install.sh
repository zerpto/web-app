#!/usr/bin/env bash

git pull origin main
pnpm build
pm2 restart id.my.zerpto.app