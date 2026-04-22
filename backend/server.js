const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");
const { Server } = require("socket.io");
require("dotenv").config();
const Room = require("./models/room");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

app.use(cors());
app.use(express.json());

const users = {};

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/codecollab")
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/room", require("./routes/room"));

// In-memory room state for low-latency collaboration + periodic persistence
const roomState = new Map(); // roomId -> { code, version, dirty, lastSavedAt }
const getOrInitRoomState = async (roomId) => {
  let state = roomState.get(roomId);
  if (state) return state;

  const room = await Room.findOne({ roomId }).lean();
  state = {
    code: room?.code || "",
    version: 0,
    dirty: false,
    lastSavedAt: Date.now()
  };
  roomState.set(roomId, state);
  return state;
};

const AUTOSAVE_INTERVAL_MS = Number(process.env.AUTOSAVE_INTERVAL_MS || 5000);
setInterval(async () => {
  const saves = [];
  for (const [roomId, state] of roomState.entries()) {
    if (!state.dirty) continue;
    state.dirty = false;
    state.lastSavedAt = Date.now();
    saves.push(
      Room.updateOne({ roomId }, { $set: { code: state.code } }).catch(() => {
        // Mark dirty again so the next interval retries
        state.dirty = true;
      })
    );
  }
  if (saves.length) await Promise.allSettled(saves);
}, AUTOSAVE_INTERVAL_MS);

// SOCKET.IO
io.on("connection", (socket) => {
  console.log("User connected");

  socket.on("joinRoom", async ({ roomId, username }) => {
    socket.join(roomId);

    // 🔥 Add user to room
    if (!users[roomId]) users[roomId] = [];
    // Only push if not already in the room
    if (!users[roomId].find(u => u.id === socket.id)) {
      users[roomId].push({ id: socket.id, username });
    }

    // 🔥 Send updated user list
    io.to(roomId).emit("roomUsers", users[roomId]);

    // Send latest code snapshot to the joining user
    try {
      const state = await getOrInitRoomState(roomId);
      socket.emit("roomCode", { code: state.code, version: state.version });
    } catch (e) {
      // If room doesn't exist / DB error, just don't block joining
      socket.emit("roomCode", { code: "", version: 0 });
    }
  });

  socket.on("codeChange", ({ roomId, code }) => {
    (async () => {
      const state = await getOrInitRoomState(roomId);
      state.code = code;
      state.version += 1;
      state.dirty = true;
      socket.to(roomId).emit("codeUpdate", { code: state.code, version: state.version });
    })();
  });

  socket.on("codeAutosave", ({ roomId, code }) => {
    (async () => {
      const state = await getOrInitRoomState(roomId);
      if (typeof code === "string" && code !== state.code) {
        state.code = code;
        state.version += 1;
      }
      state.dirty = true;
      socket.emit("autosaveAck", { roomId, version: state.version });
    })();
  });

  socket.on("sendMessage", ({ roomId, message, username }) => {
    io.to(roomId).emit("receiveMessage", { message, username });
  });

  socket.on("disconnect", () => {
    // 🔥 Remove user from all rooms
    for (let roomId in users) {
      users[roomId] = users[roomId].filter(user => user.id !== socket.id);
      io.to(roomId).emit("roomUsers", users[roomId]);
    }

    console.log("User disconnected");
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
