import crypto from "crypto";
import dns from "node:dns/promises";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import Otp from "../models/Otp.js";

const TTL_MINUTES = () => Number(process.env.OTP_TTL_MINUTES || 5);

// Generate a 6-digit numeric code.
export function generateCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}


const sendOtpEmail = async (email, code)=>{
  if (process.env.OTP_MODE === "dev") {
    console.log(`📧 [DEV OTP] ${email} -> ${code}`);
    return;
  }

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    console.warn(
      "SMTP_* env vars are not configured in .env",
    );
    return;
  }

  const from = process.env.MAIL_FROM || `Let's Chat <${process.env.SMTP_USER}>`;
  const ttl = TTL_MINUTES();

  const transporter = await buildTransporter();
  await transporter.sendMail({
    from,
    to: email,
    subject: "Your Let's Chat verification code",
    text: `Your Let's Chat verification code is ${code}. It expires in ${ttl} minutes.`,
    html: `
      <div style="font-family:sans-serif;max-width:420px;margin:auto">
        <h2 style="color:#059669">Let's Chat</h2>
        <p>Your verification code is:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p>
        <p style="color:#64748b">This code expires in ${ttl} minutes. If you didn't
        request it, you can ignore this email.</p>
      </div>`,
  });
}


export const issueOtp = async ({ email, purpose, payload })=>{
  const code = generateCode();
  const codeHash = await bcrypt.hash(code, 10);
  const expiresAt = new Date(Date.now() + TTL_MINUTES() * 60 * 1000);

  // Only one active OTP per mobile number + purpose.
  await Otp.deleteMany({ email, purpose });
  await Otp.create({
   email,
    purpose,
    codeHash,
    payload,
    expiresAt,
  });

  await sendOtpEmail(email, code);

  return process.env.OTP_MODE === "dev" ? code : null;
}


const buildTransporter = async ()=>{
  const host = process.env.SMTP_HOST;
  const secure = process.env.SMTP_SECURE === "true"; // true for 465, false for 587

  let connectHost = host;
    const { address } = await dns.lookup(host, { family: 4 });
    connectHost = address;
  

  return nodemailer.createTransport({
    host: connectHost,
    port: Number(process.env.SMTP_PORT || 587),
    secure,
    requireTLS: !secure, // upgrade via STARTTLS on port 587
    tls: { servername: host }, // validate cert against the real hostname
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 12000, // fail fast instead of hanging
    greetingTimeout: 12000,
  });
}





export const verifyOtp = async ({ email, purpose, code })=>{
  const record = await Otp.findOne({ email, purpose });
  if (!record) {
    throw new Error("No OTP requested, or it has expired. Please try again.");
  }
  if (record.expiresAt.getTime() < Date.now()) {
    await record.deleteOne();
    throw new Error("OTP expired. Please request a new one.");
  }
  if (record.attempts >= 5) {
    await record.deleteOne();
    throw new Error("Too many attempts. Please request a new OTP.");
  }

  const ok = await bcrypt.compare(String(code), record.codeHash);
  if (!ok) {
    record.attempts += 1;
    await record.save();
    throw new Error("Incorrect OTP.");
  }

  // Consume it.
  const payload = record.payload;
  await record.deleteOne();
  return payload || {};
}
