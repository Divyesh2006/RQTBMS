# QueueDine - Restaurant Queue & Table Booking System

A comprehensive real-time restaurant queue management and table booking system with pre-ordering capabilities.

## Features

### Customer Features
- 🏪 Browse nearby restaurants with real-time availability
- 📋 View live table status and floor plans
- ⏰ Join virtual queue with estimated wait times
- 📱 Real-time position updates and notifications
- 🍽️ Pre-order food while waiting
- 📅 Book tables in advance
- 📜 Order history and booking management

### Restaurant Features
- 📊 Real-time dashboard with key metrics
- 🪑 Visual table management with drag-drop layout
- 📝 Full menu management with categories
- 🤖 AI-powered menu image generation
- 👥 Queue management with walk-in support
- 🔔 Instant notifications to customers
- 👨‍🍳 Kitchen display system (KDS)
- 📈 Analytics and reporting

### Admin Features
- 🏢 Restaurant management
- 👤 User management
- 📊 Platform-wide analytics

## Tech Stack

### Frontend
- React 18 with TypeScript
- Vite for build tooling
- Tailwind CSS for styling
- Zustand for state management
- TanStack Query for data fetching
- Socket.io client for real-time updates
- Framer Motion for animations
- React Router for navigation

### Backend
- Node.js with Express
- TypeScript
- Prisma ORM
- PostgreSQL database
- Socket.io for WebSocket communication
- JWT authentication with refresh tokens
- Zod for validation

## Project Structure

```
queuedine/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── layouts/        # Page layouts
│   │   ├── pages/          # Route components
│   │   ├── services/       # API services
│   │   ├── store/          # Zustand stores
│   │   ├── types/          # TypeScript types
│   │   └── utils/          # Utility functions
│   └── ...
│
├── server/                 # Express backend
│   ├── prisma/             # Database schema
│   └── src/
│       ├── controllers/    # Route controllers
│       ├── middleware/     # Express middleware
│       ├── routes/         # API routes
│       ├── services/       # Business logic
│       ├── socket/         # WebSocket handlers
│       └── validators/     # Request validation
│
└── package.json            # Root package.json for workspaces
```

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   cd queuedine
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   
   Copy the example env file and configure:
   ```bash
   cp server/.env.example server/.env
   ```
   
   Update the `.env` file with your database credentials:
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/queuedine"
   JWT_SECRET="your-super-secret-key"
   JWT_REFRESH_SECRET="your-refresh-secret-key"
   PORT=3001
   CLIENT_URL="http://localhost:5173"
   OPENAI_API_KEY="your-openai-api-key"  # Optional: For AI menu image generation
   ```

   **Note:** To enable AI-powered menu image generation:
   1. Get an API key from [OpenAI Platform](https://platform.openai.com/api-keys)
   2. Add it to the `OPENAI_API_KEY` variable in `.env`
   3. If not configured, menu items will be created without AI-generated images

4. **Set up the database**
   ```bash
   cd server
   npx prisma generate
   npx prisma db push
   ```

5. **Start the development servers**
   
   From the root directory:
   ```bash
   npm run dev
   ```
   
   Or separately:
   ```bash
   # Terminal 1 - Backend
   cd server
   npm run dev
   
   # Terminal 2 - Frontend
   cd client
   npm run dev
   ```

6. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3001

## API Endpoints

### Authentication
- `POST /api/auth/register/customer` - Register customer
- `POST /api/auth/register/restaurant` - Register restaurant
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh token
- `POST /api/auth/logout` - Logout

### Customer
- `GET /api/customer/restaurants` - Get nearby restaurants
- `GET /api/customer/restaurants/:id` - Get restaurant details
- `GET /api/customer/restaurants/:id/tables` - Get live table status
- `POST /api/customer/queue/join` - Join queue
- `GET /api/customer/queue/status` - Get queue status
- `POST /api/customer/bookings` - Create booking
- `POST /api/customer/orders` - Create order

### Restaurant
- `GET /api/restaurant/:id/stats` - Dashboard stats
- `GET/POST/PUT/DELETE /api/restaurant/:id/tables` - Table management
- `GET/POST/PUT/DELETE /api/restaurant/:id/menu/*` - Menu management
- `GET/POST/PUT/DELETE /api/restaurant/:id/queue/*` - Queue management
- `GET/PUT /api/restaurant/:id/orders/*` - Order management
- `GET/PUT /api/restaurant/:id/bookings/*` - Booking management

## WebSocket Events

### Client -> Server
- `join-room` - Join a room for updates
- `leave-room` - Leave a room

### Server -> Client
- `queue:position-update` - Queue position changed
- `queue:your-turn` - It's customer's turn
- `table:status-changed` - Table status updated
- `order:new` - New order received
- `order:updated` - Order status changed
- `booking:confirmed` - Booking confirmed

## AI-Powered Menu Image Generation

QueueDine includes an AI-powered feature that automatically generates professional food images for menu items using OpenAI's DALL-E 3.

### Features
- 🎨 Automatic image generation based on menu item name and description
- 📸 Professional food photography style
- 🍽️ Restaurant-quality presentation
- ⚡ Seamless integration with menu creation
- 🔄 Fallback support if AI generation fails

### How It Works
1. When a restaurant owner adds a new menu item, the system automatically generates an image
2. The AI creates a professional food photo based on the item name and description
3. The generated image is instantly displayed in both the restaurant dashboard and customer menu
4. If image generation fails or API key is not configured, the menu item is still created successfully

### Setup
1. Get your OpenAI API key from [OpenAI Platform](https://platform.openai.com/api-keys)
2. Add the key to your `.env` file:
   ```env
   OPENAI_API_KEY=sk-your-api-key-here
   ```
3. Restart the server
4. Create menu items - images will be generated automatically!

### Cost Considerations
- DALL-E 3 costs approximately $0.040 per image (1024x1024, standard quality)
- Images are generated only when creating new menu items
- Consider your budget when planning menu size
- The feature is optional - menu items work perfectly without it

### Disable AI Generation
To disable automatic image generation but keep the feature available:
- Simply don't add the `OPENAI_API_KEY` to your `.env` file
- Menu items will be created without AI-generated images
- You can still manually add image URLs

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | - |
| `JWT_SECRET` | Secret for JWT signing | - |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens | - |
| `PORT` | Server port | 3001 |
| `CLIENT_URL` | Frontend URL for CORS | http://localhost:5173 |
| `OPENAI_API_KEY` | OpenAI API key for AI image generation | (optional) |

## Scripts

### Root
- `npm run dev` - Start both client and server
- `npm run build` - Build both projects
- `npm run lint` - Lint both projects

### Server
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server

### Client
- `npm run dev` - Start Vite dev server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## License

MIT License
