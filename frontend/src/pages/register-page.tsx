import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { TextField } from "@/components/common/text-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { school } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useAuth } from "@/lib/auth-context.tsx";
import { messageForError } from "@/lib/error-messages.ts";
import {
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
  validateStudentId,
} from "@/lib/validation.ts";

type Errors = {
  name?: string;
  studentId?: string;
  email?: string;
  password?: string;
  phone?: string;
};

export default function RegisterPage() {
  useDocumentTitle("Tạo tài khoản");
  const { register } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Errors = {
      name: validateName(name),
      studentId: validateStudentId(studentId),
      email: validateEmail(email),
      password: validatePassword(password),
      phone: validatePhone(phone),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await register({
        name: name.trim(),
        studentId: studentId.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });
      toast({ title: "Đăng ký thành công", variant: "success" });
      navigate("/events", { replace: true });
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
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
          Tạo tài khoản
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Dùng {school.labels.studentId} của bạn để nhận điểm rèn luyện sau mỗi sự kiện.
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
              label="Họ và tên"
              name="name"
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              value={name}
              error={errors.name}
              onChange={(event) => setName(event.target.value)}
            />

            <TextField
              label={school.labels.studentId}
              name="studentId"
              inputMode="numeric"
              autoComplete="off"
              placeholder="25521234"
              hint="Gồm đúng 8 chữ số."
              value={studentId}
              error={errors.studentId}
              onChange={(event) => setStudentId(event.target.value)}
            />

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
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự"
              value={password}
              error={errors.password}
              onChange={(event) => setPassword(event.target.value)}
            />

            <TextField
              label="Số điện thoại (không bắt buộc)"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0901234567"
              value={phone}
              error={errors.phone}
              onChange={(event) => setPhone(event.target.value)}
            />

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Đang tạo tài khoản…" : "Đăng ký"}
            </Button>
          </form>

          <p className="flex flex-wrap items-center justify-center gap-1 text-center text-sm text-muted-foreground">
            Đã có tài khoản?
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            >
              Đăng nhập
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
