import nodemailer from 'nodemailer';

// Configure your SMTP transporter
// For development, you can use Ethereal Email (https://ethereal.email/)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: parseInt(process.env.SMTP_PORT || '587'),
  auth: {
    user: process.env.SMTP_USER || 'development_user',
    pass: process.env.SMTP_PASS || 'development_password'
  }
});

export const sendEmail = async (to: string, subject: string, html: string) => {
  try {
    const info = await transporter.sendMail({
      from: '"Hadith DB" <noreply@hadithdb.example.com>',
      to,
      subject,
      html
    });
    console.log('Message sent: %s', info.messageId);
    return true;
  } catch (error) {
    console.error('Error sending email:', error);
    return false;
  }
};

export const sendVerificationEmail = async (email: string, token: string) => {
  const verifyUrl = `${process.env.API_URL || 'http://localhost:4000'}/api/v1/auth/verify-email?token=${token}`;
  
  const html = `
    <h1>Verify your email address</h1>
    <p>Thank you for registering. Please click the link below to verify your email address:</p>
    <a href="${verifyUrl}">${verifyUrl}</a>
  `;

  return sendEmail(email, 'Verify your email address', html);
};

export const sendNotificationEmail = async (email: string, title: string, message: string) => {
  const html = `
    <h1>${title}</h1>
    <p>${message}</p>
  `;

  return sendEmail(email, title, html);
};
