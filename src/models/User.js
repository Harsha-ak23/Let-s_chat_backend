import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { 
      type: String, 
      required: true, 
      trim: true 
    },
    bio: {
       type: String,
        default: "Hey there! I am using Let's Chat." 
      },
    email: {
      type: String,
      required: true,
      lowercase: true,
      unique: true,
      trim: true,
    },
    mobile: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    avatar: {
      type: String,
      default: "",
    },
    contacts: [
      {
         type: mongoose.Schema.Types.ObjectId, 
         ref: "User" 
        }
      ],
    lastSeen: { 
      type: Date, 
      default: Date.now 
    },
  },
  { timestamps: true }
);


const User = mongoose.model("User", userSchema);

export default User;
