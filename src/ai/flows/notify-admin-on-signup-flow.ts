'use server';
/**
 * @fileOverview A Genkit flow for notifying an administrator when a new employee signs up.
 *
 * - notifyAdminOnSignup - A function that generates and sends an email notification to the admin.
 * - NotifyAdminOnSignupInput - The input type for the notifyAdminOnSignup function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { sendEmail } from '@/services/email';

const NotifyAdminOnSignupInputSchema = z.object({
  newUserEmail: z.string().email().describe('The email address of the new employee who just signed up.'),
});
export type NotifyAdminOnSignupInput = z.infer<typeof NotifyAdminOnSignupInputSchema>;

const EmailContentSchema = z.object({
    subject: z.string().describe('The subject line of the email.'),
    body: z.string().describe('The main body content of the email.'),
});

export async function notifyAdminOnSignup(input: NotifyAdminOnSignupInput): Promise<void> {
  await notifyAdminOnSignupFlow(input);
}

const notifyAdminPrompt = ai.definePrompt({
    name: 'notifyAdminOnSignupPrompt',
    input: { schema: NotifyAdminOnSignupInputSchema },
    output: { schema: EmailContentSchema },
    prompt: `You are an automated email generator for an office management system.
Your task is to create a simple notification email to an admin about a new employee signup.

The email should be from the "Office Management System".
It must state that a new employee has signed up and include their email address.

New Employee Email: {{{newUserEmail}}}

Please generate only the email subject and body in JSON format.
Example:
{
    "subject": "New Employee Signup",
    "body": "A new employee has signed up with the email: {{{newUserEmail}}}"
}
`
});


const notifyAdminOnSignupFlow = ai.defineFlow(
  {
    name: 'notifyAdminOnSignupFlow',
    inputSchema: NotifyAdminOnSignupInputSchema,
    outputSchema: z.void(),
  },
  async (input) => {
    // 1. Generate the email content
    const {output} = await notifyAdminPrompt(input);
    if (!output) {
      throw new Error('Failed to generate admin notification email content.');
    }

    // 2. Send the email to the admin
    await sendEmail({
      to: 'helpwonderlightadventure@gmail.com', // Admin's email address
      subject: output.subject,
      html: output.body.replace(/\n/g, '<br>'), // Convert newlines to breaks
    });
  }
);
