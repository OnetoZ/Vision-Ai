import { useState } from 'react';
import { Bell, Shield, Database, Palette, User, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import AppLayout from '@/components/layout/AppLayout';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useAuthContext } from '@/lib/auth';
import { fetchApi } from '@/lib/api';
import { toast } from 'sonner';

const Settings = () => {
  const { user, updateUser } = useAuthContext();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [brandName, setBrandName] = useState(user?.brand_name || '');
  const [websiteUrl, setWebsiteUrl] = useState(user?.website_url || '');
  const [saving, setSaving] = useState(false);

  const { data: health, isFetching, refetch } = useQuery({
    queryKey: ['api-health'],
    queryFn: () => fetchApi('/health'),
  });

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await fetchApi('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          brand_name: brandName,
          website_url: websiteUrl,
        }),
      });
      updateUser({
        full_name: fullName,
        brand_name: brandName,
        website_url: websiteUrl,
      });
      toast.success('Profile updated successfully!');
    } catch (err: unknown) {
      toast.error((err as Error).message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const integrations = health?.integrations || {};

  return (
    <AppLayout>
      <Header
        title="Settings"
        subtitle="Configure your VisionAI profile and check live API integration health"
      />
      <div className="p-6 space-y-6 max-w-4xl">
        {/* Profile Settings */}
        <div className="glass-card rounded-xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-primary/20 text-primary">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Profile Settings</h3>
              <p className="text-sm text-muted-foreground">Manage your account information</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Full Name</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} className="bg-secondary" />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={user?.email || ''} className="bg-secondary" disabled />
            </div>
            <div className="space-y-2">
              <Label>Company / Brand Name</Label>
              <Input value={brandName} onChange={(e) => setBrandName(e.target.value)} className="bg-secondary" />
            </div>
            <div className="space-y-2">
              <Label>Website URL</Label>
              <Input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} className="bg-secondary" />
            </div>
          </div>
          <Button onClick={handleSaveProfile} disabled={saving} className="mt-4 bg-gradient-to-r from-primary to-accent text-primary-foreground font-semibold hover:opacity-90">
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>

        {/* Live API Integrations Status */}
        <div className="glass-card rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/20 text-primary">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Live Backend API Integrations</h3>
                <p className="text-sm text-muted-foreground">Real-time status reported by FastAPI backend (.env)</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching} className="gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Check Status
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: 'Gemini AI Engine', ok: integrations.gemini_configured },
              { label: 'Firecrawl Scraper', ok: integrations.firecrawl_configured },
              { label: 'PageSpeed Insights', ok: integrations.pagespeed_configured },
            ].map((item) => (
              <div
                key={item.label}
                className={`p-4 rounded-lg border ${item.ok ? 'bg-success/10 border-success/30' : 'bg-secondary/40 border-border'}`}
              >
                <p className="text-xs font-semibold text-foreground mb-1">{item.label}</p>
                <p className={`text-xs flex items-center gap-1.5 ${item.ok ? 'text-success' : 'text-muted-foreground'}`}>
                  {item.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  {item.ok ? 'Configured' : 'Not configured'}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Notification Settings */}
        <div className="glass-card rounded-xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-primary/20 text-primary">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Notifications</h3>
              <p className="text-sm text-muted-foreground">Configure alert preferences</p>
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Price Change Alerts</p>
                <p className="text-sm text-muted-foreground">Get notified when competitors change pricing</p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">New Content Alerts</p>
                <p className="text-sm text-muted-foreground">Notify when competitors publish new content</p>
              </div>
              <Switch defaultChecked />
            </div>
          </div>
        </div>

        {/* Appearance */}
        <div className="glass-card rounded-xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-primary/20 text-primary">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Appearance</h3>
              <p className="text-sm text-muted-foreground">Customize the look and feel</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Dark Mode</p>
              <p className="text-sm text-muted-foreground">Use dark theme across the application</p>
            </div>
            <Switch defaultChecked />
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default Settings;
