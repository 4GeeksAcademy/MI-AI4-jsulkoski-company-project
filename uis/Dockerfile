FROM node:22-alpine

WORKDIR /workspace

# Install the locked dependencies for all apps started by this UI container.
COPY website/package.json website/package-lock.json ./website/
COPY backoffice/package.json backoffice/package-lock.json ./backoffice/
COPY application/package.json application/package-lock.json ./application/
COPY talent-pipeline-tracker/package.json talent-pipeline-tracker/package-lock.json ./talent-pipeline-tracker/
RUN npm ci --prefix website \
    && npm ci --prefix backoffice \
    && npm ci --prefix application \
    && npm ci --prefix talent-pipeline-tracker

COPY . .

EXPOSE 3000 3001 3002 3003

CMD ["sh", "./start.sh"]
