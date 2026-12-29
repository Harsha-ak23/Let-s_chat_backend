import { Router } from "express";
import { protect } from "../middleware/auth.js";
import {
  getChats,
  accessDirectChat,
  createGroup,
  addMember,
  removeMember,
  leaveGroup,
} from "../controllers/chat.controller.js";

const router = Router();

router.use(protect);

router.get("/", getChats);
router.post("/direct", accessDirectChat);
router.post("/group", createGroup);
router.put("/group/add", addMember);
router.put("/group/remove", removeMember);
router.put("/group/leave", leaveGroup);

export default router;
