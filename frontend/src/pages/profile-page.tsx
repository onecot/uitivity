import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { PageHeader } from "@/components/common/page-header.tsx";
import { TextField } from "@/components/common/text-field.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { school } from "@/config/school.ts";
import { ApiError, api, uploadImage } from "@/lib/api.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { useDarkMode } from "@/lib/use-dark-mode.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { validatePassword, validatePhone } from "@/lib/validation.ts";
import type { ProfileUpdateInput, User } from "@/types/api.ts";

type ProfileErrors = { name?: string; phone?: string };
type PasswordErrors = {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
};

/** The backend accepts 2–120 characters for the name. */
function validateProfileName(value: string): string | undefined {
  const name = value.trim();
  if (name.length < 2) {
    return "Họ tên phải có ít nhất 2 ký tự.";
  }
  if (name.length > 120) {
    return "Họ tên tối đa 120 ký tự.";
  }
  return undefined;
}

export default function ProfilePage() {
  useDocumentTitle("Hồ sơ của tôi");
  const dark = useDarkMode();
  const { user, replaceUser } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);
  const [profileErrors, setProfileErrors] = useState<ProfileErrors>({});
  const [profileFormError, setProfileFormError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({});
  const [changingPassword, setChangingPassword] = useState(false);

  if (!user) {
    return null;
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || savingProfile) {
      return;
    }

    const nextErrors: ProfileErrors = {
      name: validateProfileName(name),
      phone: validatePhone(phone),
    };
    setProfileErrors(nextErrors);
    if (nextErrors.name || nextErrors.phone) {
      return;
    }

    setSavingProfile(true);
    setProfileFormError(null);
    try {
      const body: ProfileUpdateInput = {
        name: name.trim(),
        phone: phone.trim() || null,
        avatarUrl: avatarUrl || null,
      };
      const response = await api<{ data: User }>("/auth/profile", { method: "PATCH", body });
      replaceUser(response.data);
      setName(response.data.name);
      setPhone(response.data.phone ?? "");
      setAvatarUrl(response.data.avatarUrl ?? "");
      toast({ title: "Đã cập nhật hồ sơ", variant: "success" });
    } catch (error) {
      setProfileFormError(messageForError(error));
    } finally {
      setSavingProfile(false);
    }
  }

  async function pickAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast({ title: "Chỉ nhận ảnh JPG, PNG hoặc WebP.", variant: "destructive" });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast({ title: "Ảnh phải nhỏ hơn 4 MB.", variant: "destructive" });
      return;
    }

    setUploadingAvatar(true);
    try {
      const uploaded = await uploadImage(file, "avatars");
      setAvatarUrl(uploaded.url);
    } catch (error) {
      toast({ title: messageForError(error), variant: "destructive" });
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changingPassword) {
      return;
    }

    const nextErrors: PasswordErrors = {
      currentPassword: currentPassword ? undefined : "Nhập mật khẩu hiện tại.",
      newPassword: validatePassword(newPassword),
      confirmPassword: !confirmPassword
        ? "Nhập lại mật khẩu mới."
        : confirmPassword === newPassword
          ? undefined
          : "Mật khẩu nhập lại chưa khớp.",
    };
    setPasswordErrors(nextErrors);
    if (nextErrors.currentPassword || nextErrors.newPassword || nextErrors.confirmPassword) {
      return;
    }

    setChangingPassword(true);
    try {
      await api<void>("/auth/password", {
        method: "POST",
        body: { currentPassword, newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({ title: "Đã đổi mật khẩu", variant: "success" });
    } catch (error) {
      // 401 also ends the session in api.ts, but this message covers any other path.
      if (error instanceof ApiError && error.code === "INVALID_CREDENTIALS") {
        setPasswordErrors({ currentPassword: "Mật khẩu hiện tại chưa đúng." });
      } else {
        toast({ title: messageForError(error), variant: "destructive" });
      }
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-8">
      <PageHeader
        eyebrow="Tài khoản"
        title="Hồ sơ của tôi"
        description="Cập nhật tên và số điện thoại, hoặc đổi mật khẩu đăng nhập. Email, MSSV và vai trò do nhà trường quản lý."
      />

      <form onSubmit={saveProfile} noValidate className="border-t border-border">
        <div className="py-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Thông tin cá nhân
          </h2>
          <p className="mt-1 text-meta text-muted-foreground">
            Tên này hiện trên vé và danh sách điểm danh của sự kiện.
          </p>
        </div>

        <div className="space-y-4 pb-5">
          <div className="flex items-center gap-4">
            <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-lg font-semibold text-muted-foreground">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="size-full object-cover" />
              ) : (
                user.name.slice(0, 1).toUpperCase()
              )}
            </span>
            <div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={uploadingAvatar}
                onClick={() => avatarInput.current?.click()}
              >
                {uploadingAvatar ? "Đang tải ảnh…" : "Đổi ảnh đại diện"}
              </Button>
              <p className="mt-1 text-meta text-muted-foreground">
                JPG, PNG hoặc WebP, tối đa 4 MB. Bấm Lưu hồ sơ sau khi chọn.
              </p>
              <input
                ref={avatarInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={pickAvatar}
              />
            </div>
          </div>

          <TextField
            label="Họ và tên"
            name="name"
            autoComplete="name"
            placeholder="Nguyễn Văn A"
            value={name}
            error={profileErrors.name}
            onChange={(event) => setName(event.target.value)}
          />

          <TextField
            label="Số điện thoại"
            name="phone"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0901234567"
            hint="Gồm đúng 10 chữ số; để trống nếu không dùng."
            value={phone}
            error={profileErrors.phone}
            onChange={(event) => setPhone(event.target.value)}
          />

          <dl className="grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="mt-0.5 break-all text-foreground">{user.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{school.labels.studentId}</dt>
              <dd className="mt-0.5 text-foreground">
                {user.studentProfile?.studentId ?? "—"}
              </dd>
            </div>
          </dl>

          {profileFormError ? (
            <p
              role="alert"
              className="rounded-control bg-destructive-soft px-3 py-2.5 text-sm text-destructive"
            >
              {profileFormError}
            </p>
          ) : null}
        </div>

        <div className="border-t border-border py-4">
          <StarBorder
            type="submit"
            disabled={savingProfile}
            radius={8}
            thickness={1}
            duration={7}
            hover="brighten"
            backgroundColor="var(--color-primary)"
            textColor="var(--color-primary-foreground)"
            color={dark ? "#6f9bff" : "#155eef"}
            trailColor={dark ? "#a78bfa" : "#7c3aed"}
            borderColor="rgba(255,255,255,0.28)"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {savingProfile ? "Đang lưu…" : "Lưu hồ sơ"}
          </StarBorder>
        </div>
      </form>

      <form onSubmit={changePassword} noValidate className="border-t border-border">
        <div className="py-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">Đổi mật khẩu</h2>
          <p className="mt-1 text-meta text-muted-foreground">
            Cần mật khẩu hiện tại. Phiên đăng nhập trên thiết bị này vẫn giữ nguyên.
          </p>
        </div>

        <div className="space-y-4 pb-5">
          <TextField
            label="Mật khẩu hiện tại"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            error={passwordErrors.currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />

          <TextField
            label="Mật khẩu mới"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Tối thiểu 8 ký tự"
            value={newPassword}
            error={passwordErrors.newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />

          <TextField
            label="Nhập lại mật khẩu mới"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            error={passwordErrors.confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </div>

        <div className="border-t border-border py-4">
          <Button type="submit" variant="secondary" size="lg" disabled={changingPassword}>
            {changingPassword ? "Đang đổi…" : "Đổi mật khẩu"}
          </Button>
        </div>
      </form>
    </div>
  );
}
