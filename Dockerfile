FROM node:22-alpine AS base

ENV NEXT_TELEMETRY_DISABLED=1
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH

RUN corepack enable

FROM base AS dependencies

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder

WORKDIR /app

ARG NEXT_PUBLIC_NHOST_SUBDOMAIN
ARG NEXT_PUBLIC_NHOST_REGION

ENV NEXT_PUBLIC_NHOST_SUBDOMAIN=$NEXT_PUBLIC_NHOST_SUBDOMAIN
ENV NEXT_PUBLIC_NHOST_REGION=$NEXT_PUBLIC_NHOST_REGION

COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

RUN pnpm build

FROM base AS runner

WORKDIR /app

ARG NEXT_PUBLIC_NHOST_SUBDOMAIN
ARG NEXT_PUBLIC_NHOST_REGION

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_PUBLIC_NHOST_SUBDOMAIN=$NEXT_PUBLIC_NHOST_SUBDOMAIN
ENV NEXT_PUBLIC_NHOST_REGION=$NEXT_PUBLIC_NHOST_REGION

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
