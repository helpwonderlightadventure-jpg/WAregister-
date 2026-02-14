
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
import { useFirebase, useCollection, useMemoFirebase, useDoc } from '@/firebase';
import { useEffect } from 'react';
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

function AdminPages({ children, userData }: { children: React.ReactNode; userData: User | null }) {
  const { firestore } = useFirebase();
  const pathname = usePathname();

  const pendingLeaveRequestsQuery = useMemoFirebase(() => {
    // Only create the query if firestore is available and the user is confirmed to be an admin.
    if (!firestore || userData?.role !== 'admin') {
      return null;
    }
    return query(collectionGroup(firestore, 'leaveRequests'), where('status', '==', 'Pending'));
  }, [firestore, userData]);

  const { data: pendingLeaveRequests } = useCollection<LeaveRequest>(pendingLeaveRequestsQuery);
  const pendingRequestsCount = pendingLeaveRequests?.length ?? 0;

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
  const { data: userData, isLoading: isUserDataLoading, hasPendingWrites } = useDoc<User>(userDocRef);

  const isDataLoading = isUserLoading || isUserDataLoading || hasPendingWrites;

  useEffect(() => {
    // Return early if data is still loading to avoid premature redirection.
    if (isDataLoading) return;

    // If there's no authenticated user, redirect to the main admin login.
    if (!user) {
      if (pathname !== '/admin/login') {
        router.replace('/admin/login');
      }
      return;
    }

    // If there is a user, but their data doesn't exist in Firestore (inconsistent state).
    if (!userData) {
      // Forcing a re-check or redirecting to a safe page.
      router.replace('/login');
      return;
    }

    // If the user is not an admin, they should not be in the admin section.
    if (userData.role !== 'admin') {
      router.replace('/employee');
      return;
    }
    
    // If the user IS an admin and tries to access the admin login page, redirect them to the dashboard.
    if (userData.role === 'admin' && pathname === '/admin/login') {
        router.replace('/admin');
    }

  }, [isDataLoading, user, userData, pathname, router]);

  if (isDataLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Verifying permissions...</p>
        </div>
      </div>
    );
  }
  
  // Special case: render the login page without the admin sidebar.
  if (pathname === '/admin/login') {
      return <>{children}</>;
  }

  // If data is loaded and the user is confirmed to be a non-admin, show a redirecting state.
  if (userData?.role !== 'admin') {
     return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Redirecting...</p>
        </div>
      </div>
    );
  }

  // Only render the full admin layout if all checks pass and we have user data.
  return <AdminPages userData={userData}>{children}</AdminPages>;
}
