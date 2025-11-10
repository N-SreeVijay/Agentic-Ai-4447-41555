const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const chatHistorySchema = new mongoose.Schema({
  userId: { type: String, required: true },
  animal: { type: String, required: true },
  nickname: { type: String, default: null }, // 🆕 nickname field
  messages: [messageSchema],
  updatedAt: { type: Date, default: Date.now }
});

chatHistorySchema.index({ userId: 1, animal: 1 }, { unique: true });

chatHistorySchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model("ChatHistory", chatHistorySchema);
