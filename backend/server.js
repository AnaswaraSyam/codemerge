const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");
const { Server } = require("socket.io");
require("dotenv").config();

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

// SOCKET.IO
io.on("connection", (socket) => {
  console.log("User connected");

  socket.on("joinRoom", ({ roomId, username }) => {
    socket.join(roomId);

    // 🔥 Add user to room
    if (!users[roomId]) users[roomId] = [];
    // Only push if not already in the room
    if (!users[roomId].find(u => u.id === socket.id)) {
      users[roomId].push({ id: socket.id, username });
    }

    // 🔥 Send updated user list
    io.to(roomId).emit("roomUsers", users[roomId]);
  });

  socket.on("codeChange", ({ roomId, code }) => {
    socket.to(roomId).emit("codeUpdate", code);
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