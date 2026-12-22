#!/bin/sh
# Rebuild Hearth from the source in this folder and replace the running container, keeping it a CasaOS-managed app.
# Run on the server:  sh /DATA/AppData/hearth-src/casaos-redeploy.sh
# (CasaOS keeps its own copy of the app file where this user cannot read it, so the container is recreated here with the same settings and labels.)
set -e
cd "$(dirname "$0")"
docker build -q -t hearth:latest .
# Optional: photos and attachments on another drive. Put the folder's path in this file (see docs/install.md).
CONTENT=$(cat /DATA/AppData/hearth/content-dir 2>/dev/null || true)
docker rm -f hearth >/dev/null 2>&1 || true
run() { docker run -d --name hearth --restart unless-stopped -p 8787:8787 "$@" \
  -e HEARTH_SECRET=auto -e TRUST_PROXY=1 -e HEARTH_OPEN_SIGNUP=0 \
  -v /DATA/AppData/hearth/data:/data -v /DATA/AppData/hearth/config:/config \
  --label icon=https://family.webb-server.website/icon-512.png \
  --label com.docker.compose.project=hearth --label com.docker.compose.service=hearth \
  --label com.docker.compose.project.config_files=/var/lib/casaos/apps/hearth/docker-compose.yml \
  --label com.docker.compose.project.working_dir=/var/lib/casaos/apps/hearth \
  --label com.docker.compose.container-number=1 --label com.docker.compose.oneoff=False \
  --label com.docker.compose.version= --label com.docker.compose.depends_on= \
  --label com.docker.compose.config-hash=b069ffc706be1065e1ef5300f96680121e937625876d15f42c2b580cfd4ca171 \
  --label "com.docker.compose.image=$(docker image inspect -f '{{.Id}}' hearth:latest)" \
  hearth:latest >/dev/null
}
if [ -z "$CONTENT" ]; then run
elif ! run -e CONTENT_DIR=/content --mount "type=bind,source=$CONTENT,target=/content"; then
  echo "WARNING: could not mount $CONTENT. Hearth is running, but uploads are refused until it mounts." >&2
  docker rm -f hearth >/dev/null 2>&1 || true
  run -e CONTENT_DIR=/content
fi
echo "Hearth restarted"
