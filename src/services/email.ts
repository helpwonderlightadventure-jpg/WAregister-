'use server';

import sgMail from '@sendgrid/mail';
import { config } from 'dotenv';

config();

if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
} else {
  console.warn('SENDGRID_API_KEY not found. Email sending will be disabled.');
}

type EmailPayload = {
  to: string;
  subject: string;
  html: string;
};

export async function sendEmail({ to, subject, html }: EmailPayload) {
  if (!process.env.SENDGRID_API_KEY) {
    console.error('Cannot send email: SENDGRID_API_KEY is not configured.');
    // In a real app, you might want to throw an error here,
    // but for this context, we'll log and silently fail if the key is missing.
    return;
  }
  
  const msg = {
    to,
    from: 'noreply@officezen.app', // Using a generic 'from' address
    subject,
    html,
  };

  try {
    await sgMail.send(msg);
    console.log(`Email sent to ${to}`);
  } catch (error) {
    console.error('Error sending email:', error);
    // Re-throw the error so the calling flow can handle it
    throw new Error('Failed to send email.');
  }
}
