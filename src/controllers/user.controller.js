import User from "../models/User.js";

const PUBLIC_FIELDS = "name bio mobile avatar lastSeen";

/** Current logged-in user. */
export async function getMe(req, res) {
  const user = await User.findById(req.user._id)
    .select(PUBLIC_FIELDS)
    .populate("contacts", PUBLIC_FIELDS);
  res.json(user);
}

/** Update name / bio / avatar (profile picture). */
export async function updateProfile(req, res) {
  try {
    const { name, bio, avatar } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (bio !== undefined) updates.bio = bio;
    if (avatar !== undefined) updates.avatar = avatar;

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select(PUBLIC_FIELDS);

    res.json(user);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

/**
 * Add someone to your contacts by their mobile number (so you can start a chat).
 * Returns the added contact's public profile.
 */
export async function addContact(req, res) {
  try {
    const { mobile } = req.body;
    if (!mobile) {
      return res.status(400).json({ message: "Mobile number is required." });
    }
    if (mobile === req.user.mobile) {
      return res.status(400).json({ message: "You cannot add yourself." });
    }

    const contact = await User.findOne({ mobile }).select(PUBLIC_FIELDS);
    if (!contact) {
      return res
        .status(404)
        .json({ message: "No Let's Chat user with that number." });
    }

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { contacts: contact._id },
    });

    res.status(201).json(contact);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

/** Search users by name or mobile (for adding to groups, etc.). */
export async function searchUsers(req, res) {
  const q = (req.query.q || "").trim();
  if (!q) return res.json([]);

  const regex = new RegExp(q, "i");
  const users = await User.find({
    _id: { $ne: req.user._id },
    $or: [{ name: regex }, { mobile: regex }],
  })
    .select(PUBLIC_FIELDS)
    .limit(20);

  res.json(users);
}
