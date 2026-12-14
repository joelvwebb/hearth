#!/bin/sh
# Copy the web app into the Android project's assets.
cd "$(dirname "$0")" && rm -rf app/src/main/assets/web && mkdir -p app/src/main/assets && cp -r ../web app/src/main/assets/web
