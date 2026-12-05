export function createTransport(_url?: string) {
  return { sendMail: async () => ({ messageId: "stub" }) };
}
const nodemailer = { createTransport };
export default nodemailer;
