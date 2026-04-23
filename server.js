const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(__dirname));

const DATA_FILE = path.join(__dirname, 'database.json');

// Initialize database file if it doesn't exist
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({
    users: [],
    sessions: [],
    requests: [],
    logs: [],
    promotions: [],
    customRoles: {},
    meetings: []
  }, null, 2));
}

function readData() {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error reading data:', err);
    return { users: [], sessions: [], requests: [], logs: [], promotions: [], customRoles: {}, meetings: [] };
  }
}

function writeData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Error writing data:', err);
  }
}

// REST API for loading data
app.get('/api/data', (req, res) => {
  res.json(readData());
});

// REST API for saving data (can also be done via sockets)
app.post('/api/data', (req, res) => {
  const incomingData = req.body;
  
  const currentData = readData();
  // Merge or replace based on what's provided
  if (incomingData.users) currentData.users = incomingData.users;
  if (incomingData.sessions) currentData.sessions = incomingData.sessions;
  if (incomingData.requests) currentData.requests = incomingData.requests;
  if (incomingData.logs) currentData.logs = incomingData.logs;
  if (incomingData.promotions) currentData.promotions = incomingData.promotions;
  if (incomingData.customRoles) currentData.customRoles = incomingData.customRoles;
  if (incomingData.meetings) currentData.meetings = incomingData.meetings;

  writeData(currentData);
  res.json({ success: true });
});

// Sockets for real-time synchronization
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // When a client updates data, they emit 'updateData'
  socket.on('updateData', (data) => {
    // Write to file
    const currentData = readData();
    if (data.users) currentData.users = data.users;
    if (data.sessions) currentData.sessions = data.sessions;
    if (data.requests) currentData.requests = data.requests;
    if (data.logs) currentData.logs = data.logs;
    if (data.promotions) currentData.promotions = data.promotions;
    if (data.customRoles) currentData.customRoles = data.customRoles;
    if (data.meetings) currentData.meetings = data.meetings;
    
    writeData(currentData);

    // Broadcast the update to all OTHER clients so they can update their UI
    socket.broadcast.emit('dataUpdated', data);
  });

  socket.on('sendNotification', (notification) => {
    // Broadcast notification to all OTHER clients
    socket.broadcast.emit('receiveNotification', notification);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
