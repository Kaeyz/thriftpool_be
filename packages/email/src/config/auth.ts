import AdminForgotPassword from "../templates/admin/auth/forgot-password";
import AdminWelcomeEmail from "../templates/admin/auth/welcome-email";
import ForgotPassword from "../templates/cp/auth/forgot-password";
import WelcomeEmail from "../templates/cp/auth/welcome-email";

export const authEmailConfig = {
  welcomeEmail: {
    subject: "Welcome to Thriftpool: verify your email",
    component: WelcomeEmail,
  },
  forgotPassword: {
    subject: "Reset your Thriftpool password",
    component: ForgotPassword,
  },
};

export const adminAuthEmailConfig = {
  welcomeEmail: {
    subject: "Your invitation to the Thriftpool admin portal",
    component: AdminWelcomeEmail,
  },
  forgotPassword: {
    subject: "Reset your Thriftpool admin password",
    component: AdminForgotPassword,
  },
};
