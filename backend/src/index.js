const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const fileManager = require('./utils/fileManager');
const projectRoutes = require('./routes/project');
const scriptRoutes = require('./routes/script');
const createMediaRoutes = require('./routes/media');
const createVideoRouter = require('./routes/video');

const PORT = Number(process.env.PORT) || 3001;

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

app.use(
  cors({
    origin: 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '50mb' }));

const storageRoot = fileManager.getStorageRoot();
app.use('/storage', express.static(storageRoot));

app.use('/api/project', projectRoutes);
app.use('/api/script', scriptRoutes);
const { mediaRouter, storageRouter } = createMediaRoutes(io);
app.use('/api/media', mediaRouter);
app.use('/api/storage', storageRouter);
app.use('/api/video', createVideoRouter(io));

app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ success: false, error: 'Invalid JSON body' });
  }
  console.error('[Server] Error', err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal server error',
  });
});

io.on('connection', (socket) => {
  console.log('[Socket] Client connected', socket.id);
});

async function start() {
  try {
    await fileManager.ensureDirectories();
    server.listen(PORT, () => {
      console.log(`[Server] API http://localhost:${PORT}`);
      console.log(`[Server] Static /storage → ${storageRoot}`);
    });
  } catch (err) {
    console.error('[Server] Failed to start', err);
    process.exit(1);
  }
}

start();

module.exports = { app, io };
