"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { useFirebase } from "@/firebase";
import { doc, getDoc } from "firebase/firestore";
import type { User } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const { user, isUserLoading, firestore } = useFirebase();

  useEffect(() => {
    if (!isUserLoading && user) {
      const userDocRef = doc(firestore, "employees", user.uid);
      getDoc(userDocRef).then((docSnap) => {
        if (docSnap.exists()) {
          const userData = docSnap.data() as User;
          if (userData.role === "admin") {
            router.replace("/admin");
          } else {
            router.replace("/employee");
          }
        } else {
          // Handle case where user exists in Auth but not in Firestore
          router.replace("/login");
        }
      });
    }
  }, [user, isUserLoading, router, firestore]);

  if (isUserLoading || user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 max-w-screen-2xl items-center justify-between">
          <Logo />
          <nav className="flex items-center gap-2">
            <Button variant="ghost" asChild>
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Sign Up</Link>
            </Button>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <section className="py-12 sm:py-20 md:py-28 lg:py-32">
            <div className="container grid max-w-5xl items-center gap-8 px-4 md:grid-cols-2">
                <div className="space-y-6">
                    <h1 className="text-4xl font-headline font-bold tracking-tighter sm:text-5xl md:text-6xl">
                    Welcome to <span className="text-primary">OfficeZen</span>
                    </h1>
                    <p className="text-lg text-muted-foreground">
                    Your all-in-one solution for modern office management. Streamline tasks, manage employees, and boost productivity effortlessly.
                    </p>
                    <div className="flex gap-4">
                    <Button size="lg" asChild>
                        <Link href="/signup">Get Started Free</Link>
                    </Button>
                    </div>
                </div>
                <div className="flex justify-center">
                    <Image
                    src="https://picsum.photos/seed/office-hero/600/500"
                    alt="A modern office environment with people collaborating"
                    width={600}
                    height={500}
                    className="rounded-xl shadow-2xl"
                    data-ai-hint="modern office collaboration"
                    />
                </div>
            </div>
        </section>
      </main>
      <footer className="border-t bg-card">
          <div className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
              © {new Date().getFullYear()} OfficeZen. All Rights Reserved.
          </div>
      </footer>
    </div>
  );
}
