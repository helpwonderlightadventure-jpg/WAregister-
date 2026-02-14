'use client';

import {
  Sidebar,
  SidebarProvider,
  SidebarInset,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarMenuBadge,
} from '@/components/ui/sidebar';
import { LayoutDashboard, Users, FolderKanban, CalendarDays, Plane, Banknote, Scale } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { Logo } from '@/components/logo';
import { UserNav } from '@/components/user-nav';
import { useFirebase, useCollection, useMemoFirebase, useDoc, setDocumentNonBlocking } from '@/firebase';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { doc, collectionGroup, query, where } from 'firebase/firestore';
import type { User, LeaveRequest } from '@/lib/types';


const navItems = [
  { href: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/admin/employees', icon: Users, label: 'Employees' },
  { href: '/admin/tasks', icon: FolderKanban, label: 'Tasks' },
  { href: '/admin/attendance', icon: CalendarDays, label: 'Attendance' },
  { href: '/admin/leave', icon: Plane, label: 'Leave Requests' },
  { href: '/admin/leave-balances', icon: Scale, label: 'Leave Balances' },
  { href: '/admin/payroll', icon: Banknote, label: 'Payroll' },
];

function AdminPages({ children }: { children: React.ReactNode }) {
  const { firestore } = useFirebase();
  const [canFetchAdminData, setCanFetchAdminData] = useState(false);

  // This useEffect introduces a small delay before fetching admin-wide data.
  // This is a workaround for a potential Firestore race condition where a collection group query
  // might execute before the security rule's `exists()` check can see a very recent
  // write to the `roles_admin` collection, causing a permission error.
  useEffect(() => {
    const timer = setTimeout(() => {
      setCanFetchAdminData(true);
    }, 250); // A small delay is usually sufficient.
    return () => clearTimeout(timer);
  }, []);

  const pendingLeaveRequestsQuery = useMemoFirebase(() => {
    if (!firestore || !canFetchAdminData) return null;
    return query(collectionGroup(firestore, 'leaveRequests'), where('status', '==', 'Pending'));
  }, [firestore, canFetchAdminData]);

  const { data: pendingLeaveRequests } = useCollection<LeaveRequest>(pendingLeaveRequestsQuery);
  const pendingRequestsCount = pendingLeaveRequests?.length ?? 0;
  const pathname = usePathname();

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <Logo />
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            {navItems.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={
                    item.href === '/admin'
                      ? pathname === item.href
                      : pathname.startsWith(item.href)
                  }
                  tooltip={{ children: item.label }}
                >
                  <Link href={item.href}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
                {item.href === '/admin/leave' && pendingRequestsCount > 0 && (
                  <SidebarMenuBadge>{pendingRequestsCount}</SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center justify-between border-b bg-card px-4 lg:px-6">
          <SidebarTrigger />
          <div className="flex items-center gap-4">
            <UserNav />
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading, firestore } = useFirebase();

  const userDocRef = useMemoFirebase(() => (user ? doc(firestore, 'employees', user.uid) : null), [firestore, user]);
  const { data: userData, isLoading: isUserDataLoading } = useDoc<User>(userDocRef);

  const adminRoleDocRef = useMemoFirebase(() => (user ? doc(firestore, 'roles_admin', user.uid) : null), [firestore, user]);
  const { data: adminRole, isLoading: isAdminRoleLoading, hasPendingWrites: isAdminRolePending } = useDoc<{ isAdmin: boolean }>(adminRoleDocRef);

  const isCoreDataLoading = isUserLoading || isUserDataLoading;

  useEffect(() => {
    // Wait for the initial user and profile fetch to complete.
    if (isCoreDataLoading) {
      return;
    }

    // 1. Unauthenticated: Redirect to the admin login page.
    if (!user) {
      if (pathname !== '/admin/login') {
        router.replace('/admin/login');
      }
      return;
    }

    // 2. Inconsistent State: User is authenticated, but their profile document doesn't exist.
    if (!userData) {
      router.replace('/login'); // Redirect to the general login/signup area.
      return;
    }

    // 3. Unauthorized: User's profile is not 'admin'.
    if (userData.role !== 'admin') {
      router.replace('/employee');
      return;
    }

    // At this point, we know the user's profile role is 'admin'.
    // Now we manage the canonical `roles_admin` document.

    // We wait until the check for the admin role doc is complete.
    if (isAdminRoleLoading) {
        return;
    }

    const adminRoleDocExists = adminRole?.isAdmin === true;

    // 4. Self-Healing: If profile is 'admin' but the `roles_admin` doc is missing, create it.
    if (!adminRoleDocExists && !isAdminRolePending && adminRoleDocRef) {
      setDocumentNonBlocking(adminRoleDocRef, { isAdmin: true }, { merge: false });
      // The `useDoc` hook will catch this change and trigger a re-render.
      // We will show a loading state until this write is confirmed.
    }

    // 5. Verified Admin on Login Page: If fully verified, navigate away from login.
    const isAdminFullyVerified = adminRoleDocExists && !isAdminRolePending;
    if (isAdminFullyVerified && pathname === '/admin/login') {
      router.replace('/admin');
    }

  }, [isCoreDataLoading, isAdminRoleLoading, user, userData, adminRole, isAdminRolePending, pathname, router, adminRoleDocRef]);

  const isAdminVerified =
    !isCoreDataLoading &&
    userData?.role === 'admin' &&
    !isAdminRoleLoading &&
    adminRole?.isAdmin === true &&
    !isAdminRolePending;

  // Render the login page without the layout if the user is on it.
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  // Show a loading screen until all core data is loaded AND admin status is fully verified.
  if (!isAdminVerified) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Verifying permissions...</p>
        </div>
      </div>
    );
  }

  // Once verified, render the full layout with its data-fetching children.
  return <AdminPages>{children}</AdminPages>;
}
