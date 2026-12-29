import { Router } from "express";
import { protect } from "../middleware/auth.js";
import {
  getMe,
  updateProfile,
  addContact,
  searchUsers,
} from "../controllers/user.controller.js";

const router = Router();

router.use(protect);

router.get("/me", getMe);
router.put("/me", updateProfile);
router.post("/contacts", addContact);
router.get("/search", searchUsers);

export default router;
