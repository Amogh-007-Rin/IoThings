FROM oven/bun:1.4.5

WORKDIR /app

COPY scripts/package.json scripts/bun.lock ./
RUN bun install --frozen-lockfile --production

COPY scripts/*.ts ./
COPY scripts/*.js ./

CMD ["bun", "run", "simulate"]
