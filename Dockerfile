FROM node:22-alpine
WORKDIR /app
COPY index.html admin.html app.js styles.css support.js "Natan e Laura.dc.html" server.js ./
COPY assets ./assets
ENV PORT=80
EXPOSE 80
CMD ["node", "server.js"]
