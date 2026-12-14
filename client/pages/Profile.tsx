import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  ChevronRight,
  Clock,
  Edit3,
  Globe,
  Headphones,
  Home,
  ImagePlus,
  LogIn,
  LogOut,
  Mic,
  Moon,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import NavBar from "@/components/NavBar";
import PageShell from "@/components/PageShell";
import { FormCardSkeleton } from "@/components/PageSkeletons";
import GoogleLocationInput from "@/components/GoogleLocationInput";
import { supabase } from "@/lib/supabase";
import { setStandardLocation } from "@/lib/location";

type ProfileData = {
  name: string;
  phone: string;
  category: string;
  location: string;
  experience: string;
  services: string;
  about: string;
  avatar_url?: string;
};

const emptyProfile: ProfileData = {
  name: "",
  phone: "",
  category: "",
  location: "",
  experience: "",
  services: "",
  about: "",
  avatar_url: "",
};

export default function Profile() {
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [profile, setProfile] = useState<ProfileData>(emptyProfile);
  const [draft, setDraft] = useState<ProfileData>(emptyProfile);
  const [email, setEmail] = useState("");
  const [draftEmail, setDraftEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [pendingContact, setPendingContact] = useState<
    "email" | "phone" | null
  >(null);
  const [pendingValue, setPendingValue] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (location.state && (location.state as any).edit) {
      setEditing(true);
    }
  }, [location.state]);

  const role = useMemo(
    () =>
      user?.user_metadata?.role === "worker"
        ? "Worker"
        : user?.user_metadata?.role === "agency"
          ? "Agency"
          : user?.user_metadata?.role === "employer"
            ? "Employer"
            : "Member",
    [user],
  );
  const isWorker = role === "Worker";

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ?? null);
      if (data.user) {
        const m = data.user.user_metadata ?? {};
        const rawPhone = m.phone || data.user.phone || "";
        const normalizedPhone = rawPhone
          .replace(/^\+91/, "")
          .replace(/\D/g, "")
          .slice(-10);
        const next = {
          name: m.name || "",
          phone: normalizedPhone,
          category: m.category || "",
          location: m.location || "",
          experience: m.experience || "",
          services: m.services || "",
          about: m.about || "",
          avatar_url: m.avatar_url || "",
        };
        setProfile(next);
        setDraft(next);
        setEmail(data.user.email || "");
        setDraftEmail(data.user.email || "");
      }
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      },
    );
    return () => listener.subscription.unsubscribe();
  }, []);

  const uploadPhoto = async (file: File) => {
    if (!supabase || !user) return;
    setError("");
    setMessage("");
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Profile photo must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/profile.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, {
          upsert: true,
          contentType: file.type,
          cacheControl: "3600",
        });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const avatarUrl = `${data.publicUrl}?v=${Date.now()}`;
      const { error: updateError } = await supabase.auth.updateUser({
        data: { ...user.user_metadata, avatar_url: avatarUrl },
      });
      if (updateError) throw updateError;
      const next = { ...profile, avatar_url: avatarUrl };
      setProfile(next);
      setDraft(next);
      setUser((u: any) =>
        u
          ? {
              ...u,
              user_metadata: { ...u.user_metadata, avatar_url: avatarUrl },
            }
          : u,
      );
      setMessage("Profile photo updated.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to upload profile photo.",
      );
    } finally {
      setUploading(false);
    }
  };

  const saveProfile = async () => {
    if (!supabase || !user) return;
    setError("");
    setMessage("");
    const phone = draft.phone.replace(/\D/g, "");
    if (!/^\d{10}$/.test(phone)) {
      setError("Enter exactly 10 digits after +91.");
      return;
    }
    setSaving(true);
    try {
      const contactChanged =
        draftEmail.trim().toLowerCase() !== email.trim().toLowerCase();
      const phoneChanged = phone !== profile.phone;
      const metadata = { ...draft, phone };
      if (contactChanged) {
        const newEmail = draftEmail.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
          setError("Enter a valid email address.");
          return;
        }
        const { error: updateError } = await supabase.auth.updateUser({
          email: newEmail,
          data: metadata,
        });
        if (updateError) throw updateError;
        setPendingContact("email");
        setPendingValue(newEmail);
        setMessage(
          "A verification code has been sent to the new email address. Check your inbox.",
        );
      } else if (phoneChanged) {
        const { error: updateError } = await supabase.auth.updateUser({
          phone: `+91${phone}`,
          data: { ...draft, phone: profile.phone },
        });
        if (updateError) throw updateError;
        setPendingContact("phone");
        setPendingValue(phone);
        setMessage(
          "A verification code has been sent to the new phone number.",
        );
      } else {
        const { error: updateError } = await supabase.auth.updateUser({
          data: metadata,
        });
        if (updateError) throw updateError;
        if (metadata.location) {
          setStandardLocation(metadata.location, true);
        }
        setProfile(metadata);
        setDraft(metadata);
        setEditing(false);
        setMessage("Profile updated successfully.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const verifyContact = async () => {
    if (!supabase || !pendingContact || !otp.trim()) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const verifyType =
        pendingContact === "email" ? "email_change" : "phone_change";
      const verifyValue =
        pendingContact === "email" ? pendingValue : `+91${pendingValue}`;
      const { error: verifyError } = await supabase.auth.verifyOtp({
        type: verifyType as any,
        token: otp.trim(),
        [pendingContact]: verifyValue,
      } as any);
      if (verifyError) throw verifyError;
      const finalProfile = {
        ...draft,
        phone: pendingContact === "phone" ? pendingValue : draft.phone,
      };
      const { data, error: metadataError } = await supabase.auth.updateUser({
        data: finalProfile,
      });
      if (metadataError) throw metadataError;
      setUser(data.user ?? user);
      setProfile(finalProfile);
      setDraft(finalProfile);
      if (pendingContact === "email") {
        setEmail(pendingValue);
        setDraftEmail(pendingValue);
      }
      setPendingContact(null);
      setPendingValue("");
      setOtp("");
      setEditing(false);
      setMessage("Contact verified and profile updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid verification code.");
    } finally {
      setSaving(false);
    }
  };

  const deleteAccount = async () => {
    if (!supabase) return;
    setDeleting(true);
    setError("");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session)
        throw new Error("Your session has expired. Please log in again.");
      const { data, error: fnError } = await supabase.functions.invoke(
        "delete-account",
        { body: {} },
      );
      if (fnError) throw fnError;
      if (!data?.success)
        throw new Error(data?.error || "Unable to delete your account.");
      await supabase.auth.signOut();
      navigate("/", { replace: true });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to delete your account right now.",
      );
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const logout = async () => {
    await supabase?.auth.signOut();
    setUser(null);
    navigate("/", { replace: true });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F2EEE5] dark:bg-[#11100D]">
        <PageShell backTo="/home" backLabel="Home" containerWidth="sm">
          <div className="pb-24">
            <FormCardSkeleton />
          </div>
        </PageShell>
        <NavBar />
      </div>
    );
  }

  // GUEST STATE (NOT LOGGED IN)
  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F2EEE5] dark:bg-[#11100D]">
        <PageShell backTo="/home" backLabel="Home" containerWidth="sm">
          <div className="space-y-4 pb-24">
            {/* Top Profile Card */}
            <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-gradient-to-br from-[#F8F1E7] via-[#F2EEE5] to-[#EDE5D8] dark:from-[#241A15] dark:via-[#1A1511] dark:to-[#13100D] p-6 shadow-sm sm:p-7">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25] shadow-2xs shrink-0">
                  <UserRound size={26} strokeWidth={2} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25]">
                    Account Profile
                  </p>
                  <h1 className="text-xl font-extrabold text-[#17140F] dark:text-[#F7F3EA] truncate">
                    Guest Account
                  </h1>
                  <p className="text-xs sm:text-sm font-medium text-[#5E574C] dark:text-[#A79E91] mt-0.5">
                    Sign in to access your profile, reminders, and saved specialists.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <Link
                  to="/login"
                  state={{ from: "main" }}
                  className="flex items-center justify-center gap-2 rounded-full bg-[#C94A25] text-white hover:bg-[#A93516] py-2.5 px-4 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer active:scale-95"
                >
                  <LogIn size={15} /> <span>Sign In</span>
                </Link>
                <Link
                  to="/join"
                  className="flex items-center justify-center gap-2 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] py-2.5 px-4 text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 transition shadow-xs cursor-pointer active:scale-95"
                >
                  <UserPlus size={15} /> <span>Register</span>
                </Link>
              </div>
            </section>

            {/* Quick Shortcuts */}
            <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25] mb-3">
                Quick Access
              </p>
              <div className="divide-y divide-[#D9D0C3] dark:divide-white/10">
                <Link
                  to="/home"
                  className="flex items-center justify-between py-3 text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:text-[#C94A25] transition cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Home size={16} className="text-[#C94A25] shrink-0" />
                    <span>Homepage & Search Pros</span>
                  </div>
                  <ChevronRight
                    size={15}
                    className="text-[#7A7265] dark:text-[#8A8175]"
                  />
                </Link>
                <Link
                  to="/inbox"
                  className="flex items-center justify-between py-3 text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:text-[#C94A25] transition cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Clock size={16} className="text-[#C94A25] shrink-0" />
                    <span>Inbox & Reminders</span>
                  </div>
                  <ChevronRight
                    size={15}
                    className="text-[#7A7265] dark:text-[#8A8175]"
                  />
                </Link>
                <Link
                  to="/saved"
                  className="flex items-center justify-between py-3 text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:text-[#C94A25] transition cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Bookmark size={16} className="text-[#C94A25] shrink-0" />
                    <span>Saved Pros & My Circle</span>
                  </div>
                  <ChevronRight
                    size={15}
                    className="text-[#7A7265] dark:text-[#8A8175]"
                  />
                </Link>
              </div>
            </section>
          </div>
        </PageShell>
        <NavBar />
      </div>
    );
  }

  // AUTHENTICATED USER STATE
  const details: [string, string][] = [
    ["Name", profile.name || "Not set"],
    ["Email", email || "Not set"],
    ["Phone", profile.phone ? `+91 ${profile.phone}` : "Not set"],
  ];
  if (isWorker) {
    details.push(
      ["Work Category", profile.category || "Not set"],
      ["Location", profile.location || "Not set"],
      ["Experience", profile.experience || "Not set"],
      ["Services Offered", profile.services || "Not set"],
      ["About You", profile.about || "Not set"],
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F2EEE5] dark:bg-[#11100D]">
      <PageShell backTo="/home" backLabel="Home" containerWidth="sm">
        <div className="space-y-4 pb-24">
          <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-6 shadow-sm sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2DED4] dark:bg-[#3A241C] text-[#C94A25] shadow-2xs">
                    {profile.avatar_url ? (
                      <img
                        src={profile.avatar_url}
                        alt="Profile"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserRound size={28} strokeWidth={2} />
                    )}
                  </div>
                  <label
                    className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-white dark:border-[#181714] bg-[#C94A25] text-white shadow-xs hover:bg-[#A93516] transition"
                    aria-label="Upload profile photo"
                  >
                    <ImagePlus size={13} />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) uploadPhoto(file);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-[#17140F] dark:text-[#F7F3EA]">
                    {profile.name || "My Account"}
                  </h1>
                  <p className="mt-0.5 text-xs font-bold text-[#5E574C] dark:text-[#A79E91] inline-flex items-center gap-1">
                    <UserCheck size={14} className="text-[#3F6B57] dark:text-[#6E9B82]" /> {role} Account
                  </p>
                </div>
              </div>
              {!editing && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(profile);
                    setDraftEmail(email);
                    setError("");
                    setMessage("");
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 py-1.5 text-xs font-bold text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 shadow-2xs cursor-pointer transition"
                >
                  <Edit3 size={13} /> Edit
                </button>
              )}
            </div>

            {uploading && (
              <p className="mt-3 text-center text-xs font-bold text-[#5E574C] dark:text-[#A79E91]">
                Uploading profile photo...
              </p>
            )}

            {!editing ? (
              <div className="mt-6 space-y-3">
                {details.map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-4 py-3"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#5E574C] dark:text-[#A79E91]">
                      {label}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm sm:text-base font-bold text-[#17140F] dark:text-[#F7F3EA]">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  {[
                    ["name", "Name"],
                    ["phone", "Phone Number"],
                    ["category", "Work Category"],
                    ["experience", "Years of Experience"],
                    ["services", "Services Offered"],
                  ]
                    .filter(([id]) => isWorker || ["name", "phone"].includes(id))
                    .map(([id, label]) => (
                      <div key={id}>
                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5E574C] dark:text-[#A79E91]">
                          {label}
                        </label>
                        {id === "phone" ? (
                          <div className="flex h-10 overflow-hidden rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] focus-within:border-[#C94A25] focus-within:ring-2 focus-within:ring-[#C94A25]/20 transition">
                            <span className="flex items-center border-r border-[#D9D0C3] dark:border-white/10 bg-[#EAE4D8] dark:bg-[#181714] px-3 text-xs font-bold text-[#5E574C] dark:text-[#A79E91]">
                              +91
                            </span>
                            <input
                              inputMode="numeric"
                              maxLength={10}
                              value={(draft as any)[id]}
                              onChange={(e) =>
                                setDraft((v) => ({
                                  ...v,
                                  [id]: e.target.value
                                    .replace(/\D/g, "")
                                    .slice(0, 10),
                                }))
                              }
                              disabled={pendingContact === "phone"}
                              placeholder="10-digit mobile number"
                              className="min-w-0 flex-1 bg-transparent px-3 text-xs sm:text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA] outline-none placeholder:text-[#7A7265] dark:placeholder:text-[#8A8175]"
                            />
                          </div>
                        ) : (
                          <input
                            value={(draft as any)[id]}
                            onChange={(e) =>
                              setDraft((v) => ({ ...v, [id]: e.target.value }))
                            }
                            className="h-10 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 text-xs sm:text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA] focus:outline-none focus:border-[#C94A25] focus:ring-2 focus:ring-[#C94A25]/20 transition placeholder:text-[#7A7265] dark:placeholder:text-[#8A8175]"
                          />
                        )}
                      </div>
                    ))}
                  <div className="sm:col-span-2">
                    <GoogleLocationInput
                      name="location"
                      label="Primary Location / Service Area"
                      value={draft.location}
                      onChange={(loc) =>
                        setDraft((v) => ({ ...v, location: loc }))
                      }
                      placeholder="Search locality or auto-detect GPS..."
                      helperText="Stored as your standard location for nearby requests and discovery."
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5E574C] dark:text-[#A79E91]">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={draftEmail}
                      onChange={(e) => setDraftEmail(e.target.value)}
                      disabled={pendingContact === "email"}
                      className="h-10 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 text-xs sm:text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA] focus:outline-none focus:border-[#C94A25] focus:ring-2 focus:ring-[#C94A25]/20 transition placeholder:text-[#7A7265] dark:placeholder:text-[#8A8175]"
                    />
                  </div>
                  {isWorker && (
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5E574C] dark:text-[#A79E91]">
                        About You
                      </label>
                      <textarea
                        rows={3}
                        value={draft.about}
                        onChange={(e) =>
                          setDraft((v) => ({ ...v, about: e.target.value }))
                        }
                        className="w-full resize-none rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA] focus:outline-none focus:border-[#C94A25] focus:ring-2 focus:ring-[#C94A25]/20 transition placeholder:text-[#7A7265] dark:placeholder:text-[#8A8175]"
                      />
                    </div>
                  )}
                </div>

                {message && (
                  <p className="rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/20 px-4 py-2 text-center text-xs font-bold text-[#3F6B57] dark:text-[#6E9B82]">
                    {message}
                  </p>
                )}
                {error && (
                  <p className="text-center text-xs font-bold text-rose-600 dark:text-rose-400">
                    {error}
                  </p>
                )}

                {pendingContact ? (
                  <div className="rounded-2xl border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] p-4 shadow-xs">
                    <p className="text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA]">
                      Verify your{" "}
                      {pendingContact === "email"
                        ? "new email"
                        : "new phone number"}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#5E574C] dark:text-[#A79E91]">
                      Enter the OTP sent to {pendingValue}.
                    </p>
                    <input
                      inputMode="numeric"
                      maxLength={8}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="Verification code"
                      className="mt-2.5 h-10 w-full rounded-xl border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] px-3 text-xs sm:text-sm font-semibold text-[#17140F] dark:text-[#F7F3EA] focus:outline-none focus:border-[#C94A25]"
                    />
                    <button
                      type="button"
                      onClick={verifyContact}
                      disabled={saving}
                      className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#C94A25] text-white text-xs sm:text-sm font-bold shadow-xs hover:bg-[#A93516] transition disabled:opacity-60 cursor-pointer"
                    >
                      <Check size={15} />
                      Verify & Save
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={saveProfile}
                      disabled={saving}
                      className="flex h-10 flex-1 items-center justify-center rounded-full bg-[#C94A25] text-white text-xs sm:text-sm font-bold shadow-xs hover:bg-[#A93516] transition disabled:opacity-60 cursor-pointer"
                    >
                      {saving ? "Saving..." : "Save changes"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] px-6 text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 shadow-xs transition cursor-pointer"
                    >
                      <X size={15} /> Cancel
                    </button>
                  </div>
                )}
              </div>
            )}

            {message && !editing && (
              <p className="mt-4 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/20 px-4 py-2 text-center text-xs font-bold text-[#3F6B57] dark:text-[#6E9B82]">
                {message}
              </p>
            )}
          </section>

          {/* Quick Shortcuts */}
          <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#C94A25] mb-3">
              Quick Navigation
            </p>
            <div className="divide-y divide-[#D9D0C3] dark:divide-white/10">
              <Link
                to="/home"
                className="flex items-center justify-between py-3 text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:text-[#C94A25] transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Home size={16} className="text-[#C94A25] shrink-0" />
                  <span>Homepage & Browse Pros</span>
                </div>
                <ChevronRight
                  size={15}
                  className="text-[#7A7265] dark:text-[#8A8175]"
                />
              </Link>
              <Link
                to="/inbox"
                className="flex items-center justify-between py-3 text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:text-[#C94A25] transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Clock size={16} className="text-[#C94A25] shrink-0" />
                  <span>Inbox & Reminders</span>
                </div>
                <ChevronRight
                  size={15}
                  className="text-[#7A7265] dark:text-[#8A8175]"
                />
              </Link>
              <Link
                to="/saved"
                className="flex items-center justify-between py-3 text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:text-[#C94A25] transition cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <Bookmark size={16} className="text-[#C94A25] shrink-0" />
                  <span>Saved Pros & My Circle</span>
                </div>
                <ChevronRight
                  size={15}
                  className="text-[#7A7265] dark:text-[#8A8175]"
                />
              </Link>
            </div>
          </section>

          {/* Account Actions */}
          <section className="rounded-[24px] border border-[#D9D0C3] dark:border-white/10 bg-white dark:bg-[#181714] p-5 shadow-sm space-y-3">
            <button
              type="button"
              onClick={logout}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#D9D0C3] dark:border-white/10 bg-[#F2EEE5] dark:bg-[#11100D] text-xs sm:text-sm font-bold text-[#17140F] dark:text-[#F7F3EA] hover:border-[#C94A25]/50 shadow-xs transition cursor-pointer"
            >
              <LogOut size={16} /> Logout
            </button>
            <button
              type="button"
              onClick={() => {
                setError("");
                setDeleteOpen(true);
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 shadow-xs transition cursor-pointer"
            >
              <Trash2 size={16} /> Delete account
            </button>

            {deleteOpen && (
              <div className="mt-4 rounded-2xl border border-rose-300 dark:border-rose-900/80 bg-rose-50 dark:bg-rose-950/40 p-4 sm:p-5 shadow-xs">
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400"
                    size={20}
                  />
                  <div>
                    <p className="font-extrabold text-sm text-rose-900 dark:text-rose-200">
                      Delete your account?
                    </p>
                    <p className="mt-1 text-xs font-semibold leading-relaxed text-rose-800 dark:text-rose-300">
                      This permanently removes your account and profile data.
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(false)}
                    disabled={deleting}
                    className="flex-1 rounded-full border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#181714] py-2 text-xs font-bold text-rose-800 dark:text-rose-300 hover:bg-rose-50 shadow-xs transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={deleteAccount}
                    disabled={deleting}
                    className="flex-1 rounded-full bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700 shadow-xs transition disabled:opacity-60 cursor-pointer"
                  >
                    {deleting ? "Deleting..." : "Delete permanently"}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </PageShell>
      <NavBar />
    </div>
  );
}
