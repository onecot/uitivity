import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { TextField } from "@/components/common/text-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { school } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import { validateEmail, validatePassword } from "@/lib/validation.ts";

type Errors = { email?: string; password?: string };

export default function LoginPage() {
  useDocumentTitle("Đăng nhập");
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
    <div className="mx-auto flex w-full max-w-md flex-col justify-center py-6 sm:py-12">
      <div className="mb-7 text-center">
        <span className="mx-auto flex size-11 items-center justify-center rounded-control bg-primary text-lg font-semibold text-primary-foreground">
          {school.appName.charAt(0)}
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">Đăng nhập</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Tiếp tục với tài khoản {school.shortName} của bạn.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-5 p-6">
          {formError ? (
            <p
              role="alert"
              className="rounded-control bg-destructive-soft px-3 py-2.5 text-sm text-destructive"
            >
              {formError}
            </p>
          ) : null}

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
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

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Đang đăng nhập…" : "Đăng nhập"}
            </Button>
          </form>

          <p className="flex flex-wrap items-center justify-center gap-1 text-center text-sm text-muted-foreground">
            Chưa có tài khoản?
            <Link
              to="/register"
              className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            >
              Đăng ký
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
