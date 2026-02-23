import OpenAI from 'openai';
import { createApi } from 'unsplash-js';
import fetch from 'node-fetch';

// Initialize OpenAI client only if API key is available
const openai = process.env.OPENAI_API_KEY 
  ? new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    })
  : null;

// Initialize Unsplash client only if API key is available
const unsplash = process.env.UNSPLASH_ACCESS_KEY
  ? createApi({
      accessKey: process.env.UNSPLASH_ACCESS_KEY,
      fetch: fetch as any,
    })
  : null;

// Debug logging
console.log('🔑 Unsplash API Key configured:', !!process.env.UNSPLASH_ACCESS_KEY);
console.log('🔑 OpenAI API Key configured:', !!process.env.OPENAI_API_KEY);

/**
 * Search for a food image using Unsplash based on menu item details
 * @param name - Name of the menu item
 * @param description - Description of the menu item
 * @returns URL of the image from Unsplash
 */
const searchUnsplashImage = async (
  name: string,
  description?: string
): Promise<string> => {
  try {
    if (!unsplash) {
      console.warn('Unsplash API not configured.');
      return '';
    }

    // Create primary search query
    const primaryQuery = createSearchQuery(name, description);
    
    // Create fallback queries (more generic)
    const fallbackQueries: string[] = [];
    
    // Extract first meaningful word (like "chicken", "cauliflower", etc.)
    const words = primaryQuery.replace(' food dish', '').split(' ').filter(w => w.length > 3);
    if (words.length > 1) {
      fallbackQueries.push(`${words[0]} ${words[1]} food`);
    }
    if (words.length > 0) {
      fallbackQueries.push(`${words[0]} dish`);
    }
    
    // Try primary search first
    const queries = [primaryQuery, ...fallbackQueries];
    
    for (const searchQuery of queries) {
      console.log(`Searching Unsplash for: ${searchQuery}`);
      
      const result = await unsplash.search.getPhotos({
        query: searchQuery,
        page: 1,
        perPage: 1,
        orientation: 'landscape',
      });

      if (result.errors) {
        console.error('Unsplash API errors:', result.errors);
        continue;
      }

      const photo = result.response?.results?.[0];
      
      if (photo) {
        // Return the regular size image URL
        const imageUrl = photo.urls.regular;
        
        console.log(`✅ Found Unsplash image for: ${name} (query: ${searchQuery})`);
        
        // Track download for Unsplash API guidelines
        if (photo.links.download_location) {
          unsplash.photos.trackDownload({
            downloadLocation: photo.links.download_location,
          });
        }

        return imageUrl;
      }
      
      console.warn(`No results for: ${searchQuery}, trying fallback...`);
    }
    
    console.warn(`No Unsplash image found for any query of: ${name}`);
    return '';
  } catch (error: any) {
    console.error('Error searching Unsplash:', error.message);
    return '';
  }
};

/**
 * Create search query for Unsplash
 * Translates regional terms to English and removes size/number descriptors
 */
const createSearchQuery = (name: string, description?: string): string => {
  // Indian/Regional food translations to English
  const translations: { [key: string]: string } = {
    'gobi': 'cauliflower',
    'paneer': 'indian cottage cheese',
    'biryani': 'biryani',
    'briyani': 'biryani',
    'tandoori': 'tandoori',
    'masala': 'spiced curry',
    'tikka': 'tikka',
    'naan': 'naan bread',
    'dal': 'lentil',
    'aloo': 'potato',
    'palak': 'spinach',
    'murg': 'chicken',
    'gosht': 'meat',
    'mutton': 'lamb',
    'rajasthani': 'indian curry'
  };
  
  let query = name.toLowerCase();
  
  // Remove size/portion words and numbers
  const removePatterns = [
    /\b(mini|large|small|medium|regular|bucket)\b/gi,
    /\b\d+\s*(pcs?|pieces?)\b/gi,
    /\b65\b/g,
    /\(.*?\)/g, // Remove anything in parentheses
  ];
  
  removePatterns.forEach(pattern => {
    query = query.replace(pattern, '');
  });
  
  // Translate regional terms
  const words = query.split(' ').filter(w => w.trim());
  const translatedWords = words.map(word => {
    const cleaned = word.trim();
    return translations[cleaned] || cleaned;
  });
  
  // Join and clean up
  query = translatedWords.join(' ').trim();
  
  // Add "food dish" to make it more specific
  return `${query} food dish`;
};

/**
 * Generate a food image based on menu item details
 * Tries Unsplash first (free), falls back to OpenAI if configured
 * @param name - Name of the menu item
 * @param description - Description of the menu item
 * @returns URL of the generated image
 */
export const generateMenuItemImage = async (
  name: string,
  description?: string
): Promise<string> => {
  try {
    // Try Unsplash first (it's free!)
    if (unsplash) {
      const unsplashUrl = await searchUnsplashImage(name, description);
      if (unsplashUrl) {
        return unsplashUrl;
      }
      console.log('Unsplash search returned no results, trying OpenAI...');
    }

    // Fall back to OpenAI if configured
    if (!process.env.OPENAI_API_KEY || !openai) {
      console.warn('No image service configured. Skipping image generation.');
      return '';
    }

    // Create a detailed prompt for DALL-E
    const prompt = createImagePrompt(name, description);

    console.log(`Generating AI image for: ${name}`);

    // Generate image using DALL-E
    const response = await openai.images.generate({
      model: 'dall-e-3',
      prompt: prompt,
      n: 1,
      size: '1024x1024',
      quality: 'standard',
      style: 'natural',
    });

    const imageUrl = response.data?.[0]?.url;

    if (!imageUrl) {
      throw new Error('Failed to generate image - no URL returned');
    }

    console.log(`AI image generated successfully for: ${name}`);
    return imageUrl;
  } catch (error: any) {
    console.error('Error generating menu item image:', error.message);
    
    // Return empty string instead of throwing error
    // This allows menu creation to continue even if image generation fails
    return '';
  }
};

/**
 * Create an optimized prompt for food image generation
 */
const createImagePrompt = (name: string, description?: string): string => {
  // Base prompt requirements for food photography
  const baseRequirements = [
    'professional food photography',
    'appetizing presentation',
    'high quality',
    'well-lit',
    'on a clean white or neutral background',
    'restaurant quality plating',
    'fresh ingredients',
    'vibrant colors',
  ];

  // Build the prompt
  let prompt = `A delicious ${name}`;

  // Add description if available
  if (description && description.trim().length > 0) {
    prompt += `, ${description}`;
  }

  // Add style requirements
  prompt += `. ${baseRequirements.join(', ')}. The dish should look fresh, appetizing, and professionally prepared. Top-down or slightly angled view, perfect for a restaurant menu.`;

  // Limit prompt length to avoid issues
  if (prompt.length > 1000) {
    prompt = prompt.substring(0, 997) + '...';
  }

  return prompt;
};

/**
 * Generate multiple images for batch processing (optional feature)
 */
export const generateBatchMenuItemImages = async (
  items: Array<{ id: string; name: string; description?: string }>
): Promise<Map<string, string>> => {
  const imageMap = new Map<string, string>();

  for (const item of items) {
    try {
      const imageUrl = await generateMenuItemImage(item.name, item.description);
      imageMap.set(item.id, imageUrl);
      
      // Add delay to respect rate limits (DALL-E 3 has rate limits)
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`Failed to generate image for ${item.name}:`, error);
      imageMap.set(item.id, '');
    }
  }

  return imageMap;
};
