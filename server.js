import http from "http";
import dns from "node:dns";
import { Server } from "socket.io";
import dotenv from 'dotenv'
import app from "./app.js";
import connectDB from "./src/config/db.js";
import { initSocket } from "./src/socket/index.js";

dotenv.config();

// Prefer IPv4 when resolving hostnames. Avoids long DNS/connect timeouts on
// networks without working IPv6 routing (e.g. reaching smtp.gmail.com).
dns.setDefaultResultOrder("ipv4first");


const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const PORT = process.env.PORT || 5000;

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_URL, credentials: true },
});
initSocket(io);

connectDB()
  .then(() => {
    server.listen(PORT, () =>
      console.log(`Server is running at http://localhost:${PORT}`)
    );
  })
  .catch((err) => {
    console.error("Failed to start:", err.message);
    process.exit(1);
  });
