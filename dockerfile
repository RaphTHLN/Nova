# Stage 1: Build React app
FROM node:20-alpine AS react-builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY tsconfig*.json ./
COPY vite.config.ts ./
COPY index.html ./
COPY src ./src
COPY public ./public

RUN npm run build

# Stage 2: Build Python app
FROM python:3.9-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Copy React build output
COPY --from=react-builder /app/dist ./dist

EXPOSE 5000

CMD ["python", "app.py"]