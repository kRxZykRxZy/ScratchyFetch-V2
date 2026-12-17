# ============================================================
# Stage 1: Build the React + Vite frontend
# ============================================================
FROM node:20-alpine AS frontend

WORKDIR /app/web

# Copy frontend files first for better layer caching
COPY web/package.json web/package-lock.json* ./
RUN npm install --no-audit --no-fund

COPY web/ ./
RUN npm run build

# ============================================================
# Stage 2: Build the Go backend
# ============================================================
FROM golang:1.26-alpine AS backend

WORKDIR /app

# Copy go mod files
COPY go.mod go.sum* ./
RUN go mod download

# Copy source code
COPY cmd/ ./cmd/
COPY internal/ ./internal/

# Build the binary
RUN CGO_ENABLED=0 GOOS=linux go build -o /app/server ./cmd/server

# ============================================================
# Stage 3: Final runtime image
# ============================================================
FROM alpine:3.20

WORKDIR /app

# Copy the built binary
COPY --from=backend /app/server /app/server

# Copy the built frontend assets
COPY --from=frontend /app/web/dist /app/web/dist

# Expose port
EXPOSE 8080

# Set default port
ENV PORT=8080

CMD ["/app/server"]
