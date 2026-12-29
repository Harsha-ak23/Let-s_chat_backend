import { verifyToken } from "../utils/token.js";
import User from "../models/User.js";

const initSocket = async (io)=>{
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("No token"));
      const decoded = verifyToken(token);
      socket.userId = decoded.id;
      next();
    } catch {
      next(new Error("Authentication failed"));
    }
  });

  io.on("connection", async (socket) => {
    const { userId } = socket;
    socket.join(userId); // personal room
    await User.findByIdAndUpdate(userId, { lastSeen: new Date() });
    socket.broadcast.emit("user:online", { userId });

    // Join a specific chat room (used for typing scoping).
    socket.on("chat:join", (chatId) => socket.join(`chat:${chatId}`));
    socket.on("chat:leave", (chatId) => socket.leave(`chat:${chatId}`));

    socket.on("message:new", ({ message, memberIds = [] }) => {
      memberIds
        .filter((id) => String(id) !== String(userId))
        .forEach((id) => io.to(String(id)).emit("message:new", message));
    });

    // Typing indicators, scoped to the chat room.
    socket.on("typing:start", ({ chatId, name }) => {
      socket.to(`chat:${chatId}`).emit("typing:start", { chatId, userId, name });
    });
    socket.on("typing:stop", ({ chatId }) => {
      socket.to(`chat:${chatId}`).emit("typing:stop", { chatId, userId });
    });

    socket.on("disconnect", async () => {
      await User.findByIdAndUpdate(userId, { lastSeen: new Date() });
      socket.broadcast.emit("user:offline", {
        userId,
        lastSeen: new Date(),
      });
    });
  });
}


export default initSocket;