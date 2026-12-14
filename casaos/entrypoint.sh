#!/bin/sh
# Bind-mounted folders are created by Docker as root. Fix ownership, then drop to the unprivileged user.
if [ "$(id -u)" = "0" ]; then
  chown -R node:node /data /config
  exec su-exec node "$0" "$@"
fi
# Use HEARTH_SECRET if you set one. Otherwise make one on first start and keep it in /config,
# which is a different folder from the encrypted data in /data.
if [ -z "$HEARTH_SECRET" ] || [ "$HEARTH_SECRET" = "auto" ]; then
  if [ ! -s /config/secret ]; then
    node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64'))" > /config/secret
    chmod 600 /config/secret
    echo "Hearth: created a new encryption key in /config/secret. Back it up. Without it the data cannot be read."
  fi
  HEARTH_SECRET=$(cat /config/secret); export HEARTH_SECRET
fi
exec node /app/server/server.js
