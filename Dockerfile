FROM node:20-alpine

# Directorio de trabajo
WORKDIR /usr/src/app

# Copia archivos de dependencias
COPY package*.json ./

# Instala dependencias
RUN npm install --omit=dev

# Copia el resto del código
COPY . .

# Comando por defecto
ENTRYPOINT ["node", "index.js"]
CMD ["--diasAtras=5"]