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

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading, firestore } = useFirebase();

  // Get employee profile data
  const userDocRef = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return doc(firestore, 'employees', user.uid);
  }, [firestore, user]);
  const { data: userData, isLoading: isUserDataLoading } = useDoc<User>(userDocRef);

  // Get admin role data from the sentinel collection
  const adminRoleDocRef = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return doc(firestore, 'roles_admin', user.uid);
  }, [firestore, user]);
  const { data: adminRole, isLoading: isAdminRoleLoading, hasPendingWrites: isAdminRolePending } = useDoc<{ isAdmin: boolean }>(adminRoleDocRef);

  // Combine loading states and derive admin status
  const isLoading = isUserLoading || isUserDataLoading || isAdminRoleLoading;
  const isProfileAdmin = userData?.role === 'admin';
  const hasAdminDoc = adminRole?.isAdmin === true;
  // A user is only truly verified if their profile says they are an admin,
  // the roles_admin doc exists and confirms it, and there are no pending writes.
  const isAdminVerified = isProfileAdmin && hasAdminDoc && !isAdminRolePending;
  
  // Self-healing and redirection logic
  useEffect(() => {
    if (isLoading) {
      return; // Wait until all initial data is loaded to prevent premature redirects
    }

    // 1. Unauthenticated users are redirected to login
    if (!user) {
      if (pathname !== '/admin/login') {
        router.replace('/admin/login');
      }
      return;
    }

    // 2. Authenticated, but inconsistent data (e.g., no user profile)
    if (!userData) {
      router.replace('/login'); // Or a dedicated error/setup page
      return;
    }

    const isUserAnAdminInProfile = userData.role === 'admin';

    // 3. Authenticated, but not an admin based on their employee profile
    if (!isUserAnAdminInProfile) {
      router.replace('/employee');
      return;
    }
    
    // At this point, we know the user's profile role is 'admin'.
    const adminRoleDocExists = adminRole?.isAdmin === true;
    
    // 4. Self-healing: If profile is admin but the `roles_admin` doc is missing, and no write is pending, create it.
    if (isUserAnAdminInProfile && !adminRoleDocExists && adminRoleDocRef && !isAdminRolePending) {
      setDocumentNonBlocking(adminRoleDocRef, { isAdmin: true }, { merge: false });
    }
    
    // A user is only truly verified if the role doc exists AND has no pending writes on the client.
    const isNowAdminVerified = isUserAnAdminInProfile && adminRoleDocExists && !isAdminRolePending;

    // 5. If fully verified as admin, redirect away from the login page to the dashboard.
    if (isNowAdminVerified && pathname === '/admin/login') {
      router.replace('/admin');
    }

  }, [
    isLoading,
    user, 
    userData, 
    adminRole,
    isAdminRolePending,
    adminRoleDocRef, 
    pathname, 
    router,
  ]);

  const pendingLeaveRequestsQuery = useMemoFirebase(() => {
    // Crucially, this query is only created when the user is fully verified as an admin.
    if (!firestore || !isAdminVerified) return null;
    return query(collectionGroup(firestore, 'leaveRequests'), where('status', '==', 'Pending'));
  }, [firestore, isAdminVerified]);
  const { data: pendingLeaveRequests } = useCollection<LeaveRequest>(pendingLeaveRequestsQuery);
  const pendingRequestsCount = pendingLeaveRequests?.length ?? 0;

  if (pathname === '/admin/login') {
    return <>{children}</>;
  }
  
  // Keep showing the loading spinner until all permissions are fully verified.
  if (isLoading || !isAdminVerified) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Verifying permissions...</p>
        </div>
      </div>
    );
  }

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
  );
}
