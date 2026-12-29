import mongoose from "mongoose";

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["register", "login"],
      required: true,
    },
    codeHash: {
      type: String,
      required: true,
    },
    payload: {
      name: String,
      email: String,
      mobile: String,
      bio: String,
    },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("Otp", otpSchema);
