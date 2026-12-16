FROM node:22.14.0-bookworm-slim AS frontend-build
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ENV VITE_API_URL=/api
RUN npm run build

FROM python:3.14-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY backend/requirements.txt ./
COPY backend/analytics_lib/ ./analytics_lib/
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY backend/app/ ./app/
COPY backend/migrations/ ./migrations/
COPY backend/render_app.py ./
COPY --from=frontend-build /build/dist/ ./public/
USER 10001:10001
CMD ["sh", "-c", "exec python -m uvicorn render_app:app --host 0.0.0.0 --port \"${PORT:-10000}\""]
