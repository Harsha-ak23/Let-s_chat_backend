import { Router } from "express";
import {registerRequestController, registerVerifyController, loginRequestController, loginVerifyController} from "../controllers/auth.controller.js";

const router = Router();

router.post("/register/request", registerRequestController);
router.post("/register/verify", registerVerifyController);
router.post("/login/request", loginRequestController);
router.post("/login/verify", loginVerifyController);

export default router;
