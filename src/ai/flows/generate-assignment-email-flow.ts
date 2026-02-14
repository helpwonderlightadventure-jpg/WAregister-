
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
    .optional()
    .describe('The deadline date for the work task (e.g., "Month Day, Year").'),
  employeeEmail: z
    .string()
    .email()
    .describe('The email address of the employee to whom the work is assigned.'),
  assignedBy: z.string().describe('The name of the administrator who assigned the task.'),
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

const generateAssignmentEmailFlow = ai.defineFlow(
  {
    name: 'generateAssignmentEmailFlow',
    inputSchema: GenerateAssignmentEmailInputSchema,
    outputSchema: GenerateAssignmentEmailOutputSchema,
  },
  async input => {
    const deadlineLine = input.deadlineDate
      ? `Deadline: ${input.deadlineDate}`
      : `No deadline has been set for this task.`;
      
    // 1. Construct the email content from a template
    const subject = `New Task Assigned: ${input.workTitle}`;
    const body = `A new task has been assigned to you.

Task: ${input.workTitle}
Description: ${input.workDescription}
Assigned by: ${input.assignedBy}
${deadlineLine}

Please review the task details and complete it as required.

Best regards,
Office Management System
`;

    // 2. Send the email using the email service
    await sendEmail({
      to: input.employeeEmail,
      subject: subject,
      html: body.replace(/\n/g, '<br>'), // Convert newlines to breaks for HTML email
    });
    
    // 3. Return the generated content
    return { subject, body };
  }
);
