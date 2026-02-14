
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFirebase, initiateEmailSignUp, setDocumentNonBlocking } from "@/firebase";
import { doc } from "firebase/firestore";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { User } from "@/lib/types";
import { notifyAdminOnSignup } from "@/ai/flows/notify-admin-on-signup-flow";

const formSchema = z.object({
  email: z.string().email({ message: "Invalid email address." }),
  password: z.string().min(6, { message: "Password must be at least 6 characters." }),
});

export default function SignupPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const { firestore, auth } = useFirebase();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      const userCredential = await initiateEmailSignUp(auth, values.email, values.password);
      const user = userCredential.user;

      const userDocRef = doc(firestore, "employees", user.uid);
      
      const emailPrefix = values.email.split('@')[0].replace(/[._-]/g, ' ');

      const userRole = values.email.toLowerCase() === 'wonderlightadventure@gmail.com' ? 'admin' : 'employee';
      
      // If the user is an admin, create a corresponding document in the 'roles_admin' collection.
      // This is crucial for the security rules that check for admin privileges.
      if (userRole === 'admin') {
        const adminRoleRef = doc(firestore, "roles_admin", user.uid);
        await setDocumentNonBlocking(adminRoleRef, { isAdmin: true }, { merge: false });
      }

      const newUserData: User = {
          uid: user.uid,
          id: user.uid,
          employeeId: user.uid, // Using UID as a default unique employee ID
          fullName: emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1), 
          email: values.email,
          role: userRole,
          jobTitle: userRole === 'admin' ? 'Administrator' : 'New Employee',
          contact: '',
          avatar: `avatar-${Math.floor(Math.random() * 7) + 1}`,
          hireDate: new Date().toISOString(),
          dateCreated: new Date().toISOString(),
          lastUpdated: new Date().toISOString(),
      };

      await setDocumentNonBlocking(userDocRef, newUserData, { merge: false });

      // Notify admin about the new signup
      if (userRole === 'employee') {
        try {
          await notifyAdminOnSignup({ newUserEmail: values.email });
        } catch (notificationError) {
          // Log the error but don't block the user. The signup was successful.
          console.error("Failed to send admin notification email:", notificationError);
        }
      }

      toast({
        title: "Signup Successful",
        description: "Your account has been created. Please log in.",
      });
      router.push("/login");

    } catch (error: any) {
      let errorMessage = "An unexpected error occurred during signup.";
      if (error.code === 'auth/email-already-in-use') {
          errorMessage = "This email address is already in use by another account.";
      } else if (error.code === 'auth/weak-password') {
          errorMessage = "The password is too weak. Please choose a stronger password.";
      } else if (error.message) {
          errorMessage = error.message;
      }
      
      toast({
        variant: "destructive",
        title: "Signup Failed",
        description: errorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl font-headline">Create an Account</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input placeholder="name@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? "Creating account..." : "Sign Up"}
            </Button>
          </form>
        </Form>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
