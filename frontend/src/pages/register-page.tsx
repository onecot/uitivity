import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { TextField } from "@/components/common/text-field.tsx";
import GradientASCII from "@/components/reactbits/GradientASCII/GradientASCII.tsx";
import StarBorder from "@/components/reactbits/StarBorder/StarBorder.tsx";
import { useToast } from "@/components/ui/toast.tsx";
import { school } from "@/config/school.ts";
import { useDocumentTitle } from "@/lib/use-document-title.ts";
import { useDarkMode } from "@/lib/use-landing-data.ts";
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
  const dark = useDarkMode();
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
    <div className="mx-auto w-full max-w-5xl">
      <div className="grid overflow-hidden rounded-card border border-border bg-card md:min-h-[34rem] md:grid-cols-[1.05fr_.95fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-primary-soft p-10 md:flex">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <GradientASCII
              key={dark ? "dark" : "light"}
              lightMode={!dark}
              colors={dark ? ["#6f9bff", "#a78bfa", "#47cd89"] : ["#155eef", "#7c3aed", "#47cd89"]}
              shape="horizon"
              cellSize={14}
              glyphOpacity={dark ? 0.3 : 0.26}
              glow={dark ? 0.4 : 0.25}
              gradientOpacity={dark ? 0.3 : 0.26}
              speed={0.3}
              mouseInteraction
              intro
            />
            <div className="absolute inset-0 bg-gradient-to-b from-background/75 via-background/50 to-background/85" />
          </div>

          <p className="relative text-caption font-semibold uppercase tracking-[0.18em] text-primary">
            Gia nhập {school.appName}
          </p>

          <div className="relative">
            <p className="text-3xl font-semibold leading-[1.15] tracking-tight text-foreground lg:text-4xl">
              Một tài khoản, mọi hoạt động UIT.
            </p>
            <p className="mt-4 max-w-sm text-body text-muted-foreground">
              {school.labels.studentId} gắn với vé QR và điểm rèn luyện của bạn ngay từ lần đăng
              ký đầu tiên.
            </p>
          </div>

          <p className="relative text-meta text-muted-foreground">{school.name}</p>
        </aside>

        <section className="flex flex-col justify-center p-6 sm:p-8 lg:p-12">
          <p className="text-caption font-semibold uppercase tracking-[0.18em] text-primary">
            Tạo tài khoản
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Bắt đầu với {school.shortName}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Dùng {school.labels.studentId} của bạn để nhận điểm rèn luyện sau mỗi sự kiện.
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
              glow={0.5}
              hover="brighten"
              className="min-h-12 w-full text-sm"
            >
              {submitting ? "Đang tạo tài khoản…" : "Đăng ký"}
            </StarBorder>
          </form>

          <p className="mt-5 flex flex-wrap items-center justify-center gap-1 text-center text-sm text-muted-foreground">
            Đã có tài khoản?
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center font-medium text-primary hover:underline"
            >
              Đăng nhập
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
