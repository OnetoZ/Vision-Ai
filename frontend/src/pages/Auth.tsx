import { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Mail, Lock, User, Users, Loader2, Phone, Briefcase, Globe, Target, ArrowRight, ArrowLeft } from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { useAuthContext } from '@/lib/auth';
import ThemeToggle from '@/components/ThemeToggle';

const ALLOWED_REDIRECT_PREFIXES = [
  '/dashboard',
  '/competitors',
  '/pricing',
  '/content',
  '/seo',
  '/gap-finder',
  '/products',
  '/insights',
  '/reports',
  '/maintenance',
  '/settings',
];

const getSafeRedirectPath = (rawNext: string | null): string => {
  if (!rawNext) return '/dashboard';
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes(':') || trimmed.includes('\\')) {
    return '/dashboard';
  }
  const pathOnly = trimmed.split('?')[0];
  return ALLOWED_REDIRECT_PREFIXES.some((prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`))
    ? trimmed
    : '/dashboard';
};

const Auth = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const safeNextPath = getSafeRedirectPath(searchParams.get('next'));
  const prefillEmail = searchParams.get('email')?.trim() || '';
  const { signIn } = useAuthContext();
  const [isLoading, setIsLoading] = useState(false);

  // Sign In state
  const [signInEmail, setSignInEmail] = useState(prefillEmail);
  const [signInPassword, setSignInPassword] = useState('');

  // Sign Up state (Multi-step)
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [brandName, setBrandName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [industry, setIndustry] = useState('');
  const [targetAudience, setTargetAudience] = useState('');

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setStep((s) => Math.min(s + 1, 4));
  };

  const handlePrevStep = () => {
    setStep((s) => Math.max(s - 1, 1));
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    setIsLoading(true);
    try {
      const response = await fetchApi('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          full_name: fullName,
          mobile_number: mobileNumber,
          brand_name: brandName,
          website_url: websiteUrl,
          industry,
          target_audience: targetAudience,
        }),
      });

      if (response.access_token) {
        signIn(response.access_token, response.user);
        toast.success('Account created! Welcome to VisionAI.');
        navigate(safeNextPath);
      } else {
        toast.success(response.message || 'Registration successful. Your account is pending admin approval.');
        setEmail('');
        setPassword('');
        setFullName('');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create account');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: any) => {
    setIsLoading(true);
    try {
      const response = await fetchApi('/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          credential: credentialResponse.credential,
        }),
      });

      if (response.access_token) {
        signIn(response.access_token, response.user);
        toast.success('Welcome back!');
        navigate(safeNextPath);
      }
    } catch (error: any) {
      toast.error(error.message || 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetchApi('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: signInEmail,
          password: signInPassword,
        }),
      });

      signIn(response.access_token, response.user);
      toast.success('Welcome back!');
      navigate(safeNextPath);
    } catch (error: any) {
      toast.error(error.message || 'Failed to sign in');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f3f7] dark:bg-[#08070a] text-foreground flex items-center justify-center p-4 relative overflow-hidden transition-colors duration-300">
      <div className="pointer-events-none absolute inset-0 bg-zinc-200/40 dark:bg-[#2a2a30]/30" />
      {/* Theme Toggle */}
      <div className="absolute top-5 right-5 z-20">
        <ThemeToggle variant="pill" />
      </div>
      {/* Ambient Smoky Mauve-Plum Glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
        <div className="absolute -top-32 left-1/3 w-[520px] h-[520px] rounded-full bg-[#c8a8ce]/[0.18] dark:bg-[#c8a8ce]/[0.1] blur-[140px]" />
        <div className="absolute -bottom-32 right-1/4 w-[480px] h-[480px] rounded-full bg-[#9e78a6]/[0.16] dark:bg-[#9e78a6]/[0.11] blur-[140px]" />
      </div>

      <Card className="w-full max-w-md glass-card border-zinc-200/90 dark:border-white/[0.1] rounded-3xl relative z-10 transition-all duration-300 shadow-[0_24px_60px_rgba(15,23,42,0.12)] dark:shadow-[0_24px_80px_rgba(0,0,0,0.9)] overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_at_top,rgba(160,112,172,0.18)_0%,transparent_72%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(200,168,206,0.22)_0%,transparent_72%)]" />
        <CardHeader className="text-center space-y-3 relative z-10 pb-4">
          <div className="mx-auto">
            <span className="mauve-pill text-[10px]">Workspace Access</span>
          </div>
          <div>
            <CardTitle className="text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">Vision<span className="text-[#7c5286] dark:text-[#c8a8ce]">AI</span></CardTitle>
            <CardDescription className="text-zinc-600 dark:text-zinc-400 mt-1.5">
              Competitive Intelligence Platform for Web Agencies
            </CardDescription>
          </div>
        </CardHeader>

        <Tabs defaultValue="signin" className="w-full relative z-10">
          <TabsList className="grid w-full grid-cols-2 mx-4 rounded-full bg-zinc-100 dark:bg-[#0b0a0e] border border-zinc-200 dark:border-white/[0.09] p-1" style={{ width: 'calc(100% - 32px)' }}>
            <TabsTrigger value="signin" className="rounded-full data-[state=active]:bg-[#7c5286] data-[state=active]:text-white dark:data-[state=active]:bg-[#c8a8ce] dark:data-[state=active]:text-[#120d15] data-[state=active]:font-semibold">Sign In</TabsTrigger>
            <TabsTrigger value="signup" className="rounded-full data-[state=active]:bg-[#7c5286] data-[state=active]:text-white dark:data-[state=active]:bg-[#c8a8ce] dark:data-[state=active]:text-[#120d15] data-[state=active]:font-semibold">Sign Up</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            <form onSubmit={handleSignIn}>
              <CardContent className="space-y-4 pt-5">
                <div className="space-y-2">
                  <Label htmlFor="signin-email" className="text-zinc-700 dark:text-zinc-300 text-xs">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <Input
                      id="signin-email"
                      type="email"
                      placeholder="you@example.com"
                      value={signInEmail}
                      onChange={(e) => setSignInEmail(e.target.value)}
                      className="pl-10 rounded-xl bg-zinc-50 dark:bg-[#0b0a0e] border-zinc-300 dark:border-white/[0.1] focus:border-[#8f6b97]/60 dark:focus:border-[#c8a8ce]/50"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="signin-password" className="text-zinc-700 dark:text-zinc-300 text-xs">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <Input
                      id="signin-password"
                      type="password"
                      placeholder="••••••••"
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      className="pl-10 rounded-xl bg-zinc-50 dark:bg-[#0b0a0e] border-zinc-300 dark:border-white/[0.1] focus:border-[#8f6b97]/60 dark:focus:border-[#c8a8ce]/50"
                      required
                    />
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex flex-col gap-3">
                <Button type="submit" className="w-full rounded-full mauve-btn-primary h-10" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    'Sign In'
                  )}
                </Button>

                {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
                  <>
                    <div className="relative my-2 w-full">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-border" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">
                          Or continue with
                        </span>
                      </div>
                    </div>
                    <div className="flex justify-center w-full">
                      <GoogleLogin
                        onSuccess={handleGoogleSuccess}
                        onError={() => toast.error('Google login failed')}
                      />
                    </div>
                  </>
                )}
              </CardFooter>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            <form onSubmit={step === 1 ? handleNextStep : handleSignUp}>
              <CardContent className="pt-4 pb-2 space-y-4">
                {step === 1 ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="signup-name" className="text-foreground">Full Name</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="signup-name"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="pl-10 bg-background/50"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-email" className="text-foreground">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="signup-email"
                          type="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="pl-10 bg-background/50"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-password" className="text-foreground">Password</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="signup-password"
                          type="password"
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="pl-10 bg-background/50"
                          minLength={6}
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-mobile" className="text-foreground">Mobile Number</Label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="signup-mobile"
                          type="tel"
                          value={mobileNumber}
                          onChange={(e) => setMobileNumber(e.target.value)}
                          className="pl-10 bg-background/50"
                          required
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="signup-brand" className="text-foreground">Brand Name</Label>
                      <div className="relative">
                        <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="signup-brand"
                          type="text"
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          className="pl-10 bg-background/50"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-website" className="text-foreground">Website URL</Label>
                      <div className="relative">
                        <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="signup-website"
                          type="url"
                          placeholder="https://"
                          value={websiteUrl}
                          onChange={(e) => setWebsiteUrl(e.target.value)}
                          className="pl-10 bg-background/50"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-industry" className="text-foreground">Industry</Label>
                      <div className="relative">
                        <Target className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="signup-industry"
                          type="text"
                          value={industry}
                          onChange={(e) => setIndustry(e.target.value)}
                          className="pl-10 bg-background/50"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-audience" className="text-foreground">Target Audience</Label>
                      <div className="relative">
                        <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="signup-audience"
                          type="text"
                          value={targetAudience}
                          onChange={(e) => setTargetAudience(e.target.value)}
                          className="pl-10 bg-background/50"
                          required
                        />
                      </div>
                    </div>
                  </>
                )}
              </CardContent>

              <CardFooter className="flex flex-col gap-3">
                {step === 1 ? (
                  <Button type="submit" className="w-full rounded-full mauve-btn-primary h-10">
                    Next Step <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                ) : (
                  <div className="flex gap-2 w-full">
                    <Button type="button" variant="outline" onClick={handlePrevStep} className="w-1/3 rounded-full border-zinc-300 dark:border-white/15 bg-zinc-100 dark:bg-[#0b0a0e]">
                      <ArrowLeft className="w-4 h-4 mr-2" /> Back
                    </Button>
                    <Button type="submit" className="w-2/3 rounded-full mauve-btn-primary" disabled={isLoading}>
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Processing...
                        </>
                      ) : (
                        'Complete Registration'
                      )}
                    </Button>
                  </div>
                )}

                {step === 1 && (
                  <>
                    {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
                      <>
                        <div className="relative my-2 w-full">
                          <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t border-border" />
                          </div>
                          <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-background px-2 text-muted-foreground">
                              Or sign up with
                            </span>
                          </div>
                        </div>
                        <div className="flex justify-center w-full">
                          <GoogleLogin
                            onSuccess={handleGoogleSuccess}
                            onError={() => toast.error('Google signup failed')}
                          />
                        </div>
                      </>
                    )}
                  </>
                )}
              </CardFooter>
            </form>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
};

export default Auth;
