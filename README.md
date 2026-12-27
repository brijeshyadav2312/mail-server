# Mail Server

A lightweight Express.js API for handling portfolio contact form submissions via Gmail SMTP (Nodemailer), complete with input validation, CORS support, and rate limiting.

## Features

- **Health check endpoint** (`GET /`) for uptime monitoring and hosting platforms (configured for Render proxy headers).
- **Rate limiting** on `/send-mail` (5 requests per 10 minutes per IP) to prevent spam and abuse.
- **Request validation** for name, email format, optional phone length, and minimum message length (16 characters).
- **10 KB JSON payload limit** and connection/socket timeouts (10 seconds).
- **Environment-based credentials** using `dotenv`.

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express 5
- **Email:** Nodemailer (Gmail SMTP)
- **Security / Middleware:** `cors`, `express-rate-limit`, `dotenv`

## Setup

1. Clone the repository and install dependencies:

```bash
git clone https://github.com/brijeshyadav2312/mail-server.git
cd mail-server
npm install
```

2. Create a `.env` file in the root directory:

```env
EMAIL=your-gmail-address@gmail.com
EMAIL_PASS=your-gmail-app-password
PORT=5000
```

> **Note:** Use a Gmail **App Password** rather than your regular account password.

3. Start the server:

```bash
node server.js
```

## API Endpoints

### `GET /`

Health check returning `"Mail API running 🚀"`.

### `POST /send-mail`

**Request Body:**

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "phone": "9876543210",
  "message": "Hello, I would like to discuss a frontend role."
}
```

**Success Response (`200`):**

```json
{
  "success": true,
  "msg": "Mail sent successfully"
}
```

**Validation Errors (`400`):** Missing required fields, invalid email format, phone shorter than 10 digits, or message shorter than 16 characters.

**Rate Limit (`429`):** `"Too many requests. Try again later."`

## Deployment Notes

- `app.set("trust proxy", 1)` is enabled for deployments behind reverse proxies such as Render.
- In production, replace `origin: "*"` in the CORS configuration with your frontend domain.

## License

ISC
