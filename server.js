const fs = require('fs');
const path = require('path');
const express = require('express');
const { build } = require('./tools/build_web');

const DIST = path.join(__dirname, 'dist');
const INDEX = path.join(DIST, 'index.html');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

if (!fs.existsSync(INDEX)) {
  build();
}

const app = express();
app.disable('x-powered-by');

app.use(express.static(DIST, { index: false }));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(INDEX);
});

app.listen(PORT, HOST, () => {
  console.log(`Starfarer Idle listening on http://${HOST}:${PORT}`);
});
