import Message from "../models/Message.js";
import Chat from "../models/Chat.js";

/** Fetch all messages in a chat (oldest first). Caller must be a member. */
export async function getMessages(req, res) {
  try {
    const { chatId } = req.params;
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.members.map(String).includes(String(req.user._id))) {
      return res.status(403).json({ message: "Not a member of this chat." });
    }

    const messages = await Message.find({ chat: chatId })
      .sort({ createdAt: 1 })
      .populate("sender", "name avatar");

    res.json(messages);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

/**
 * Send a text message. Also used by the socket layer; broadcasting happens
 * there. This REST route is the source of truth for persistence.
 */
export async function sendMessage(req, res) {
  try {
    const { chatId, text } = req.body;
    if (!chatId || !text || !text.trim()) {
      return res.status(400).json({ message: "chatId and text are required." });
    }

    const chat = await Chat.findById(chatId);
    if (!chat || !chat.members.map(String).includes(String(req.user._id))) {
      return res.status(403).json({ message: "Not a member of this chat." });
    }

    let message = await Message.create({
      chat: chatId,
      sender: req.user._id,
      text: text.trim(),
      readBy: [req.user._id],
    });

    chat.latestMessage = message._id;
    await chat.save();

    message = await message.populate("sender", "name avatar");
    res.status(201).json(message);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}
