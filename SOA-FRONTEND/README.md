# MarketGrid Frontend

Modern, responsive React + Vite + Tailwind CSS frontend for the **MarketGrid** Spring Boot microservices e-commerce marketplace.

## Tech Stack

- React 18 + Vite
- Tailwind CSS
- React Router DOM v6
- Axios (centralized client with JWT attachment & 401/403 handling)
- Context API (`AuthContext`, `CartContext`)
- Lucide React & React Hot Toast

## Backend Integration

All requests route exclusively through the Spring Cloud API Gateway (`http://localhost:8080`).

During development, `vite.config.js` proxies `/users`, `/vendors`, `/products`, and `/orders` to `VITE_API_BASE_URL` (`http://localhost:8080`), eliminating CORS issues without modifying the backend.

## Setup & Development

1. Configure environment:
   ```bash
   # .env
   VITE_API_BASE_URL=http://localhost:8080
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start development server (`http://localhost:5173`):
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```
