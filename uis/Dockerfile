FROM node:22-alpine

WORKDIR /app

COPY website/package*.json ./website/
COPY application/package*.json ./application/
RUN cd website && npm ci --no-audit --no-fund \
	&& cd /app/application && npm ci --no-audit --no-fund

COPY . .

EXPOSE 3000 3001
CMD ["sh", "./start.sh"]
