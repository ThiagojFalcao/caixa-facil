FROM node:22-alpine

WORKDIR /app
COPY index.mjs ./

ENV EXPORTER_PORT=9101
EXPOSE 9101

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:9101/health >/dev/null || exit 1

CMD ["node", "index.mjs"]
