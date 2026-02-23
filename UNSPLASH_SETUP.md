# How to Get Your FREE Unsplash API Key

## Step 1: Create Unsplash Developer Account

1. Go to: **https://unsplash.com/developers**
2. Click **"Register as a developer"** (or "Join" if not logged in)
3. Sign up with email or use Google/GitHub login
4. Accept the API Terms

## Step 2: Create a New Application

1. After logging in, go to: **https://unsplash.com/oauth/applications**
2. Click **"New Application"**
3. Check all the guidelines checkboxes
4. Fill in the application details:
   - **Application name:** QueueDine Menu Images
   - **Description:** Restaurant menu management system with automatic food image search
5. Click **"Create Application"**

## Step 3: Get Your Access Key

1. Once created, you'll see your application page
2. Find the **"Keys"** section
3. Copy the **"Access Key"**
   - It looks like: `abc123xyz789...` (around 43 characters)

## Step 4: Add to Your .env File

1. Open: `server/.env`
2. Find the line: `UNSPLASH_ACCESS_KEY=`
3. Paste your key:
   ```env
   UNSPLASH_ACCESS_KEY=your-actual-access-key-here
   ```
4. Save the file

## Step 5: Test It!

The server will auto-restart. Now:
1. Go to your restaurant dashboard
2. Add a new menu item (e.g., "Pizza" or "Burger")
3. Watch as it automatically gets a professional food photo! 🎉

## ✅ Benefits of Unsplash:

- **100% FREE forever**
- **50 requests per hour** (plenty for restaurant menus)
- **High-quality professional photos**
- **No credit card required**
- **Real food photography**
- **Instant results**

## 📝 Usage Limits:

- Demo/Development: 50 requests/hour
- Production: Request higher limit (free, just email them)

## 🎯 How It Works:

When you add a menu item like "Chicken Tikka Masala", the system:
1. Searches Unsplash for "chicken tikka masala food dish"
2. Gets the best matching professional food photo
3. Automatically adds it to your menu item
4. Displays it to customers!

## 🆚 Unsplash vs OpenAI:

| Feature | Unsplash | OpenAI DALL-E |
|---------|----------|---------------|
| Cost | **FREE** | $0.04 per image |
| Quality | Real professional photos | AI-generated |
| Speed | Instant | 5-10 seconds |
| Billing | Not required | Credit card required |
| Images | Real food photography | Custom AI art |

## 💡 Tips for Best Results:

The system will search for:
- "Gobi 65" → "gobi food dish"
- "Margherita Pizza" → "margherita pizza food dish"
- "Butter Chicken" → "butter chicken food dish"

Most common Indian and international dishes have great photos on Unsplash!

---

**That's it!** Your restaurant will now have beautiful food images automatically! 🍕🍝🍜
