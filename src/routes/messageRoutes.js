import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { getMessages, sendMessage } from "../controllers/message.controller.js";

const router = Router();

router.use(protect);

router.get("/:chatId", getMessages);
router.post("/", sendMessage);

export default router;
