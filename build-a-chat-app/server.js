import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const PORT = 3001;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function broadcast(wss, data) {
  const payload = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

// 1. Create HTTP server
const server = http.createServer((req, res) => {
  if (req.url === '/script.js') {
    fs.readFile(path.join(__dirname, 'public', 'script.js'), (err, content) => {
      if (err) {
        res.writeHead(500);
        res.end('Error loading script.js');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript' });
      res.end(content);
    });
    return;
  }

  fs.readFile(path.join(__dirname, 'public', 'index.html'), (err, content) => {
    if (err) {
      res.writeHead(500);
      res.end('Error loading index.html');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(content);
  });
});

// 2. Create WebSocketServer
const wss = new WebSocketServer({ server });

// 3. Register 'connection' listener
wss.on('connection', (socket, req) => {
  // 4-6. Parse username from URL query string
  const username = new URL(req.url, 'http://localhost').searchParams.get('username');

  // 7-8. Broadcast system join message
  broadcast(wss, {
    type: 'system',
    text: `${username} joined`,
  });

  // 9. Register 'message' listener
  socket.on('message', (rawData) => {
    try {
      const { username: msgUsername, text } = JSON.parse(rawData.toString());
      broadcast(wss, {
        type: 'chat',
        username: msgUsername,
        text,
      });
    } catch (err) {
      console.error('Invalid JSON received:', err);
    }
  });

  // 10. Register 'close' listener
  socket.on('close', () => {
    broadcast(wss, {
      type: 'system',
      text: `${username} left`,
    });
  });
});

// 11. Start the server
server.listen(PORT, () => {
  console.log(`Chat server running at http://localhost:${PORT}`);
});