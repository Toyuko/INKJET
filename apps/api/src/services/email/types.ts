export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Optional; Workers HTTP providers may omit binary attachments on free tier. */
  attachments?: { filename: string; content: Buffer }[];
};

export type EmailSendResult = {
  ok: boolean;
  provider: string;
  /** Provider message id when available — never a verification token. */
  id?: string;
  error?: string;
};

export type EmailProvider = {
  name: string;
  send: (message: EmailMessage) => Promise<EmailSendResult>;
};
