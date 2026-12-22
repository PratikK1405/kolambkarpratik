import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import {
  Shield,
  ArrowRight,
  AlertCircle,
  Mail,
  KeyRound,
  CheckCircle2,
  RotateCw,
  Lock,
  ExternalLink,
  Sparkles,
  Terminal,
  Cpu
} from 'lucide-react';
import { fetchApi } from '../../lib/api';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '1048479248292-placeholder.apps.googleusercontent.com';

type AuthMethod = 'google' | 'otp' | 'password';

function AdminLoginForm() {
  const [activeTab, setActiveTab] = useState<AuthMethod>('google');
  const [email, setEmail] = useState('kolambkarpratik05@gmail.com');
  const [password, setPassword] = useState('');
  
  // OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpCode, setDevOtpCode] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number>(0);

  // Status state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Check URL error parameter (e.g. from Google OAuth redirect error)
  useEffect(() => {
    const err = searchParams.get('error');
    if (err) {
      setError(`OAuth returned error: ${err}`);
    }
  }, [searchParams]);

  // Resend OTP countdown ticker
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  // Handle Google OAuth Credential (Popup / GIS Button)
  const handleGoogleSuccess = async (credentialResponse: any) => {
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (!credentialResponse?.credential) {
        throw new Error('No credential token received from Google');
      }

      const res = await fetchApi<{ accessToken: string; user: { email: string } }>('/auth/google', {
        method: 'POST',
        body: JSON.stringify({ credential: credentialResponse.credential }),
      });

      if (res?.accessToken) {
        localStorage.setItem('adminToken', res.accessToken);
        setSuccessMsg('Authentication confirmed. Redirecting...');
        setTimeout(() => navigate('/admin'), 600);
      } else {
        throw new Error('Authentication succeeded but session token was missing');
      }
    } catch (err: any) {
      setError(err.message || 'Google authentication failed');
    } finally {
      setLoading(false);
    }
  };

  // Launch Google OAuth in Full-Page Redirect mode (Alternative to popup)
  const handleGoogleRedirect = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchApi<{ url: string }>('/auth/google/url');
      if (data?.url) {
        window.location.href = data.url;
      } else {
        throw new Error('OAuth URL not returned from server');
      }
    } catch (err: any) {
      setError(err.message || 'Could not initiate Google OAuth redirect. Ensure GOOGLE_CLIENT_ID is configured.');
      setLoading(false);
    }
  };

  // Step 1: Send OTP to Email
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email) {
      setError('Please enter a valid administrator email');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const data = await fetchApi<{ message: string; devOtp?: string }>('/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });

      setOtpSent(true);
      setCountdown(30);
      setSuccessMsg(data?.message || `6-digit verification passcode dispatched to ${email}`);

      if (data?.devOtp) {
        setDevOtpCode(data.devOtp);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to dispatch verification code');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length < 6) {
      setError('Please enter the complete 6-digit verification code');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await fetchApi<{ accessToken: string }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), code: otpCode.trim() }),
      });

      if (data?.accessToken) {
        localStorage.setItem('adminToken', data.accessToken);
        setSuccessMsg('Passcode verified. Launching Admin Control Center...');
        setTimeout(() => navigate('/admin'), 600);
      } else {
        throw new Error('Failed to obtain authenticated session');
      }
    } catch (err: any) {
      setError(err.message || 'Invalid or expired verification passcode');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Password fallback
  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await fetchApi<{ accessToken: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (data?.accessToken) {
        localStorage.setItem('adminToken', data.accessToken);
        setSuccessMsg('Master password accepted. Redirecting...');
        setTimeout(() => navigate('/admin'), 600);
      } else {
        throw new Error('Authentication succeeded but session token was missing');
      }
    } catch (err: any) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  const isPlaceholderClientId = GOOGLE_CLIENT_ID.includes('placeholder') || GOOGLE_CLIENT_ID.includes('your-client-id');

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 pt-24 pb-16 relative overflow-hidden">
      {/* 3D Ambient Orbs */}
      <div className="absolute top-1/4 -left-20 w-80 h-80 bg-[#A3FF4D]/10 rounded-full blur-[100px] pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-[#00F0FF]/10 rounded-full blur-[100px] pointer-events-none" />

      {/* Main 3D Glass Container */}
      <div className="w-full max-w-lg p-8 sm:p-10 rounded-3xl glass-panel border-[#1F293D] shadow-[0_32px_64px_rgba(0,0,0,0.85)] relative card-3d z-10">
        
        {/* Top Status Header */}
        <div className="flex items-center justify-between pb-6 mb-6 border-b border-[#2A2A2E]/80">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <div className="w-10 h-10 rounded-xl bg-[#A3FF4D]/10 border border-[#A3FF4D]/30 flex items-center justify-center text-[#A3FF4D] shadow-[0_0_20px_rgba(163,255,77,0.25)]">
                <Shield className="w-5 h-5" />
              </div>
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#A3FF4D] animate-ping" />
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#A3FF4D]" />
            </div>
            <div>
              <span className="text-[10px] font-mono tracking-widest text-[#A3FF4D] uppercase font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                SECURITY GATEWAY
              </span>
              <h1 className="text-xl font-bold font-['Space_Grotesk'] text-[#FAFAFA] tracking-tight">
                Admin Control Center
              </h1>
            </div>
          </div>

          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] font-mono text-[#A1A1AA]/70">INSTANCE: PK-05</span>
            <span className="text-[10px] font-mono text-[#A3FF4D] flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#A3FF4D]" />
              ONLINE
            </span>
          </div>
        </div>

        {/* Method Segmented Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#060607] rounded-2xl border border-[#2A2A2E] mb-6">
          <button
            type="button"
            onClick={() => { setActiveTab('google'); setError(null); }}
            className={`py-2 px-3 rounded-xl text-xs font-mono font-medium transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'google'
                ? 'bg-[#A3FF4D] text-[#0A0A0B] font-bold shadow-[0_0_12px_rgba(163,255,77,0.3)]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/5'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 shrink-0" />
            <span>Google</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('otp'); setError(null); }}
            className={`py-2 px-3 rounded-xl text-xs font-mono font-medium transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'otp'
                ? 'bg-[#A3FF4D] text-[#0A0A0B] font-bold shadow-[0_0_12px_rgba(163,255,77,0.3)]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/5'
            }`}
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>Mail OTP</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('password'); setError(null); }}
            className={`py-2 px-3 rounded-xl text-xs font-mono font-medium transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'password'
                ? 'bg-[#A3FF4D] text-[#0A0A0B] font-bold shadow-[0_0_12px_rgba(163,255,77,0.3)]'
                : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/5'
            }`}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Password</span>
          </button>
        </div>

        {/* Dynamic Alerts */}
        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-mono text-red-400 flex items-start gap-2.5 mb-5 animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-semibold block">Authentication Error</span>
              <span className="text-[11px] opacity-90">{error}</span>
            </div>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-[#A3FF4D]/10 border border-[#A3FF4D]/30 text-xs font-mono text-[#A3FF4D] flex items-center gap-2.5 mb-5 animate-in fade-in duration-200">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* TAB 1: GOOGLE OAUTH */}
        {activeTab === 'google' && (
          <div className="space-y-5 animate-in fade-in duration-200">
            <div className="p-4 rounded-2xl bg-[#0B0F17]/70 border border-[#2A2A2E] text-center">
              <p className="text-xs font-mono text-[#FAFAFA] mb-1 font-semibold">
                Single Sign-On (SSO)
              </p>
              <p className="text-[11px] font-mono text-[#A1A1AA]">
                Instant authentication via verified Google Identity token.
              </p>
            </div>

            {/* Google Identity Services Component */}
            <div className="flex flex-col items-center justify-center pt-2">
              <div className="w-full flex justify-center p-1.5 bg-[#060607] border border-[#2A2A2E] rounded-full overflow-hidden hover:border-[#A3FF4D]/40 transition-colors shadow-inner">
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => setError('Google Identity verification failed')}
                  theme="filled_black"
                  shape="pill"
                  text="signin_with"
                  size="large"
                  width="360"
                />
              </div>

              {isPlaceholderClientId && (
                <div className="mt-4 p-3 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-[11px] font-mono text-yellow-300 text-center">
                  💡 Add <span className="text-[#FAFAFA] font-bold">VITE_GOOGLE_CLIENT_ID</span> to <code className="text-[#A3FF4D]">frontend/.env</code> to link your live Google project.
                </div>
              )}
            </div>

            {/* Alternative Direct Redirect Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleGoogleRedirect}
                disabled={loading}
                className="w-full py-3 px-4 rounded-full border border-[#2A2A2E] bg-white/[0.02] hover:bg-white/[0.05] hover:border-[#A3FF4D]/50 text-xs font-mono text-[#FAFAFA] flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99]"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#A3FF4D]" />
                <span>Open Google OAuth via Redirect</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: MAIL OTP FLOW */}
        {activeTab === 'otp' && (
          <div className="animate-in fade-in duration-200">
            {!otpSent ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-mono text-[#A1A1AA] mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#A3FF4D]" />
                      <span>Admin Whitelisted Email</span>
                    </span>
                    <span className="text-[10px] text-[#A3FF4D]">PRATIK ONLY</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="kolambkarpratik05@gmail.com"
                    className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-4 py-3.5 text-xs font-mono text-[#FAFAFA] placeholder:text-[#A1A1AA]/40 focus:outline-none focus:border-[#A3FF4D] focus:ring-1 focus:ring-[#A3FF4D]/30 transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || countdown > 0}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#A3FF4D] text-[#0A0A0B] font-bold text-xs font-mono hover:bg-[#b2ff66] transition-all shadow-[0_0_20px_rgba(163,255,77,0.25)] hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 mt-2"
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      Generating Secure OTP...
                    </span>
                  ) : countdown > 0 ? (
                    <span>Cooldown: {countdown}s</span>
                  ) : (
                    <>
                      <span>Dispatch One-Time Passcode</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-[#0B0F17] border border-[#2A2A2E] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#A1A1AA]">
                    <Mail className="w-3.5 h-3.5 text-[#A3FF4D]" />
                    <span className="truncate max-w-[200px] text-[#FAFAFA] font-medium">{email}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setOtpSent(false); setOtpCode(''); setDevOtpCode(null); }}
                    className="text-[11px] font-mono text-[#A3FF4D] hover:underline"
                  >
                    Change
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-mono text-[#A1A1AA] mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-[#A3FF4D]" />
                      <span>6-Digit Verification Code</span>
                    </span>
                    <span className="text-[10px] text-[#A1A1AA]/60">VALID FOR 10M</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="0 0 0 0 0 0"
                    className="w-full bg-[#060607] border border-[#A3FF4D]/40 rounded-xl px-4 py-3.5 text-center text-xl font-mono font-bold tracking-[0.5em] text-[#A3FF4D] placeholder:text-[#A1A1AA]/20 focus:outline-none focus:border-[#A3FF4D] focus:ring-2 focus:ring-[#A3FF4D]/25 transition-all"
                  />
                </div>

                {/* Local Dev Helper (Auto fills test OTP) */}
                {devOtpCode && (
                  <button
                    type="button"
                    onClick={() => setOtpCode(devOtpCode)}
                    className="w-full py-2 px-3 rounded-xl bg-[#A3FF4D]/10 border border-[#A3FF4D]/30 text-[11px] font-mono text-[#A3FF4D] flex items-center justify-center gap-2 hover:bg-[#A3FF4D]/20 transition-all"
                  >
                    <Terminal className="w-3 h-3" />
                    <span>⚡ Dev Quick-Fill: Click to insert code [{devOtpCode}]</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={loading || otpCode.length < 6}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#A3FF4D] text-[#0A0A0B] font-bold text-xs font-mono hover:bg-[#b2ff66] transition-all shadow-[0_0_20px_rgba(163,255,77,0.25)] hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 mt-2"
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                      Validating Code...
                    </span>
                  ) : (
                    <>
                      <span>Authorize & Enter Dashboard</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>

                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    disabled={countdown > 0 || loading}
                    onClick={() => handleSendOtp()}
                    className="text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] flex items-center gap-1.5 disabled:opacity-40 transition-colors"
                  >
                    <RotateCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                    <span>
                      {countdown > 0 ? `Resend code in ${countdown}s` : 'Resend verification passcode'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: PASSWORD LOGIN (FALLBACK) */}
        {activeTab === 'password' && (
          <form onSubmit={handlePasswordLogin} className="space-y-4 animate-in fade-in duration-200">
            <div>
              <label className="block text-xs font-mono text-[#A1A1AA] mb-2 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#A3FF4D]" />
                <span>Admin Email</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-4 py-3.5 text-xs font-mono text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D] focus:ring-1 focus:ring-[#A3FF4D]/30"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-[#A1A1AA] mb-2 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#A3FF4D]" />
                <span>Master Password</span>
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-4 py-3.5 text-xs font-mono text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D] focus:ring-1 focus:ring-[#A3FF4D]/30"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !password}
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#A3FF4D] text-[#0A0A0B] font-bold text-xs font-mono hover:bg-[#b2ff66] transition-all shadow-[0_0_20px_rgba(163,255,77,0.25)] hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 mt-2"
            >
              {loading ? (
                <span>Authenticating Hash...</span>
              ) : (
                <>
                  <span>Sign In with Password</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>
        )}

        {/* Security Audit Badge Footer */}
        <div className="mt-8 pt-6 border-t border-[#2A2A2E]/80">
          <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-[#A1A1AA]/70">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#A3FF4D]" />
              <span>SHA-256 OTP Hashes</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00F0FF]" />
              <span>Rotating JWT Sessions</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#A3FF4D]" />
              <span>Single-Use Replay Trap</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00F0FF]" />
              <span>HTTP-Only Lax Cookies</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

export function AdminLogin() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AdminLoginForm />
    </GoogleOAuthProvider>
  );
}
export default AdminLogin;
