const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

app.use(express.static('public'));

const rooms = {}; 

io.on('connection', (socket) => {
    let currentRoom = null;

    socket.on('joinRoom', (roomName) => {
        socket.join(roomName);
        currentRoom = roomName;

        if (!rooms[roomName]) {
            rooms[roomName] = { players: {}, blocks: [] };
        }

        // Initialize player in room
        rooms[roomName].players[socket.id] = {
            x: 100, y: 300,
            color: `hsl(${Math.random() * 360}, 70%, 50%)`
        };

        // Send full room state to the newcomer
        socket.emit('init', {
            id: socket.id,
            players: rooms[roomName].players,
            worldBlocks: rooms[roomName].blocks
        });

        // Notify others in the room
        socket.to(roomName).emit('newPlayer', {
            id: socket.id,
            playerInfo: rooms[roomName].players[socket.id]
        });
    });

    socket.on('move', (data) => {
        if (currentRoom && rooms[currentRoom].players[socket.id]) {
            rooms[currentRoom].players[socket.id].x = data.x;
            rooms[currentRoom].players[socket.id].y = data.y;
            socket.to(currentRoom).emit('playerMoved', { id: socket.id, x: data.x, y: data.y });
        }
    });

    socket.on('placeBlock', (block) => {
        if (currentRoom) {
            rooms[currentRoom].blocks.push(block);
            io.to(currentRoom).emit('newBlock', block);
        }
    });

    socket.on('chatMessage', (msg) => {
        if (currentRoom) {
            io.to(currentRoom).emit('chatUpdate', { id: socket.id, msg });
        }
    });

    socket.on('disconnect', () => {
        if (currentRoom && rooms[currentRoom]) {
            delete rooms[currentRoom].players[socket.id];
            io.to(currentRoom).emit('removePlayer', socket.id);
        }
    });
});

http.listen(5000, '0.0.0.0', () => console.log('Server running on port 5000'));