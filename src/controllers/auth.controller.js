import User from "../models/User.js";
import { issueOtp, verifyOtp } from "../utils/otp.js";
import { signToken } from "../utils/token.js";


export const registerRequestController = async (req, res)=>{
  try {
    const { name, email, mobile, bio } = req.body;
    if (!name || !email || !mobile) {
      return res
        .status(400)
        .json({ message: "Name, email and mobile are required." });
    }

    const existing = await User.findOne({$or: [{email}, { mobile}]});
    if (existing) {
      return res
        .status(409)
        .json({ message: "Account with this email or mobile already exists, Please Login" });
    }

    const devCode = await issueOtp({
      email: email.toLowerCase(),
      purpose: "register",
      payload: { name, email: email.toLowerCase(), mobile, bio },
    });

    res.json({
      message: `OTP sent to ${email} for registration.`,
      mobile,
      email: email.toLowerCase(),
      // Present only in dev mode so you can test end-to-end.
      devOtp: devCode,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

/** Step 2 of registration: verify OTP, then create the user. **/
export const  registerVerifyController = async (req, res)=>{
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ message: "Email and OTP are required." });
    }

    const payload = await verifyOtp({
      email: email.toLowerCase(),
      purpose: "register",
      code,
    });

    // Guard against a race where someone registered the same identity meanwhile.
    const existing = await User.findOne({ mobile: payload.mobile });
    if (existing) {
      return res
        .status(409)
        .json({ message: "An account with this mobile already exists." });
    }

    const user = await User.create({
      name: payload.name,
      email: payload.email,
      mobile: payload.mobile,
      bio: payload.bio || undefined,
    });

    const token = signToken(user._id);
    res.status(201).json({ token, user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      bio: user.bio,
      avatar: user.avatar
    }
  });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}

/** Step 1 of login: look up the mobile and send an OTP. */
export const loginRequestController = async (req, res)=>{
  try {
    const { mobile } = req.body;
    if (!mobile) {
      return res.status(400).json({ message: "Mobile number is required." });
    }

    const user = await User.findOne({ mobile });
    if (!user) {
      return res
        .status(404)
        .json({ message: "No account found for this mobile number." });
    }

    const devCode = await issueOtp({
      email: user.email,
      purpose: "login",
      payload: {
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        bio: user.bio
      }
    });
    res.json({
      message: `OTP sent to your registered email for login.`,
      mobile,
      email: user.email,
      devOtp: devCode,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

/** Step 2 of login: verify OTP and issue a token. */
export const loginVerifyController = async (req, res)=>{
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ message: "Email and OTP are required." });
    }

    await verifyOtp({ email: email.toLowerCase(), purpose: "login", code });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: "Account not found." });
    }

    const token = signToken(user._id);
    res.json({message: "Login Successfully" ,token, user:{
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      bio: user.bio,
      avatar: user.avatar
    } });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
}
