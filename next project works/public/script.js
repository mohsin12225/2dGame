const socket = io();
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const chatInput = document.getElementById('chatInput');
const chatBox = document.getElementById('chatBox');

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const TILE = 40;
const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const SPEED = 5;
const PLAYER_SIZE = 30;

let myId, players = {}, worldBlocks = [];
let keys = {};
let vy = 0;
let onGround = false;

// Join room instantly
socket.emit('joinRoom', 'main-room');

// --- SOCKET LISTENERS ---
socket.on('init', (data) => {
    myId = data.id;
    players = data.players;
    worldBlocks = data.worldBlocks;
});

socket.on('newPlayer', (data) => { players[data.id] = data.playerInfo; });
socket.on('playerMoved', (d) => { if(players[d.id]) { players[d.id].x = d.x; players[d.id].y = d.y; }});
socket.on('newBlock', (b) => worldBlocks.push(b));
socket.on('removePlayer', (id) => delete players[id]);

socket.on('chatUpdate', (data) => {
    const div = document.createElement('div');
    div.style.marginBottom = "5px";
    div.innerHTML = `<b>${data.id === myId ? 'You' : 'Friend'}:</b> ${data.msg}`;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
});

// --- CHAT FIX: ENTER KEY ---
chatInput.addEventListener('keydown', (e) => {
    e.stopPropagation(); // Prevents player movement while typing
    if (e.key === 'Enter') {
        const msg = chatInput.value.trim();
        if (msg !== "") {
            socket.emit('chatMessage', msg);
            chatInput.value = "";
        }
        chatInput.blur(); // Focus back to game
    }
});

// --- BUILDING ---
canvas.addEventListener('mousedown', (e) => {
    const gridX = Math.floor(e.clientX / TILE) * TILE;
    const gridY = Math.floor(e.clientY / TILE) * TILE;
    socket.emit('placeBlock', { x: gridX, y: gridY, color: '#00bcd4' });
});

window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

// --- GAME LOGIC ---
function update() {
    if (!myId || !players[myId]) return;
    if (document.activeElement === chatInput) return; // Don't move while chatting

    let me = players[myId];

    if (keys['KeyA'] || keys['ArrowLeft']) me.x -= SPEED;
    if (keys['KeyD'] || keys['ArrowRight']) me.x += SPEED;
    if ((keys['KeyW'] || keys['Space'] || keys['ArrowUp']) && onGround) {
        vy = JUMP_FORCE;
        onGround = false;
    }

    vy += GRAVITY;
    me.y += vy;
    onGround = false;

    // Block Collision
    worldBlocks.forEach(b => {
        if (me.x < b.x + TILE && me.x + PLAYER_SIZE > b.x && me.y < b.y + TILE && me.y + PLAYER_SIZE > b.y) {
            if (vy > 0) { 
                me.y = b.y - PLAYER_SIZE;
                vy = 0;
                onGround = true;
            } else if (vy < 0) {
                me.y = b.y + TILE;
                vy = 0;
            }
        }
    });

    // Floor Collision
    const floorY = canvas.height - 100;
    if (me.y + PLAYER_SIZE > floorY) {
        me.y = floorY - PLAYER_SIZE;
        vy = 0;
        onGround = true;
    }

    socket.emit('move', { x: me.x, y: me.y });
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Grid
    ctx.strokeStyle = "#ddd";
    ctx.lineWidth = 0.5;
    for(let x=0; x<canvas.width; x+=TILE) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.height); ctx.stroke(); }
    for(let y=0; y<canvas.height; y+=TILE) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(canvas.width,y); ctx.stroke(); }

    // Floor
    ctx.fillStyle = "#888";
    ctx.fillRect(0, canvas.height - 100, canvas.width, 100);

    // Blocks
    worldBlocks.forEach(b => {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, TILE, TILE);
        ctx.strokeStyle = "white";
        ctx.strokeRect(b.x, b.y, TILE, TILE);
    });

    // Players (No legs)
    for (let id in players) {
        let p = players[id];
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, PLAYER_SIZE, PLAYER_SIZE);
        
        // Face
        ctx.fillStyle = "black";
        ctx.fillRect(p.x + 5, p.y + 10, 6, 2);  // Eye L
        ctx.fillRect(p.x + 19, p.y + 10, 6, 2); // Eye R
        ctx.fillRect(p.x + 8, p.y + 20, 14, 2); // Mouth
    }

    update();
    requestAnimationFrame(draw);
}
draw();