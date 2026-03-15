import twilio from 'twilio';

interface WhatsAppMessage {
  to: string; // Phone number in E.164 format (e.g., +1234567890)
  message: string;
  mediaUrl?: string; // Optional image/video URL
}

interface QueueUpdate {
  customerName: string;
  restaurantName: string;
  position: number;
  estimatedWaitTime: number;
  queueId: string;
}

interface BookingConfirmation {
  customerName: string;
  restaurantName: string;
  restaurantAddress: string;
  dateTime: Date;
  partySize: number;
  bookingId: string;
}

interface OrderUpdate {
  customerName: string;
  restaurantName: string;
  orderStatus: string;
  orderId: string;
  tableNumber?: string;
}

class WhatsAppService {
  private client: twilio.Twilio | null = null;
  private fromNumber: string;
  private isEnabled: boolean = false;

  constructor() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    this.fromNumber = process.env.TWILIO_WHATSAPP_NUMBER || process.env.TWILIO_PHONE_NUMBER || '';

    if (accountSid && authToken && this.fromNumber) {
      try {
        this.client = twilio(accountSid, authToken);
        this.isEnabled = true;
        console.log('✅ WhatsApp Service initialized successfully');
      } catch (error) {
        console.error('❌ Failed to initialize WhatsApp Service:', error);
        this.isEnabled = false;
      }
    } else {
      console.warn('⚠️  WhatsApp Service disabled: Missing Twilio credentials');
      this.isEnabled = false;
    }
  }

  /**
   * Format phone number to E.164 format
   */
  private formatPhoneNumber(phone: string): string {
    // Remove all non-digit characters
    let cleaned = phone.replace(/\D/g, '');
    
    // If doesn't start with country code, assume US (+1)
    if (!cleaned.startsWith('1') && cleaned.length === 10) {
      cleaned = '1' + cleaned;
    }
    
    return `+${cleaned}`;
  }

  /**
   * Format WhatsApp number with 'whatsapp:' prefix
   */
  private formatWhatsAppNumber(phone: string): string {
    const formatted = this.formatPhoneNumber(phone);
    return `whatsapp:${formatted}`;
  }

  /**
   * Send a generic WhatsApp message
   */
  async sendMessage({ to, message, mediaUrl }: WhatsAppMessage): Promise<boolean> {
    if (!this.isEnabled || !this.client) {
      console.log('WhatsApp Service is disabled, skipping message');
      return false;
    }

    try {
      const messageOptions: any = {
        from: this.formatWhatsAppNumber(this.fromNumber),
        to: this.formatWhatsAppNumber(to),
        body: message,
      };

      if (mediaUrl) {
        messageOptions.mediaUrl = [mediaUrl];
      }

      const result = await this.client.messages.create(messageOptions);
      
      console.log(`✅ WhatsApp message sent successfully: ${result.sid}`);
      return true;
    } catch (error: any) {
      console.error('❌ Failed to send WhatsApp message:', error.message);
      return false;
    }
  }

  /**
   * Send queue position update
   */
  async sendQueueUpdate(phone: string, data: QueueUpdate): Promise<boolean> {
    const message = `🍽️ *QueueDine Update*

Hi ${data.customerName}! 👋

Your queue status at *${data.restaurantName}*:

📍 Position: *#${data.position}*
⏱️ Estimated Wait: *${data.estimatedWaitTime} minutes*

We'll notify you when your table is almost ready!

Queue ID: ${data.queueId}`;

    return this.sendMessage({ to: phone, message });
  }

  /**
   * Send "table ready" notification
   */
  async sendTableReadyNotification(
    phone: string,
    customerName: string,
    restaurantName: string,
    queueId: string
  ): Promise<boolean> {
    const message = `🎉 *Your Table is Ready!*

Hi ${customerName}! 

Your table at *${restaurantName}* is now ready!

Please proceed to the restaurant within the next 10 minutes.

Queue ID: ${queueId}

Enjoy your meal! 🍽️✨`;

    return this.sendMessage({ to: phone, message });
  }

  /**
   * Send booking confirmation
   */
  async sendBookingConfirmation(phone: string, data: BookingConfirmation): Promise<boolean> {
    const dateTimeStr = new Date(data.dateTime).toLocaleString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    const message = `✅ *Booking Confirmed!*

Hi ${data.customerName}! 

Your reservation is confirmed:

🍽️ Restaurant: *${data.restaurantName}*
📍 Address: ${data.restaurantAddress}
📅 Date & Time: *${dateTimeStr}*
👥 Party Size: *${data.partySize} ${data.partySize === 1 ? 'person' : 'people'}*

Booking ID: ${data.bookingId}

See you soon! 🎉`;

    return this.sendMessage({ to: phone, message });
  }

  /**
   * Send booking reminder (24 hours before)
   */
  async sendBookingReminder(
    phone: string,
    customerName: string,
    restaurantName: string,
    dateTime: Date,
    bookingId: string
  ): Promise<boolean> {
    const timeStr = new Date(dateTime).toLocaleString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

    const message = `⏰ *Reminder: Booking Tomorrow*

Hi ${customerName}!

This is a reminder about your reservation tomorrow:

🍽️ Restaurant: *${restaurantName}*
⏰ Time: *${timeStr}*

Booking ID: ${bookingId}

Looking forward to serving you! 😊`;

    return this.sendMessage({ to: phone, message });
  }

  /**
   * Send order status update
   */
  async sendOrderUpdate(phone: string, data: OrderUpdate): Promise<boolean> {
    let statusEmoji = '📝';
    let statusMessage = '';

    switch (data.orderStatus.toUpperCase()) {
      case 'CONFIRMED':
        statusEmoji = '✅';
        statusMessage = 'Your order has been confirmed and sent to the kitchen!';
        break;
      case 'PREPARING':
        statusEmoji = '👨‍🍳';
        statusMessage = 'Your order is being prepared by our chefs!';
        break;
      case 'READY':
        statusEmoji = '🎉';
        statusMessage = 'Your order is ready!';
        break;
      case 'COMPLETED':
        statusEmoji = '✨';
        statusMessage = 'Order completed. Enjoy your meal!';
        break;
      default:
        statusMessage = `Order status: ${data.orderStatus}`;
    }

    const tableInfo = data.tableNumber ? `\n🪑 Table: ${data.tableNumber}` : '';

    const message = `${statusEmoji} *Order Update*

Hi ${data.customerName}!

${statusMessage}

🍽️ Restaurant: *${data.restaurantName}*${tableInfo}
🔖 Order ID: ${data.orderId}

Thank you for choosing QueueDine! 🙏`;

    return this.sendMessage({ to: phone, message });
  }

  /**
   * Send welcome message (after user opts in)
   */
  async sendWelcomeMessage(phone: string, customerName: string): Promise<boolean> {
    const message = `🎉 *Welcome to QueueDine!*

Hi ${customerName}! 👋

You'll now receive WhatsApp notifications for:

✅ Queue position updates
✅ Table ready alerts
✅ Booking confirmations
✅ Order status updates

You can manage your notification preferences in the app settings anytime.

Happy dining! 🍽️✨`;

    return this.sendMessage({ to: phone, message });
  }

  /**
   * Check if service is enabled
   */
  isServiceEnabled(): boolean {
    return this.isEnabled;
  }
}

// Export singleton instance
export const whatsappService = new WhatsAppService();
export default whatsappService;
