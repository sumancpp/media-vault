# Media Vault API

A REST API built with Express, Multer, Cloudinary, and MongoDB where users can securely upload, view, replace, and delete their own files.

## Features
- **Authentication:** User registration & login with `bcryptjs` password hashing and JWT protection
- **File Validation:** Type, size, count, and real content (magic bytes) verification using `file-type`
- **Multi-Type Uploads:** Single image, batch images (up to 5 with rollback), profile form (`avatar` + `resume`), documents, and videos
- **Storage & Sync:** Metadata saved in MongoDB with pagination, filtering, search, and Cloudinary cleanup on failure
- **Security:** Owner-only access, 100 MB per-user storage limit, rate limiting, `helmet`, and `cors`

## Tech Stack
- **Runtime:** Node.js 22+ (ES Modules)
- **Framework:** Express
- **File Handling:** Multer (2.5.0+), `file-type`
- **Cloud Storage:** Cloudinary
- **Database:** MongoDB & Mongoose
- **Auth & Security:** `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`

## Prerequisites
- Node.js 22 or later
- A free Cloudinary account
- MongoDB (local or Atlas)

> **Important Cloudinary Setting:** Go to **Settings > Security** in your Cloudinary dashboard and enable **Allow delivery of PDF and ZIP files**. Otherwise, uploaded PDF links will not open.

## Setup Steps

1. Clone the repository:
   ```bash
   git clone https://github.com/sumancpp/media-vault.git
   cd media-vault
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Fill in your actual values in `.env` (never commit `.env` to Git).

4. Start the development server:
   ```bash
   npm run dev
   ```

## Environment Variables

| Variable | Description |
| :--- | :--- |
| `PORT` | Port the Express server listens on (default: `5000`) |
| `MONGO_URI` | MongoDB connection string |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `JWT_SECRET` | Secret key used to sign and verify JWT tokens |
| `JWT_EXPIRES_IN` | Token expiration window (e.g. `7d`) |

## Folder Structure

```text
media-vault/
├── src/
│   ├── config/        # Cloudinary and MongoDB connection setup
│   ├── controllers/   # Request/response logic for auth and files
│   ├── middleware/    # Multer upload rules, content validation, JWT auth, error handling
│   ├── models/        # Mongoose schemas (User, File)
│   ├── routes/        # API route definitions (/auth, /files)
│   ├── services/      # Cloudinary upload/delete helpers
│   ├── utils/         # Shared utility functions
│   ├── app.js         # Express app configuration and middleware mounting
│   └── server.js      # Entry point that loads env and starts the server
├── tmp/uploads/       # Temporary disk storage for video uploads (gitignored)
├── .env.example       # Template of required environment variables
└── .gitignore         # Ignores node_modules, .env, and temporary uploads
```

**Why this structure?** Separating routes, controllers, middleware, models, and services keeps each layer focused on a single responsibility, making it easier for two developers to collaborate in parallel without merge conflicts and simpler to test or replace individual components (like storage or validation).

## API Routes (Base: `/api/v1`)

| Level | Method | Route | Purpose | Success |
| :---: | :---: | :--- | :--- | :---: |
| 1 | `POST` | `/files/image` | Upload one image (`file`, max 5 MB) | `201` |
| 2 | `POST` | `/files/images` | Upload up to 5 images (`files`, max 5 MB each) | `201` |
| 2 | `POST` | `/files/profile` | Upload `avatar` (image) and `resume` (PDF) | `201` |
| 2 | `POST` | `/files/document` | Upload a PDF or DOCX document (max 10 MB) | `201` |
| 2 | `POST` | `/files/video` | Upload a video (MP4/WEBM, max 50 MB) | `201` |
| 3 | `GET` | `/files?page=1&limit=10&type=image&search=invoice` | List files with pagination, filter & search | `200` |
| 3 | `GET` | `/files/:id` | Get one file by ID | `200` |
| 3 | `PUT` | `/files/:id` | Replace a file | `200` |
| 3 | `DELETE` | `/files/:id` | Delete a file from Cloudinary & MongoDB | `200` |
| 4 | `POST` | `/auth/register` | Register a new user | `201` |
| 4 | `POST` | `/auth/login` | Log in and receive a JWT | `200` |

## File Rules

| Kind | Allowed Types | Max Size | Multer Storage | Max Files |
| :--- | :--- | :---: | :---: | :---: |
| Image | JPG, PNG, WEBP | 5 MB | Memory | 5 |
| Document | PDF, DOCX | 10 MB | Memory | 1 |
| Video | MP4, WEBM | 50 MB | Disk | 1 |