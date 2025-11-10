const mongoose = require("mongoose");

const gameScoreSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  gameName: { type: String, required: true },
  score: { type: Number, default: 0 },
  lastPlayed: { type: Date, default: Date.now },
});

gameScoreSchema.index({ userId: 1, gameName: 1 }, { unique: true });

module.exports = mongoose.model("GameScore", gameScoreSchema);
