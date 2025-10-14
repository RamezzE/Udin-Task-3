const path = require("path");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    // tweak if you need CORS in the future
});

app.use(express.static(path.join(__dirname, "public")));

const CONFIG = {
    MIN_PLAYERS: 2,
    COUNTDOWN_MS: 5000, // 5s
    ROUND_MS: 15000,    // 15s
    RESULT_MS: 5000     // show result overlay for 5s
};

const game = {
    state: "waiting", // waiting | countdown | running | results
    countdownStartAt: null,
    gameStartAt: null,
    gameEndAt: null,
    letter: null,
    scores: {},             // socketId -> count
    playersAtStart: new Set(), // who is eligible this round
    timers: { countdown: null, end: null, results: null }
};

const CLIENTS = new Set(); // all connected client socket IDs

const now = () => Date.now();
const totalConnections = () => CLIENTS.size;

function randomLetter() {
    const a = "A".charCodeAt(0);
    return String.fromCharCode(a + Math.floor(Math.random() * 26));
}

function clearTimers() {
    for (const key of Object.keys(game.timers)) {
        if (game.timers[key]) {
            clearTimeout(game.timers[key]);
            game.timers[key] = null;
        }
    }
}

function buildStateFor(socketId) {
    const canPlay =
        game.state === "running"
            ? game.playersAtStart.has(socketId)
            : game.state !== "results"; // can queue up during waiting/countdown

    return {
        state: game.state,
        minPlayers: CONFIG.MIN_PLAYERS,
        connections: totalConnections(),
        letter: game.letter,
        countdownStartAt: game.countdownStartAt,
        gameStartAt: game.gameStartAt,
        gameEndAt: game.gameEndAt,
        canPlay
    };
}

function emitStateToAll() {
    for (const [id, sock] of io.sockets.sockets) {
        sock.emit("state", buildStateFor(id));
    }
}

function maybeStartCountdown() {
    if (game.state !== "waiting") return;
    if (totalConnections() < CONFIG.MIN_PLAYERS) return;

    game.state = "countdown";
    game.countdownStartAt = now();
    emitStateToAll();

    game.timers.countdown = setTimeout(() => {
        // Re-check player count before starting the round
        if (totalConnections() >= CONFIG.MIN_PLAYERS) {
            startRound();
        } else {
            // Abort and go back to waiting
            game.state = "waiting";
            game.countdownStartAt = null;
            emitStateToAll();
        }
    }, CONFIG.COUNTDOWN_MS);
}

function startRound() {
    clearTimers();

    game.state = "running";
    game.gameStartAt = now();
    game.gameEndAt = game.gameStartAt + CONFIG.ROUND_MS;
    game.letter = randomLetter();
    game.scores = {};
    game.playersAtStart = new Set([...io.sockets.sockets.keys()]); // snapshot eligible players

    // initialize scores for eligible players
    for (const id of game.playersAtStart) {
        game.scores[id] = 0;
    }

    emitStateToAll();

    game.timers.end = setTimeout(() => endRound(), CONFIG.ROUND_MS);
}

function endRound() {
    clearTimers();

    game.state = "results";

    // compute winners
    let top = 0;
    for (const id of Object.keys(game.scores)) {
        top = Math.max(top, game.scores[id] || 0);
    }
    const winners = new Set(
        Object.entries(game.scores)
            .filter(([_, c]) => c === top && top > 0)
            .map(([id]) => id)
    );

    // per-player result
    for (const [id, sock] of io.sockets.sockets) {
        const myCount = game.scores[id] || 0;
        sock.emit("roundResult", {
            letter: game.letter,
            myCount,
            topCount: top,
            didWin: winners.has(id)
        });
    }

    emitStateToAll();

    // Reset to waiting, then auto-maybe-start again if enough players
    game.timers.results = setTimeout(() => {
        game.state = "waiting";
        game.countdownStartAt = null;
        game.gameStartAt = null;
        game.gameEndAt = null;
        game.letter = null;
        game.scores = {};
        game.playersAtStart.clear();

        emitStateToAll();
        maybeStartCountdown();
    }, CONFIG.RESULT_MS);
}

io.on("connection", (socket) => {
    CLIENTS.add(socket.id);

    // Initial time sync so clients can align clocks with server
    socket.emit("timeSync", { serverTime: now() });

    // Send initial state
    socket.emit("state", buildStateFor(socket.id));

    // Broadcast population update
    io.emit("population", { connections: totalConnections() });

    // If we have enough players and we're waiting, kick off countdown
    maybeStartCountdown();

    socket.on("press", (payload) => {
        // payload = { letter: "A" } sent by client
        if (!payload || typeof payload.letter !== "string") return;
        if (game.state !== "running") return;
        if (!game.playersAtStart.has(socket.id)) return; // joined mid-round => spectate
        if (payload.letter.toUpperCase() !== game.letter) return;

        // also gate by time
        const t = now();
        if (t < game.gameStartAt || t > game.gameEndAt) return;

        game.scores[socket.id] = (game.scores[socket.id] || 0) + 1;
        // You could emit live score updates here if you want:
        // socket.emit("myScore", { count: game.scores[socket.id] });
    });

    socket.on("disconnect", () => {
        CLIENTS.delete(socket.id);

        // If we lose players during countdown and drop below the minimum, abort countdown
        if (game.state === "countdown" && totalConnections() < CONFIG.MIN_PLAYERS) {
            clearTimers();
            game.state = "waiting";
            game.countdownStartAt = null;
            emitStateToAll();
        }

        io.emit("population", { connections: totalConnections() });
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
});
