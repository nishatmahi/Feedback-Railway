import nodemailer from 'nodemailer';
import { IFeedback } from '../models/Feedback';

let teamEmailMap: Record<string, string> = {};
let notificationsEnabled = false;

export function configureEmailNotifications(emails: Record<string, string>): void {
  teamEmailMap = emails;
  notificationsEnabled = Object.keys(emails).length > 0;
  console.log('📧 Emails configured for:', Object.keys(emails));
}

export function getEmailConfig(): { enabled: boolean; teams: string[] } {
  return { enabled: notificationsEnabled, teams: Object.keys(teamEmailMap) };
}

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: false,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });
}

export async function sendFeedbackNotification(feedback: IFeedback): Promise<void> {
  if (!notificationsEnabled) return;
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn('⚠️ Email credentials not set, skipping');
    return;
  }
  const teamEmail = teamEmailMap[feedback.team] || teamEmailMap['Support'];
  if (!teamEmail) return;

  const colors: Record<string, string> = { critical: '#dc2626', high: '#ea580c', medium: '#d97706', low: '#65a30d' };
  const color = colors[feedback.priority] || '#6b7280';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:white;border-radius:12px;padding:32px;border:1px solid #e5e7eb;">
        <h1 style="color:#111827;font-size:20px;">📬 New Feedback Received</h1>
        <p style="color:#6b7280;">Routed to <strong>${feedback.team}</strong> team</p>
        <div style="margin:16px 0;">
          <span style="background:${color};color:white;padding:4px 12px;border-radius:20px;font-size:13px;font-weight:bold;">
            ${feedback.priority.toUpperCase()} PRIORITY
          </span>
          <span style="background:#f3f4f6;color:#374151;padding:4px 12px;border-radius:20px;font-size:13px;margin-left:8px;">
            ${feedback.category}
          </span>
        </div>
        <p><strong>From:</strong> ${feedback.name} (${feedback.email})</p>
        <div style="background:#f9fafb;border-left:4px solid ${color};padding:16px;border-radius:4px;">
          <p style="margin:0;color:#374151;">${feedback.message}</p>
        </div>
        <p style="color:#9ca3af;font-size:12px;margin-top:16px;">
          Received at ${new Date(feedback.createdAt).toLocaleString()} • FeedbackIQ
        </p>
      </div>
    </div>`;

  try {
    const transporter = createTransporter();
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: teamEmail,
      subject: `[${feedback.priority.toUpperCase()}] New ${feedback.category} from ${feedback.name}`,
      html,
    });
    console.log(`📧 Email sent to ${teamEmail}`);
  } catch (error) {
    console.error('❌ Email failed:', error);
  }
}
