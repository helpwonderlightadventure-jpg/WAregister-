'use server';
/**
 * @fileOverview A Genkit flow for generating and sending a professional email notification when a new work task is assigned to an employee.
 *
 * - generateAssignmentEmail - A function that generates and sends an email notification for a new work assignment.
 * - GenerateAssignmentEmailInput - The input type for the generateAssignmentEmail function.
 * - GenerateAssignmentEmailOutput - The return type for the generateAssignmentEmail function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { sendEmail } from '@/services/email';

const GenerateAssignmentEmailInputSchema = z.object({
  workTitle: z.string().describe('The title of the assigned work task.'),
  workDescription: z
    .string()
    .describe('A detailed description of the work task.'),
  deadlineDate: z
    .string()
    .describe('The deadline date for the work task (e.g., "YYYY-MM-DD").'),
  employeeEmail: z
    .string()
    .email()
    .describe('The email address of the employee to whom the work is assigned.'),
  employeeId: z.string().describe('The unique identifier of the employee.'),
});
export type GenerateAssignmentEmailInput = z.infer<
  typeof GenerateAssignmentEmailInputSchema
>;

const GenerateAssignmentEmailOutputSchema = z.object({
  subject: z.string().describe('The subject line of the email.'),
  body: z.string().describe('The main body content of the email.'),
});
export type GenerateAssignmentEmailOutput = z.infer<
  typeof GenerateAssignmentEmailOutputSchema
>;

export async function generateAssignmentEmail(
  input: GenerateAssignmentEmailInput
): Promise<GenerateAssignmentEmailOutput> {
  return generateAssignmentEmailFlow(input);
}

const generateAssignmentEmailPrompt = ai.definePrompt({
  name: 'generateAssignmentEmailPrompt',
  input: {schema: GenerateAssignmentEmailInputSchema},
  output: {schema: GenerateAssignmentEmailOutputSchema},
  prompt: `You are an automated email generator for an office management system.
Your task is to create a clear, professional, and informative email to an employee regarding a new work assignment.

The email should be from the "Office Management System" and addressed to the employee.
It must include the work title, its description, and the deadline.

Here are the details for the assignment:
Work Title: {{{workTitle}}}
Work Description: {{{workDescription}}}
Deadline Date: {{{deadlineDate}}}
Employee ID: {{{employeeId}}}

Please generate only the email subject and body in JSON format.

Example Output:
{
  "subject": "New Work Assignment: [Work Title]",
  "body": "Dear Employee,\\nThis email is to inform you about a new work assignment.\\n\\nWork Title: [Work Title]\\nDescription: [Work Description]\\nDeadline: [Deadline Date]\\n\\nPlease ensure to complete this task by the deadline.\\n\\nBest regards,\\nOffice Management System"
}
`,
});

const generateAssignmentEmailFlow = ai.defineFlow(
  {
    name: 'generateAssignmentEmailFlow',
    inputSchema: GenerateAssignmentEmailInputSchema,
    outputSchema: GenerateAssignmentEmailOutputSchema,
  },
  async input => {
    // 1. Generate the email content
    const {output} = await generateAssignmentEmailPrompt(input);
    if (!output) {
      throw new Error('Failed to generate email content.');
    }

    // 2. Send the email using the new service
    await sendEmail({
      to: input.employeeEmail,
      subject: output.subject,
      html: output.body.replace(/\n/g, '<br>'), // Convert newlines to breaks for HTML email
    });
    
    // 3. Return the generated content (as before)
    return output;
  }
);
