FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DATABASE_PATH=/app/data/auth.json \
    SUPPLIER_DB_PATH=/app/data/suppliers.json

WORKDIR /app

# requirements.txt installs the local API project; its shared path dependency
# must be present in the build context as well.
COPY services/api ./services/api
COPY packages/shared ./packages/shared

RUN python -m pip install --upgrade pip \
    && python -m pip install uv \
    && uv pip install --system ./packages/shared \
    && python -m pip install -r services/api/requirements.txt

EXPOSE 8000

CMD ["python", "-m", "uvicorn", "api.main:app", "--app-dir", "/app/services/api/src", "--host", "0.0.0.0", "--port", "8000", "--reload", "--reload-dir", "/app/services/api/src", "--reload-dir", "/app/packages/shared/src"]
