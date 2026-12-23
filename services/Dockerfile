FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy

WORKDIR /app
COPY --from=shared . /app/packages/shared
COPY api /app/services/api

WORKDIR /app
RUN pip install --no-cache-dir uv \
    && uv pip install --system --no-cache /app/packages/shared \
    && uv pip install --system --no-cache -r /app/services/api/requirements.txt \
    && uv pip install --system --no-cache pytest httpx

WORKDIR /app
EXPOSE 8000
CMD ["uvicorn", "api.main:app", "--app-dir", "/app/services/api/src", "--host", "0.0.0.0", "--port", "8000", "--reload", "--reload-dir", "/app/services/api/src", "--reload-dir", "/app/packages/shared/src"]
