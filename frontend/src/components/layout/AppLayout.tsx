import { ReactNode } from 'react';
import Sidebar from './Sidebar';
import { useAuthContext } from '@/lib/auth';
import { Clock, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AppLayoutProps {
  children: ReactNode;
}

const AppLayout = ({ children }: AppLayoutProps) => {
  const { user, signOut } = useAuthContext();
  const isPending = user && !user.is_admin && !user.is_approved;

  return (
    <div className="min-h-screen bg-[#f2f3f7] dark:bg-[#08070a] text-foreground relative overflow-x-hidden md:p-3 transition-colors duration-300">
      {/* Ambient Smoky Mauve-Plum Glow */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none">
        <div className="absolute -top-40 left-1/4 w-[540px] h-[540px] rounded-full bg-[#c8a8ce]/[0.14] dark:bg-[#c8a8ce]/[0.07] blur-[140px]" />
        <div className="absolute -bottom-40 right-1/5 w-[520px] h-[520px] rounded-full bg-[#9e78a6]/[0.14] dark:bg-[#9e78a6]/[0.08] blur-[140px]" />
      </div>

      {/* Pending Approval Overlay */}
      {isPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 dark:bg-black/75 backdrop-blur-md">
          <div className="glass-card max-w-md w-full mx-4 p-8 rounded-2xl text-center space-y-4 shadow-2xl border border-[#8f6b97]/30 dark:border-[#c8a8ce]/25 animate-in fade-in zoom-in duration-300">
            <div className="mauve-icon-box w-16 h-16 rounded-2xl mx-auto mb-6 shadow-[0_0_28px_rgba(200,168,206,0.18)]">
              <Clock className="w-8 h-8 text-[#6b4675] dark:text-[#dfc4e5]" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">Account Pending</h2>
            <p className="text-muted-foreground leading-relaxed">
              Your account is currently under review. Our team will verify your details within <strong className="text-foreground">24 hours</strong>.
            </p>
            <p className="text-sm text-[#6b4675] dark:text-[#d4b8db] mt-4 mb-6">
              You'll gain full access to the dashboard once approved.
            </p>
            <div className="pt-4 border-t border-zinc-200 dark:border-white/10">
              <Button variant="ghost" className="w-full text-muted-foreground hover:text-foreground rounded-full" onClick={signOut}>
                <LogOut className="w-4 h-4 mr-2" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Framed Workspace Shell with 30% opacity grey background */}
      <div
        className={`relative z-10 flex min-h-screen md:min-h-[calc(100vh-1.5rem)] md:rounded-[26px] border border-zinc-200/90 dark:border-white/[0.12] bg-zinc-200/45 dark:bg-[#2a2a30]/30 shadow-[0_20px_60px_rgba(15,23,42,0.08)] dark:shadow-[0_28px_90px_rgba(0,0,0,0.85)] overflow-hidden transition-all duration-500 ${isPending ? 'blur-sm pointer-events-none select-none opacity-50' : ''}`}
      >
        <Sidebar />
        <main className="flex-1 min-w-0 flex flex-col bg-gradient-to-b from-white/75 via-zinc-50/75 to-zinc-100/75 dark:from-[#303036]/30 dark:via-[#27272c]/30 dark:to-[#1f1f24]/30 transition-colors duration-300">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
