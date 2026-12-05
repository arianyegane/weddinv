FROM node:24-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8765 \
    CLASSIC_PORT=8766 \
    ORIGINAL_PORT=8767

WORKDIR /app

COPY --chown=node:node . .

USER node
EXPOSE 8765 8766 8767

CMD ["node", "server.mjs", "--all"]
