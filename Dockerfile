FROM node:24-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8765

WORKDIR /app

COPY --chown=node:node app.js invitation.js index.html server.mjs styles.css ./
COPY --chown=node:node assets ./assets

USER node
EXPOSE 8765

CMD ["node", "server.mjs"]
