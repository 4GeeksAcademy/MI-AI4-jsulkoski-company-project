FROM node:22-alpine

WORKDIR /app

COPY website/package*.json ./website/
COPY backoffice/package*.json ./backoffice/
RUN cd website && npm ci --no-audit --no-fund \
	&& cd /app/backoffice && npm ci --no-audit --no-fund

COPY . .

EXPOSE 3000 3001
CMD ["sh", "./start.sh"]
