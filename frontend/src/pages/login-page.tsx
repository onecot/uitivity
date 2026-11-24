import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthShell } from "@/components/auth/auth-shell.tsx";
import { TextField } from "@/components/common/text-field.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { school } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useDarkMode } from "@/lib/use-dark-mode.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { validateEmail, validatePassword } from "@/lib/validation.ts";

type Errors = { email?: string; password?: string };

export default function LoginPage() {
  useDocumentTitle("Đăng nhập");
  const dark = useDarkMode();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const from = (location.state as { from?: string } | null)?.from ?? "/events";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Errors = {
      email: validateEmail(email),
      password: validatePassword(password),
    };
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) {
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await login({ email: email.trim(), password });
      toast({ title: "Đăng nhập thành công", variant: "success" });
      navigate(from, { replace: true });
    } catch (error) {
      setFormError(messageForError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      aside={
        <>
          <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
            Bản tin {school.shortName}
          </p>
          <p className="text-3xl font-semibold leading-[1.15] tracking-tight text-foreground lg:text-4xl">
            {school.tagline}
          </p>
          <p className="max-w-sm text-body text-muted-foreground">
            Đăng nhập để giữ chỗ sự kiện, mở vé QR và xem điểm rèn luyện của bạn.
          </p>
          <p className="text-meta text-muted-foreground">{school.name}</p>
        </>
      }
    >
      <section className="p-6 sm:p-8">
          <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
            Đăng nhập
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Chào mừng trở lại
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Tiếp tục với tài khoản {school.shortName} của bạn.
          </p>

          {formError ? (
            <p
              role="alert"
              className="mt-5 rounded-control bg-destructive-soft px-3 py-2.5 text-sm text-destructive"
            >
              {formError}
            </p>
          ) : null}

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <TextField
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder={school.emailPlaceholder}
              value={email}
              error={errors.email}
              onChange={(event) => setEmail(event.target.value)}
            />

            <TextField
              label="Mật khẩu"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Tối thiểu 8 ký tự"
              value={password}
              error={errors.password}
              onChange={(event) => setPassword(event.target.value)}
            />

            <StarBorder
              type="submit"
              disabled={submitting}
              theme={dark ? "dark" : "light"}
              color={dark ? "#6f9bff" : "#155eef"}
              trailColor={dark ? "#a78bfa" : "#7c3aed"}
              backgroundColor={dark ? "#6f9bff" : "#155eef"}
              textColor={dark ? "#0b0f17" : "#ffffff"}
              borderColor={dark ? "#6f9bff" : "#155eef"}
              radius={8}
              thickness={1}
              duration={7}
              glow={0.35}
              hover="brighten"
              className="w-full text-sm"
            >
              {submitting ? "Đang đăng nhập…" : "Đăng nhập"}
            </StarBorder>
          </form>

          <p className="mt-5 flex flex-wrap items-center justify-center gap-1 text-center text-sm text-muted-foreground">
            Chưa có tài khoản?
            <Link
              to="/register"
              className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            >
              Đăng ký
            </Link>
          </p>
      </section>
    </AuthShell>
  );
}
