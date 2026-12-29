import Chat from "../models/Chat.js";
import User from "../models/User.js";

const USER_FIELDS = "name bio email mobile avatar lastSeen";

function populateChat(query) {
  return query
    .populate("members", USER_FIELDS)
    .populate("admin", USER_FIELDS)
    .populate({
      path: "latestMessage",
      populate: { path: "sender", select: "name avatar" },
    });
}

/** List all chats (direct + group) the user belongs to, newest activity first. */
export async function getChats(req, res) {
  const chats = await populateChat(
    Chat.find({ members: req.user._id }).sort({ updatedAt: -1 })
  );
  res.json(chats);
}

/**
 * Open (or create) a 1-to-1 chat with another user, identified by userId.
 * Reuses an existing direct chat if one already exists.
 */
export async function accessDirectChat(req, res) {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ message: "userId is required." });

    const other = await User.findById(userId);
    if (!other) return res.status(404).json({ message: "User not found." });

    let chat = await Chat.findOne({
      isGroup: false,
      members: { $all: [req.user._id, userId], $size: 2 },
    });

    if (!chat) {
      chat = await Chat.create({
        isGroup: false,
        members: [req.user._id, userId],
      });
    }

    chat = await populateChat(Chat.findById(chat._id));
    res.status(201).json(chat);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

/** Create a group. Creator becomes the admin. */
export async function createGroup(req, res) {
  try {
    const { name, memberIds = [], avatar } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Group name is required." });
    }

    // Always include the creator; de-duplicate.
    const members = Array.from(
      new Set([String(req.user._id), ...memberIds.map(String)])
    );
    if (members.length < 2) {
      return res
        .status(400)
        .json({ message: "Add at least one other member to the group." });
    }

    let chat = await Chat.create({
      isGroup: true,
      name: name.trim(),
      avatar: avatar || "",
      admin: req.user._id,
      members,
    });

    chat = await populateChat(Chat.findById(chat._id));
    res.status(201).json(chat);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

/** Add a member to a group. Admin only. */
export async function addMember(req, res) {
  try {
    const { chatId, userId } = req.body;
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isGroup) {
      return res.status(404).json({ message: "Group not found." });
    }
    if (String(chat.admin) !== String(req.user._id)) {
      return res.status(403).json({ message: "Only the admin can add members." });
    }

    await Chat.findByIdAndUpdate(chatId, { $addToSet: { members: userId } });
    const updated = await populateChat(Chat.findById(chatId));
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

/** Remove a member from a group. Admin only. */
export async function removeMember(req, res) {
  try {
    const { chatId, userId } = req.body;
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isGroup) {
      return res.status(404).json({ message: "Group not found." });
    }
    if (String(chat.admin) !== String(req.user._id)) {
      return res
        .status(403)
        .json({ message: "Only the admin can remove members." });
    }
    if (String(userId) === String(chat.admin)) {
      return res
        .status(400)
        .json({ message: "The admin cannot be removed from the group." });
    }

    await Chat.findByIdAndUpdate(chatId, { $pull: { members: userId } });
    const updated = await populateChat(Chat.findById(chatId));
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

/** Leave a group yourself. If the admin leaves, hand admin to another member. */
export async function leaveGroup(req, res) {
  try {
    const { chatId } = req.body;
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isGroup) {
      return res.status(404).json({ message: "Group not found." });
    }

    const remaining = chat.members
      .map(String)
      .filter((id) => id !== String(req.user._id));

    if (remaining.length === 0) {
      await chat.deleteOne();
      return res.json({ message: "Group deleted.", chatId });
    }

    chat.members = remaining;
    if (String(chat.admin) === String(req.user._id)) {
      chat.admin = remaining[0];
    }
    await chat.save();

    const updated = await populateChat(Chat.findById(chatId));
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}
