export interface ScamExample {
  id: string;
  label: string;
  category: string;
  summary: string;
  cue: string;
  sampleText: string;
}

export const SCAM_EXAMPLES: ScamExample[] = [
  {
    id: "digital-arrest",
    label: "Digital Arrest",
    category: "Authority Impersonation",
    summary: "Caller claims to be CBI, Mumbai Police, or Customs and demands you stay on a video call without telling family.",
    cue: "Threat of arrest + forced secrecy + transfer to a 'verification' account.",
    sampleText:
      "This is Inspector Verma from Mumbai Crime Branch. A FedEx parcel sent with your Aadhaar has illegal items. Do not disconnect this video call and do not inform your family or we will freeze all bank accounts. Transfer Rs 2,50,000 to the RBI verification account immediately for clearance.",
  },
  {
    id: "fake-kyc",
    label: "Fake KYC SMS",
    category: "Account Freeze Threat",
    summary: "Urgent SMS warning that your SBI or HDFC account will be blocked today unless you tap a shortened link.",
    cue: "Shortened link (bit.ly / tinyurl) + same-day deadline asking for OTP or PAN.",
    sampleText:
      "Dear SBI customer, your YONO KYC has expired today! Your account will be suspended within 2 hours. Update PAN and OTP immediately at http://bit.ly/sbi-kyc-update-now to avoid permanent block.",
  },
  {
    id: "upi-refund",
    label: "UPI Refund Trap",
    category: "Collect Request Phishing",
    summary: "Stranger sends a fake 'receive money' link or collect request and asks for your UPI PIN to credit a refund.",
    cue: "Entering a UPI PIN ALWAYS sends money out — you never need a PIN to receive money.",
    sampleText:
      "Hello sir, I accidentally sent Rs 14,500 to your PhonePe. Accept this collect request from refund-care.verify@okaxis and enter your 4-digit UPI PIN so the refund returns safely.",
  },
  {
    id: "genuine-alert",
    label: "Genuine Bank Alert",
    category: "Reference Example",
    summary: "A normal informational alert from a bank that asks for no links, no OTPs, and no urgent transfers.",
    cue: "Pure information only, with the bank's official toll-free number printed for inquiries.",
    sampleText:
      "Your SBI account XX4821 has been credited with INR 12,450.00 by NEFT on 27-12-26. Available balance is INR 48,920.50. If you did not expect this credit, call SBI toll-free at 1800 1234. Never share your OTP or PIN.",
  },
];
