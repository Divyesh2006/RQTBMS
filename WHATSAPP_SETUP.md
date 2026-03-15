# WhatsApp Integration Setup Guide

## Overview
QueueDine now supports WhatsApp notifications for real-time updates about:
- ✅ Queue position updates
- ✅ Table ready alerts  
- ✅ Booking confirmations & reminders
- ✅ Order status updates

## Setup Instructions

### 1. Twilio Account Setup

1. Sign up for a Twilio account at [https://www.twilio.com/try-twilio](https://www.twilio.com/try-twilio)
2. Get your **Account SID** and **Auth Token** from the Twilio Console

### 2. WhatsApp Sandbox (Testing)

For development/testing, use Twilio's WhatsApp Sandbox:

1. Go to [Twilio Console > Messaging > Try it out > Send a WhatsApp message](https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn)
2. Send the join code from your WhatsApp to the sandbox number (e.g., "join <your-code>")
3. Use the sandbox number in your `.env` file:

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_WHATSAPP_NUMBER=+14155238886
```

**Note:** In sandbox mode, each user must join the sandbox by sending the join code before receiving messages.

### 3. Production WhatsApp Number

For production use, you need an approved WhatsApp Business Account:

1. **Apply for WhatsApp Business API**
   - Go to [Twilio Console > Messaging > Senders > WhatsApp senders](https://console.twilio.com/us1/develop/sms/senders/whatsapp-senders)
   - Click "Request to enable..."
   - Fill out the registration form

2. **Requirements:**
   - Business verification documents
   - Website with privacy policy & terms
   - Facebook Business Manager account
   - Approval typically takes 1-3 business days

3. **Once approved, update your `.env`:**

```env
TWILIO_WHATSAPP_NUMBER=+1234567890  # Your approved business number
```

### 4. Environment Variables

Add these to your `server/.env` file:

```env
# Twilio WhatsApp Configuration
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_WHATSAPP_NUMBER=+14155238886  # Sandbox number or your approved number
```

### 5. Database Migration

Run the migration to add notification preferences:

```bash
cd server
npm run db:migrate
```

## Usage

### Customer API Endpoints

#### Get Notification Preferences
```http
GET /api/customer/notifications/preferences
Authorization: Bearer <token>
```

#### Update Notification Preferences
```http
PATCH /api/customer/notifications/preferences
Authorization: Bearer <token>
Content-Type: application/json

{
  "whatsappNotifications": true,
  "emailNotifications": true,
  "smsNotifications": false
}
```

#### Send Test WhatsApp Message
```http
POST /api/customer/notifications/test-whatsapp
Authorization: Bearer <token>
```

### Automatic Notifications

WhatsApp notifications are sent automatically for:

1. **Queue Updates** - When joining a queue
2. **Table Ready** - When position reaches #1 (implementation needed in restaurant controller)
3. **Booking Confirmations** - Immediately after booking
4. **Booking Reminders** - 24 hours before (cron job needed)
5. **Order Updates** - Order status changes (implementation needed)

## Phone Number Format

- Users must have a valid phone number in their profile
- Numbers are auto-formatted to E.164 format (e.g., +1234567890)
- Supports automatic country code addition for US numbers

## Testing

### Test WhatsApp in Sandbox

1. Join the sandbox from your phone
2. Update your user phone number in the database
3. Enable WhatsApp notifications:
```bash
curl -X PATCH http://localhost:3001/api/customer/notifications/preferences \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"whatsappNotifications": true}'
```

4. Send a test message:
```bash
curl -X POST http://localhost:3001/api/customer/notifications/test-whatsapp \
  -H "Authorization: Bearer YOUR_TOKEN"
```

5. Join a queue or create a booking to test automatic notifications

## Message Templates

All messages include:
- **Restaurant branding** with emojis
- **Clear action items** (what to do next)
- **Reference IDs** for tracking
- **Friendly tone** matching your brand

Example messages:
- 📍 Queue updates with position & wait time
- 🎉 Table ready with urgency
- ✅ Booking confirmations with details
- 👨‍🍳 Order status with visual indicators

## Costs

**Twilio WhatsApp Pricing (as of 2024):**
- ~$0.005 per message for business-initiated messages
- ~$0.005 per message for customer-initiated replies
- Free sandbox for testing

**Monthly estimate for 1000 customers:**
- 3 messages per customer = $15/month

## Troubleshooting

### "WhatsApp Service is disabled"
- Check if `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_WHATSAPP_NUMBER` are set in `.env`
- Restart the server after updating `.env`

### "Failed to send message"
- Verify customer has joined the sandbox (in testing)
- Check phone number format (should include country code)
- Verify Twilio account has sufficient balance
- Check Twilio logs at [console.twilio.com](https://console.twilio.com)

### "Phone number not found"
- User must have a phone number in their profile
- Update user profile with a valid phone number

## Security Best Practices

1. **Never commit credentials** - Keep `.env` files in `.gitignore`
2. **Use environment variables** - Never hardcode tokens
3. **Rotate tokens regularly** - Update tokens every 90 days
4. **Monitor usage** - Set up alerts for unusual activity
5. **Validate numbers** - Always validate phone numbers before sending

## Future Enhancements

- [ ] Message templates for other languages
- [ ] Rich media support (images, pdfs)
- [ ] Interactive messages (buttons, quick replies)
- [ ] Message delivery status tracking
- [ ] Opt-in via WhatsApp conversation
- [ ] Customer support chatbot integration

## Support

For issues or questions:
- Twilio Support: https://support.twilio.com
- Twilio WhatsApp Docs: https://www.twilio.com/docs/whatsapp
- QueueDine Documentation: See main README.md
