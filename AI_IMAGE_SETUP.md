# AI Menu Image Generation Setup Guide

## Overview
QueueDine now includes AI-powered automatic image generation for menu items using OpenAI's DALL-E 3. When you add a menu item, the system automatically creates a professional food photograph based on the item's name and description.

## Quick Start

### Step 1: Get Your OpenAI API Key
1. Visit [OpenAI Platform](https://platform.openai.com/)
2. Sign up or log in to your account
3. Navigate to [API Keys](https://platform.openai.com/api-keys)
4. Click "Create new secret key"
5. Give it a name (e.g., "QueueDine Menu Images")
6. Copy the API key (you won't be able to see it again!)

### Step 2: Configure Your Environment
1. Open `server/.env` file
2. Find the line: `OPENAI_API_KEY=`
3. Add your API key: `OPENAI_API_KEY=sk-your-actual-key-here`
4. Save the file

### Step 3: Restart the Server
```bash
# Stop the current server (Ctrl+C in the terminal)
# Then restart it
cd server
npm run dev
```

### Step 4: Test It Out!
1. Log in as a restaurant owner
2. Go to Menu Management
3. Add a new menu item (e.g., "Margherita Pizza" with description "Classic Italian pizza with fresh mozzarella")
4. Watch as the AI generates a professional image automatically!
5. The image will appear in both your restaurant dashboard and the customer menu

## How It Works

### Automatic Image Generation
- When you create a menu item, the system sends the name and description to OpenAI
- DALL-E 3 generates a professional food photograph
- The image is automatically saved with the menu item
- No manual work needed!

### Example Prompts
The system creates optimized prompts like:
```
"A delicious Margherita Pizza, Classic Italian pizza with fresh mozzarella, 
tomato sauce, and basil. professional food photography, appetizing presentation, 
high quality, well-lit, on a clean white or neutral background, restaurant 
quality plating, fresh ingredients, vibrant colors."
```

### Fallback Behavior
If AI generation fails (no API key, network issues, etc.):
- The menu item is still created successfully
- A placeholder icon is shown instead
- You can manually add an image URL later

## Pricing

### OpenAI DALL-E 3 Pricing (as of 2024)
- **Standard Quality (1024x1024):** ~$0.040 per image
- **HD Quality (1024x1024):** ~$0.080 per image

This system uses standard quality by default.

### Cost Examples
- 10 menu items = $0.40
- 50 menu items = $2.00
- 100 menu items = $4.00

### Tips to Manage Costs
1. Only generate images for items you truly need
2. Use the same image for similar items (manually set imageUrl)
3. Consider generating images once during initial setup
4. Monitor your OpenAI usage dashboard

## Advanced Configuration

### Disable Automatic Generation
If you want to disable automatic generation temporarily:
1. Comment out the API key in `.env`:
   ```env
   # OPENAI_API_KEY=sk-your-key-here
   ```
2. Restart the server

### Manual Image URLs
You can always provide your own image URLs:
1. When creating a menu item, include `imageUrl` in the request
2. The system will skip AI generation if `imageUrl` is provided
3. Use any publicly accessible image URL

### Customize Image Style
Edit `server/src/services/ai.service.ts` to customize:
- Image size (256x256, 512x512, 1024x1024)
- Quality (standard, hd)
- Style preferences
- Prompt format

## Troubleshooting

### Image Not Generating?
1. **Check API Key:** Ensure it's correctly set in `.env`
2. **Check Console:** Look for error messages in server terminal
3. **Check Credits:** Verify you have OpenAI credits
4. **Check Network:** Ensure internet connectivity

### Common Errors

**"OpenAI API key not configured"**
- Solution: Add your API key to `.env` file

**"Insufficient credits"**
- Solution: Add credits to your OpenAI account at [billing.openai.com](https://platform.openai.com/account/billing)

**"Rate limit exceeded"**
- Solution: Wait a few seconds between creating menu items
- The system includes automatic rate limiting delays

**"Failed to generate image"**
- Solution: Check your internet connection
- Solution: Verify your API key is valid
- Menu item will still be created without the image

## Testing Without Spending Money

### Option 1: Use Manual URLs
- Don't set the `OPENAI_API_KEY`
- Add menu items with your own image URLs
- Example: Use placeholder services like Unsplash

### Option 2: Limited Testing
- Set up OpenAI API key
- Create 1-2 test menu items to see it work
- Remove the API key for regular development
- Re-add when ready to generate all images

## Best Practices

### Writing Good Descriptions
Better descriptions = better images!

❌ Bad: "Pizza"
✅ Good: "Margherita Pizza - Classic Italian pizza with fresh mozzarella, tomato sauce, and basil"

❌ Bad: "Burger"
✅ Good: "Bacon Cheeseburger - Juicy beef patty with crispy bacon, cheddar cheese, lettuce, and tomato"

### Menu Organization
1. Create categories first
2. Plan your menu items
3. Add items with detailed descriptions
4. Let AI generate the images
5. Review and adjust if needed

## Support

### Need Help?
- Check the main README.md for general setup
- Review server logs for error messages
- Visit OpenAI documentation for API issues

### Feature Requests
Want different image styles or features? Edit the AI service or submit a feature request!

---

**Note:** This feature is completely optional. QueueDine works perfectly without AI-generated images!
