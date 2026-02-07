FROM node:18-slim

# Buat folder kerja
WORKDIR /app

# Copy package.json dan install
COPY package.json .
RUN npm install

# Copy kode server dan folder public
COPY server.js .
COPY public ./public

# Expose port (Fly.io biasanya pakai 8080)
EXPOSE 8080

# Jalankan server
CMD ["node", "server.js"]