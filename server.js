const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Track connected users: socketId -> { nickname, color }
const users = new Map();

// Generate a consistent hue for each user
function generateUserColor() {
  const hues = [210, 260, 330, 170, 30, 290, 150, 50, 190, 350];
  return `hsl(${hues[Math.floor(Math.random() * hues.length)]}, 80%, 65%)`;
}

// Get list of online nicknames
function getOnlineUsers() {
  return Array.from(users.values()).map(u => ({
    nickname: u.nickname,
    color: u.color
  }));
}

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  // Handle nickname registration
  socket.on('set-nickname', (nickname, callback) => {
    const trimmed = nickname.trim();

    // Validate
    if (!trimmed || trimmed.length < 2 || trimmed.length > 20) {
      return callback({ success: false, error: 'Nickname must be 2-20 characters.' });
    }

    if (!/^[a-zA-Z0-9_\-]+$/.test(trimmed)) {
      return callback({ success: false, error: 'Only letters, numbers, _ and - allowed.' });
    }

    // Check uniqueness (case-insensitive)
    const taken = Array.from(users.values()).some(
      u => u.nickname.toLowerCase() === trimmed.toLowerCase()
    );

    if (taken) {
      return callback({ success: false, error: 'That nickname is already taken!' });
    }

    // Register user
    const color = generateUserColor();
    users.set(socket.id, { nickname: trimmed, color });

    callback({ success: true, color });

    // Notify everyone
    io.emit('user-joined', { nickname: trimmed, color });
    io.emit('online-users', getOnlineUsers());

    console.log(`${trimmed} joined the chat`);
  });

  // Handle chat messages
  socket.on('chat-message', (msg) => {
    const user = users.get(socket.id);
    if (!user) return;

    const messageData = {
      id: Date.now() + '-' + socket.id,
      nickname: user.nickname,
      color: user.color,
      text: msg.trim(),
      timestamp: new Date().toISOString()
    };

    if (messageData.text.length === 0 || messageData.text.length > 1000) return;

    io.emit('chat-message', messageData);
  });

  // Typing indicators
  socket.on('typing', () => {
    const user = users.get(socket.id);
    if (!user) return;
    socket.broadcast.emit('user-typing', { nickname: user.nickname });
  });

  socket.on('stop-typing', () => {
    const user = users.get(socket.id);
    if (!user) return;
    socket.broadcast.emit('user-stop-typing', { nickname: user.nickname });
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      console.log(`${user.nickname} left the chat`);
      users.delete(socket.id);
      io.emit('user-left', { nickname: user.nickname });
      io.emit('online-users', getOnlineUsers());
    }
  });
});

server.listen(PORT, () => {
  console.log(`\n  ⚡ NickChat is running at http://localhost:${PORT}\n`);
});
