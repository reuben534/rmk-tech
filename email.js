const nodemailer = require('nodemailer');

async function sendInquiryNotification(inquiry) {
  const user = process.env.SMTP_USER;
  const appPassword = process.env.SMTP_APP_PASSWORD;
  if (!user || !appPassword) {
    throw new Error('Gmail SMTP is not configured. Set SMTP_USER and SMTP_APP_PASSWORD.');
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user,
      pass: appPassword.replace(/\s/g, '')
    }
  });
  const text = [
    'New RMK Tech website inquiry',
    `Received: ${inquiry.createdAt}`,
    `Inquiry ID: ${inquiry.id}`,
    `Name: ${inquiry.name}`,
    `Email: ${inquiry.email}`,
    `Service: ${inquiry.service}`,
    `Budget: ${inquiry.budget || 'Not specified'}`,
    '',
    'Project details:',
    inquiry.details
  ].join('\n');

  await transporter.sendMail({
    from: { name: 'RMK Tech', address: user },
    to: 'reuben534@gmail.com',
    replyTo: inquiry.email,
    subject: 'New RMK Tech website inquiry',
    text
  });
}

module.exports = { sendInquiryNotification };
