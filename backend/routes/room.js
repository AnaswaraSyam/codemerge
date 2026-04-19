const router = require("express").Router();
const Room = require("../models/room");
const { v4: uuidv4 } = require("uuid");

// Create Room
router.post("/create", async (req, res) => {
  const room = new Room({
    roomId: uuidv4(),
    roomName: req.body.roomName,
    createdBy: req.body.userId,
    participants: [req.body.userId]
  });

  await room.save();
  res.json(room);
});

// Join Room
router.post("/join", async (req, res) => {
  const room = await Room.findOne({ roomId: req.body.roomId });

  if (!room) return res.status(404).json("Room not found");

  if (!room.participants.includes(req.body.userId)) {
    room.participants.push(req.body.userId);
    await room.save();
  }

  res.json(room);
});

// Get User's Rooms
router.get("/list/:userId", async (req, res) => {
  try {
    // Find all rooms where the user is a participant
    const rooms = await Room.find({ participants: req.params.userId }).sort({ createdAt: -1 });
    res.json(rooms);
  } catch (err) {
    res.status(500).json(err);
  }
});

module.exports = router;