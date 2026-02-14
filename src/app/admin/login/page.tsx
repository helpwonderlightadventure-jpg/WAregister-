
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useFirebase, initiateEmailSignIn } from "@/firebase";
import { doc, getDoc } from "firebase/firestore";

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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@/lib/types";
import { Logo } from "@/components/logo";

const formSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email." }),
  password: z.string().min(1, { message: "Password is required." }),
});

export default function AdminLoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const { auth, user, isUserLoading, firestore } = useFirebase();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    if (!isUserLoading && user) {
      const userDocRef = doc(firestore, "employees", user.uid);
      getDoc(userDocRef).then((docSnap) => {
        if (docSnap.exists()) {
          const userData = docSnap.data() as User;
          if (userData.role === "admin") {
            router.replace("/admin");
          } else {
            // User is not an admin, sign them out and show an error.
            auth.signOut();
            toast({
              variant: "destructive",
              title: "Access Denied",
              description: "You do not have administrative privileges. Please use the employee login page.",
            });
          }
        } else {
           // User exists in auth, but not in firestore. This is an inconsistent state.
           auth.signOut();
           toast({
            variant: "destructive",
            title: "Account Error",
            description: "Your user account data could not be found. Please sign up again.",
          });
        }
      });
    }
  }, [user, isUserLoading, router, toast, auth, firestore]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      await initiateEmailSignIn(auth, values.email, values.password);
      // The useEffect hook will handle redirection on success.
    } catch (error: any) {
       setIsLoading(false);
       let description = "An unexpected error occurred. Please try again.";

       // The `auth/invalid-credential` error code covers both "user not found" and "wrong password".
       // We provide a helpful message that covers both cases without a risky database query.
       if (error.code === 'auth/invalid-credential') {
           description = "Invalid credentials. Please check your email and password. If you are the administrator and have not created an account, please do so on the main signup page first.";
       } else {
           description = error.message || description;
       }
       
       toast({
        variant: "destructive",
        title: "Login Failed",
        description: description,
      });
    }
  }

  if (isUserLoading || (!isUserLoading && user)) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Verifying credentials...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
            <Logo className="text-2xl"/>
        </div>
        <Card>
            <CardHeader className="text-center">
                <CardTitle className="text-2xl font-headline">Admin Login</CardTitle>
                <CardDescription>Enter your administrator credentials to access the dashboard.</CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                            <Input placeholder="admin@example.com" {...field} />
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
                    {isLoading ? "Signing in..." : "Sign In"}
                    </Button>
                </form>
                </Form>
                 <p className="mt-6 text-center text-sm text-muted-foreground">
                    Not an admin?{" "}
                    <Link href="/login" className="font-medium text-primary hover:underline">
                        Go to employee login
                    </Link>
                </p>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
