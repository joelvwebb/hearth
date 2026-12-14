FROM node:20-alpine
ENV NODE_ENV=production PORT=8787 HOST=0.0.0.0 DATA=/data/data.enc
WORKDIR /app
RUN apk add --no-cache su-exec
COPY server ./server
COPY web ./web
COPY casaos/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh && mkdir -p /data /config && chown -R node:node /data /config /app
VOLUME ["/data", "/config"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=4s CMD wget -qO- --header="X-Forwarded-Proto: https" http://127.0.0.1:8787/api/status >/dev/null || exit 1
ENTRYPOINT ["/entrypoint.sh"]
